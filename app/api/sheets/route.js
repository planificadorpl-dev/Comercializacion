import { NextResponse } from "next/server";
import zlib from "zlib";
import { parseSheetData, buildPivotTable, computeStats } from "@/app/lib/dataProcessor";
import { getSheetsClient } from "@/app/lib/googleAuth";
import { query } from "@/lib/db";
import { runSheetsSync } from "@/lib/sheets-sync-service";
import { getRuntimeEnv, isCloudflareWorkers } from "@/lib/runtime-env";

// In-memory cache for responses (TTL 15 minutes)
const CACHE_TTL_MS = 15 * 60 * 1000;
const sheetsMemoryCache = new Map();

export function clearSheetsCache() {
  sheetsMemoryCache.clear();
}

function sendOptimizedResponse(request, payload, fromCache = false, preGzipped = null) {
  const acceptEncoding = request.headers.get("accept-encoding") || "";
  const supportsGzip = !isCloudflareWorkers() && acceptEncoding.includes("gzip");
  const finalPayload = fromCache ? { ...payload, fromCache: true } : payload;

  if (supportsGzip) {
    const gzipped = (preGzipped && !fromCache) ? preGzipped : zlib.gzipSync(Buffer.from(JSON.stringify(finalPayload)));
    return new NextResponse(gzipped, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Encoding": "gzip",
        "Cache-Control": "public, max-age=180, stale-while-revalidate=600",
        "Vary": "Accept-Encoding",
      },
    });
  }

  return new NextResponse(JSON.stringify(finalPayload), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=180, s-maxage=300, stale-while-revalidate=600",
    },
  });
}

function toIsoDate(val) {
  if (!val) return "";
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const str = String(val);
  return str.includes("T") ? str.split("T")[0] : str.slice(0, 10);
}

const MONTH_NAMES_MAP = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

function toSpanishMonth(val, fechaFallback) {
  if (val && String(val).trim()) return String(val).trim();
  const dateStr = toIsoDate(fechaFallback);
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length >= 2) {
    const m = parseInt(parts[1], 10);
    return MONTH_NAMES_MAP[m - 1] || "";
  }
  return "";
}

const SPREADSHEET_2025_ID = "1M8D5uHGQeC9NPnXJv87fzZ6Z70kBtwKxSvQ8a19Jock";

async function fetch2025FromSupabaseRest() {
  const supaUrl = getRuntimeEnv("NEXT_PUBLIC_SUPABASE_URL");
  const anonKey =
    getRuntimeEnv("SUPABASE_SERVICE_ROLE_KEY") ||
    getRuntimeEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!supaUrl || !anonKey) return [];

  // Fetch 11 pages of 1,000 rows in parallel via PostgREST Range headers (covers up to 11,000 rows in ~300ms)
  const pagePromises = Array.from({ length: 11 }, (_, idx) => {
    const from = idx * 1000;
    const to = from + 999;
    return fetch(
      `${supaUrl}/rest/v1/instalaciones_2025?select=id,fecha,mes,tecnico_1,tecnico_2,pw,nombre_cliente,zona,sector,asesor,estatus,servicio,oficina,estado&order=id.asc`,
      {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          Range: `${from}-${to}`,
        },
        cache: "no-store",
      }
    ).then(async (res) => {
      if (res.status === 416) return []; // Range past end
      if (!res.ok) throw new Error(`Supabase REST HTTP ${res.status}`);
      return res.json();
    });
  });

  const pages = await Promise.all(pagePromises);
  const rows = pages.flat();
  if (!Array.isArray(rows) || rows.length === 0) return [];

  return rows.map((r, i) => ({
    id: r.id || i,
    fecha: toIsoDate(r.fecha),
    mes: (r.mes || "").toUpperCase(),
    tecnico_1: r.tecnico_1 || "",
    tecnico_2: r.tecnico_2 || null,
    router: null,
    nombre_cliente: r.nombre_cliente || "",
    cedula: r.pw || "",
    pw: r.pw || "",
    zona: (r.zona || "").toUpperCase(),
    sector: (r.sector || "").toUpperCase(),
    asesor: (r.asesor || "").toUpperCase(),
    estatus: (r.estatus || "INSTALACION").toUpperCase(),
    plan: "",
    power_go: "NO",
    servicio: (r.servicio || "RESIDENCIAL").toUpperCase(),
    oficina: (r.oficina || "OTROS").toUpperCase(),
    estado: r.estado || null,
  }));
}

/**
 * GET /api/sheets
 * 
 * Fetches Google Sheets spreadsheet data directly (with fast in-memory caching).
 * Falls back to PostgreSQL if Google Sheets is unreachable or in intranet mode.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const spreadsheetId = searchParams.get("spreadsheetId");
    const sheetName = searchParams.get("sheetName") || "DATA LIMPIA";
    const confSheet = searchParams.get("confSheet") || "";
    const fullMatrix = searchParams.get("fullMatrix") === "true";
    const apiKey = searchParams.get("apiKey") || getRuntimeEnv("GOOGLE_API_KEY");
    const forceRefresh = searchParams.get("refresh") === "true";
    const schemaVer = searchParams.get("v") || "1";

    const now = Date.now();
    const cacheKey = `${spreadsheetId}_${sheetName}_${confSheet}_${fullMatrix}_${schemaVer}`;
    const inWorkers = isCloudflareWorkers();
    const edgeCache = inWorkers && typeof globalThis !== "undefined" && globalThis.caches ? globalThis.caches.default : null;
    const edgeCacheKeyReq = edgeCache
      ? new Request(`https://edge-cache.internal/api/sheets/${encodeURIComponent(cacheKey)}`, { method: "GET" })
      : null;

    if (!forceRefresh && edgeCache && edgeCacheKeyReq) {
      try {
        const edgeHit = await edgeCache.match(edgeCacheKeyReq);
        if (edgeHit) {
          return new NextResponse(edgeHit.body, {
            status: 200,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": "public, max-age=180, s-maxage=300, stale-while-revalidate=600",
              "X-Edge-Cache": "HIT",
            },
          });
        }
      } catch {}
    }

    if (!forceRefresh && !inWorkers && sheetsMemoryCache.has(cacheKey)) {
      const cached = sheetsMemoryCache.get(cacheKey);
      if (now - cached.timestamp < CACHE_TTL_MS) {
        return sendOptimizedResponse(request, cached.payload, true, cached.gzippedBuf);
      }
    }

    let records = [];
    let source = "google_sheets";

    // ── 0. Historical 2025 Archive: Read directly from Supabase `public.instalaciones_2025` over HTTPS ──
    if (spreadsheetId === SPREADSHEET_2025_ID && !fullMatrix) {
      try {
        const supa2025 = await fetch2025FromSupabaseRest();
        if (supa2025.length > 0) {
          records = supa2025;
          source = "supabase_instalaciones_2025";
        }
      } catch (supaErr) {
        console.warn("Supabase instalaciones_2025 read warning, falling back to Google Sheets:", supaErr.message);
      }
    }

    // ── 1. Fetch directly from Google Sheets if spreadsheetId is provided and not already loaded ──────
    if (spreadsheetId && records.length === 0) {
      try {
        const sheets = await getSheetsClient();
        const dataResponse = await sheets.spreadsheets.values.get({
          spreadsheetId,
          range: sheetName,
        });

        if (dataResponse.data && dataResponse.data.values) {
          records = parseSheetData(dataResponse.data.values, sheetName);
          source = "google_sheets";
        }
      } catch (sheetsErr) {
        console.warn(`Aviso al consultar Google Sheets API (${sheetName}):`, sheetsErr.message);
        if (apiKey) {
          try {
            const dataUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetName)}?key=${apiKey}`;
            const dataResponse = await fetch(dataUrl, { cache: "no-store" });
            if (dataResponse.ok) {
              const dataJson = await dataResponse.json();
              records = parseSheetData(dataJson.values, sheetName);
              source = "google_sheets";
            }
          } catch {}
        }
      }
    }

    // ── 2. Fallback: Query Native PostgreSQL if Google Sheets returned no records (Node/local only) ─
    if (records.length === 0 && !inWorkers) {
      try {
        const upperSheet = sheetName.toUpperCase();
        if (upperSheet.includes("DATA LIMPIA") || upperSheet.includes("CUADRO DIARIO")) {
          const rows = await query("SELECT * FROM public.instalaciones ORDER BY fecha ASC");
          if (Array.isArray(rows) && rows.length > 0) {
            records = rows.map((r, i) => ({
              id: r.id || i,
              fecha: toIsoDate(r.fecha),
              mes: r.mes || "",
              tecnico_1: r.tecnico_1 || "",
              tecnico_2: r.tecnico_2 || null,
              router: r.router || "0",
              nombre_cliente: r.nombre_cliente || "",
              cedula: r.cedula || "",
              zona: r.zona || "",
              sector: r.sector || "",
              asesor: r.asesor || "",
              equipo: r.equipo || "",
              estatus: r.estatus || "INSTALADO",
              plan: r.plan || "",
              power_go: r.power_go || "NO",
              servicio: r.servicio || "RESIDENCIAL",
              oficina: r.oficina || "OTROS",
              estado: r.estado || null,
            }));
            source = "postgresql";
          }
        } else if (upperSheet.includes("SOLICITUDES")) {
          const rows = await query("SELECT * FROM public.solicitudes ORDER BY fecha_solicitud ASC");
          if (Array.isArray(rows) && rows.length > 0) {
            records = rows.map((r, i) => ({
              id: r.id || i,
              fecha: toIsoDate(r.fecha_solicitud),
              mes: toSpanishMonth(r.mes, r.fecha_solicitud),
              asesor: r.promotor || r.asesor_normalizado || "Sin Asesor",
              estatus: r.estatus || "Pendiente",
              nombre_cliente: r.nombre_cliente || `${r.nombres || ""} ${r.apellidos || ""}`.trim(),
              cedula: r.cedula || "",
              plan: r.plan || "",
              tipo_operacion: r.tipo_operacion || "Instalación",
              power_go: r.power_go || "NO",
              estado: r.estado || "",
              municipio: r.municipio || "",
              zona: r.parroquia || r.estado || "N/A",
              sector: r.sector || "",
              ubicacion: r.ubicacion || "",
              canal: r.canal || "",
              sede_taquilla: r.sede_taquilla || "",
              fuente: r.fuente || "",
            }));
            source = "postgresql";
          }
        }
      } catch (pgErr) {
        console.warn("PostgreSQL read skipped/fallback:", pgErr.message);
      }
    }

    const responsePayload = {
      success: true,
      source,
      spreadsheetId: spreadsheetId || "intranet-postgres",
      sheetName,
      rawCount: records.length,
      data: records,
      fetchedAt: new Date().toISOString(),
    };

    const gzippedBuf = inWorkers
      ? null
      : zlib.gzipSync(Buffer.from(JSON.stringify(responsePayload)));

    if (!inWorkers) {
      sheetsMemoryCache.set(cacheKey, {
        timestamp: now,
        payload: responsePayload,
        gzippedBuf,
      });
    } else if (edgeCache && edgeCacheKeyReq && records.length > 0) {
      try {
        const jsonBody = JSON.stringify(responsePayload);
        await edgeCache.put(
          edgeCacheKeyReq,
          new Response(jsonBody, {
            status: 200,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": "public, max-age=300, s-maxage=300",
            },
          })
        );
        return new NextResponse(jsonBody, {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "public, max-age=180, s-maxage=300, stale-while-revalidate=600",
            "X-Edge-Cache": "MISS",
          },
        });
      } catch {}
    }

    return sendOptimizedResponse(request, responsePayload, false, gzippedBuf);
  } catch (error) {
    console.error("API Error in /api/sheets:", error);
    return NextResponse.json(
      { error: `Error interno del servidor: ${error.message}` },
      { status: 500 }
    );
  }
}
