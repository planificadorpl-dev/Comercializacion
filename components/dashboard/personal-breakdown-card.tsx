"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import { Search, X } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { cn, formatNumber, formatProperCase } from "@/lib/utils";
import { Installation, Solicitud, PlanificacionRecord, fetchPlanificacionData, MONTH_ORDER } from "@/lib/dashboard-data";
import { AdvisorType } from "@/lib/normalization";

export type MetricType = "instalaciones" | "solicitudes";
export type CategoryFilter = "all" | AdvisorType | "excolaborador";

const CATEGORY_TABS: { id: CategoryFilter; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "comercial", label: "Comercial" },
  { id: "taquilla", label: "Taquilla" },
  { id: "externo", label: "Externo" },
  { id: "planificacion", label: "Planificación" },
  { id: "excolaborador", label: "Excolaborador" },
  { id: "otro", label: "Otros" },
];

const normKey = (str: string | null | undefined): string =>
  (str || "").trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Sophisticated monochrome palette matching project aesthetic
const DONUT_COLORS = [
  "#171717", // Neutral 900
  "#383838", // Neutral 800
  "#525252", // Neutral 600
  "#737373", // Neutral 500
  "#8a8a8a", // Neutral 400
  "#a3a3a3", // Neutral 400 soft
  "#c4c4c4", // Neutral 300
  "#e0e0e0", // Neutral 200
];

interface PersonalBreakdownCardProps {
  installations: Installation[];
  solicitudes: Solicitud[];
  selectedAdvisor?: string;
  onSelectAdvisor?: (advisor: string) => void;
  selectedMonth?: string;
  activeYear?: string;
  className?: string;
}

export function PersonalBreakdownCard({
  installations,
  solicitudes,
  selectedAdvisor,
  onSelectAdvisor,
  selectedMonth,
  activeYear = "2026",
  className,
}: PersonalBreakdownCardProps) {
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("comercial");
  const [activeMetric, setActiveMetric] = useState<MetricType>("instalaciones");
  const [viewMode, setViewMode] = useState<"lista" | "torta">("torta");
  const [hoveredPieIndex, setHoveredPieIndex] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [planRecords, setPlanRecords] = useState<PlanificacionRecord[]>([]);

  // Carga ligera de registros de planificación para identificar comerciales activos
  useEffect(() => {
    let isMounted = true;
    fetchPlanificacionData().then((data) => {
      if (isMounted && Array.isArray(data)) {
        setPlanRecords(data);
      }
    }).catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  // Determinar asesores comerciales activos según la fecha más reciente de planificación
  const { activeCommercialAdvisors, activeCommercialCount, activeCommercialList } = useMemo(() => {
    const set = new Set<string>();
    const uniqueMap = new Map<string, string>();

    const allDates = Array.from(new Set(planRecords.map((d) => d.fecha).filter(Boolean))).sort();
    const globalMaxDate = allDates[allDates.length - 1];

    const isAll = !selectedMonth || selectedMonth === "all";
    const currentSpanishMonth = MONTH_ORDER[new Date().getMonth()] || "Noviembre";
    const isCurrentMonth = selectedMonth && (normKey(selectedMonth) === normKey(currentSpanishMonth) || normKey(selectedMonth) === "OCTUBRE");
    const isHistoricalYear = activeYear !== "2026";

    if (isHistoricalYear) {
      // En años históricos (ej. 2025) o vista consolidada multianual, identificar comerciales directamente de las instalaciones/solicitudes del período
      const scopedInst = isAll
        ? installations
        : installations.filter((d) => normKey(d.mes) === normKey(selectedMonth));
      const scopedSol = isAll
        ? solicitudes
        : solicitudes.filter((d) => normKey(d.mes) === normKey(selectedMonth));

      [...scopedInst, ...scopedSol].forEach((item) => {
        if (!item.asesor) return;
        const nk = normKey(item.asesor);
        const normCanal = normKey((item as any).canal);
        if (
          !nk ||
          nk === "SIN ASESOR" ||
          nk === "N/A" ||
          nk === "OTROS" ||
          nk === "OTRO" ||
          nk === "NO ASIGNADO" ||
          nk === "DESCONOCIDO" ||
          normCanal.includes("TAQUILL") ||
          nk.includes("TAQUILL") ||
          item.tipo_asesor === "taquilla" ||
          normCanal.includes("EXTERNO") ||
          nk.includes("EXTERNO") ||
          item.tipo_asesor === "externo" ||
          normCanal.includes("PLANIFICAC") ||
          nk.includes("PLANIFICAC") ||
          item.tipo_asesor === "planificacion" ||
          item.tipo_asesor === "otro"
        ) {
          return;
        }
        set.add(item.asesor.trim().toUpperCase());
        set.add(nk);
        if (!uniqueMap.has(nk)) {
          uniqueMap.set(nk, formatProperCase(item.asesor.trim()));
        }
      });
    } else if (isAll || isCurrentMonth) {
      planRecords.forEach((d) => {
        if (d.fecha === globalMaxDate) {
          const candidates = [d.asesor, d.raw_asesor].filter(Boolean) as string[];
          candidates.forEach((nameToUse) => {
            if (nameToUse && nameToUse.trim()) {
              const raw = nameToUse.trim().toUpperCase();
              const nk = normKey(nameToUse);
              if (nk && nk !== "SIN ASESOR" && nk !== "N/A" && nk !== "DESCONOCIDO" && !nk.includes("PLANIFICAC")) {
                set.add(raw);
                set.add(nk);
              }
            }
          });

          const primaryName = d.asesor || d.raw_asesor;
          if (primaryName && primaryName.trim()) {
            const nk = normKey(primaryName);
            if (nk && nk !== "SIN ASESOR" && nk !== "N/A" && nk !== "DESCONOCIDO" && !nk.includes("PLANIFICAC")) {
              if (!uniqueMap.has(nk)) {
                uniqueMap.set(nk, formatProperCase(primaryName.trim()));
              }
            }
          }
        }
      });
    } else {
      const inMonthPlan = planRecords.filter((d) => normKey(d.mes) === normKey(selectedMonth));
      if (inMonthPlan.length > 0) {
        inMonthPlan.forEach((d) => {
          const candidates = [d.asesor, d.raw_asesor].filter(Boolean) as string[];
          candidates.forEach((nameToUse) => {
            if (nameToUse && nameToUse.trim()) {
              const raw = nameToUse.trim().toUpperCase();
              const nk = normKey(nameToUse);
              if (nk && nk !== "SIN ASESOR" && nk !== "N/A" && nk !== "DESCONOCIDO" && !nk.includes("PLANIFICAC")) {
                set.add(raw);
                set.add(nk);
              }
            }
          });

          const primaryName = d.asesor || d.raw_asesor;
          if (primaryName && primaryName.trim()) {
            const nk = normKey(primaryName);
            if (nk && nk !== "SIN ASESOR" && nk !== "N/A" && nk !== "DESCONOCIDO" && !nk.includes("PLANIFICAC")) {
              if (!uniqueMap.has(nk)) {
                uniqueMap.set(nk, formatProperCase(primaryName.trim()));
              }
            }
          }
        });
      } else {
        const inMonthInst = installations.filter((d) => normKey(d.mes) === normKey(selectedMonth));
        const inMonthSol = solicitudes.filter((d) => normKey(d.mes) === normKey(selectedMonth));
        [...inMonthInst, ...inMonthSol].forEach((item) => {
          if (!item.asesor) return;
          const nk = normKey(item.asesor);
          const normCanal = normKey((item as any).canal);
          if (
            !nk ||
            nk === "SIN ASESOR" ||
            nk === "N/A" ||
            nk === "DESCONOCIDO" ||
            normCanal.includes("TAQUILL") ||
            nk.includes("TAQUILL") ||
            item.tipo_asesor === "taquilla" ||
            normCanal.includes("EXTERNO") ||
            nk.includes("EXTERNO") ||
            item.tipo_asesor === "externo" ||
            normCanal.includes("PLANIFICAC") ||
            nk.includes("PLANIFICAC") ||
            item.tipo_asesor === "planificacion"
          ) {
            return;
          }
          set.add(item.asesor.trim().toUpperCase());
          set.add(nk);
          if (!uniqueMap.has(nk)) {
            uniqueMap.set(nk, formatProperCase(item.asesor.trim()));
          }
        });
      }
    }

    return {
      activeCommercialAdvisors: set,
      activeCommercialCount: uniqueMap.size,
      activeCommercialList: Array.from(uniqueMap.values()),
    };
  }, [planRecords, installations, solicitudes, selectedMonth, activeYear]);

  // Regla para clasificar excolaboradores
  const isAdvisorExColaborador = useCallback(
    (advisorName: string | null | undefined, canal?: string, tipo_asesor?: AdvisorType): boolean => {
      if (!advisorName) return false;
      const clean = advisorName.trim();
      const raw = clean.toUpperCase();
      const nk = normKey(clean);
      if (
        !nk ||
        nk === "SIN ASESOR" ||
        nk === "N/A" ||
        nk === "DESCONOCIDO" ||
        nk === "NO IDENTIFICADO" ||
        nk === "ASESOR COMERCIAL"
      ) {
        return false;
      }

      if (activeCommercialAdvisors.has(raw) || activeCommercialAdvisors.has(nk)) {
        return false;
      }

      if (tipo_asesor === "taquilla" || tipo_asesor === "externo" || tipo_asesor === "planificacion") {
        return false;
      }

      const normCanal = normKey(canal);
      if (normCanal.includes("TAQUILL") || nk.includes("TAQUILL")) return false;
      if (normCanal.includes("EXTERNO") || nk.includes("EXTERNO")) return false;
      if (normCanal.includes("PLANIFICAC") || nk.includes("PLANIFICAC")) return false;

      return true;
    },
    [activeCommercialAdvisors]
  );

  // Contador de personal único por categoría
  const personnelCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: 0,
      comercial: activeCommercialCount,
      taquilla: 0,
      externo: 0,
      planificacion: 0,
      excolaborador: 0,
      otro: 0,
    };

    const taquillaSet = new Set<string>();
    const externoSet = new Set<string>();
    const planificacionSet = new Set<string>();
    const excolaboradorSet = new Set<string>();
    const otroSet = new Set<string>();
    const allSet = new Set<string>();

    activeCommercialList.forEach((adv) => {
      const nk = normKey(adv);
      allSet.add(nk);
    });

    const processItem = (item: { asesor?: string; canal?: string; tipo_asesor?: AdvisorType }) => {
      if (!item.asesor) return;
      const cleanName = item.asesor.trim();
      const raw = cleanName.toUpperCase();
      const nk = normKey(cleanName);
      if (
        !nk ||
        nk === "SIN ASESOR" ||
        nk === "N/A" ||
        nk === "DESCONOCIDO" ||
        nk === "NO IDENTIFICADO" ||
        nk === "ASESOR COMERCIAL"
      ) {
        return;
      }

      allSet.add(nk);

      const isActiveComm = activeCommercialAdvisors.has(raw) || activeCommercialAdvisors.has(nk);
      if (isActiveComm) return;

      if (isAdvisorExColaborador(cleanName, item.canal, item.tipo_asesor)) {
        excolaboradorSet.add(nk);
        return;
      }

      const normCanal = normKey(item.canal);
      if (normCanal.includes("TAQUILL") || nk.includes("TAQUILL") || item.tipo_asesor === "taquilla") {
        taquillaSet.add(nk);
      } else if (normCanal.includes("EXTERNO") || nk.includes("EXTERNO") || item.tipo_asesor === "externo") {
        externoSet.add(nk);
      } else if (normCanal.includes("PLANIFICAC") || nk.includes("PLANIFICAC") || item.tipo_asesor === "planificacion") {
        planificacionSet.add(nk);
      } else if (item.tipo_asesor === "otro") {
        otroSet.add(nk);
      }
    };

    installations.forEach(processItem);
    solicitudes.forEach(processItem);

    counts.taquilla = taquillaSet.size;
    counts.externo = externoSet.size;
    counts.planificacion = planificacionSet.size;
    counts.excolaborador = excolaboradorSet.size;
    counts.otro = otroSet.size;
    counts.all = allSet.size;

    return counts;
  }, [installations, solicitudes, activeCommercialAdvisors, activeCommercialCount, activeCommercialList, isAdvisorExColaborador]);

  // Lista detallada de personal para el desglose
  const advisorBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        normName: string;
        tipoLabel: string;
        isEx: boolean;
        isActiveCommercial: boolean;
        sede?: string;
        instalaciones: number;
        solicitudes: number;
      }
    >();

    if (activeCategory === "comercial" || activeCategory === "all") {
      activeCommercialList.forEach((advName) => {
        const nk = normKey(advName);
        if (!map.has(nk)) {
          map.set(nk, {
            name: advName,
            normName: nk,
            tipoLabel: "Asesor comercial",
            isEx: false,
            isActiveCommercial: true,
            instalaciones: 0,
            solicitudes: 0,
          });
        }
      });
    }

    installations.forEach((i) => {
      if (!i.asesor) return;
      const adv = formatProperCase(i.asesor);
      const cleanName = i.asesor.trim();
      const raw = cleanName.toUpperCase();
      const nk = normKey(cleanName);
      if (
        !nk ||
        nk === "SIN ASESOR" ||
        nk === "N/A" ||
        nk === "DESCONOCIDO" ||
        nk === "NO IDENTIFICADO" ||
        nk === "ASESOR COMERCIAL"
      ) {
        return;
      }

      const isActive = activeCommercialAdvisors.has(raw) || activeCommercialAdvisors.has(nk);
      const isEx = !isActive && isAdvisorExColaborador(cleanName, (i as any).canal, i.tipo_asesor);

      let tipoLabel = "Asesor comercial";
      if (isActive) {
        tipoLabel = "Asesor comercial";
      } else if (isEx) {
        tipoLabel = "Excolaborador";
      } else {
        const normCanal = normKey((i as any).canal);
        if (normCanal.includes("TAQUILL") || nk.includes("TAQUILL") || i.tipo_asesor === "taquilla") {
          tipoLabel = "Taquilla";
        } else if (normCanal.includes("EXTERNO") || nk.includes("EXTERNO") || i.tipo_asesor === "externo") {
          tipoLabel = "Externo";
        } else if (normCanal.includes("PLANIFICAC") || nk.includes("PLANIFICAC") || i.tipo_asesor === "planificacion") {
          tipoLabel = "Planificación";
        } else {
          tipoLabel = "Excolaborador";
        }
      }

      if (!map.has(nk)) {
        map.set(nk, {
          name: adv,
          normName: nk,
          tipoLabel,
          isEx,
          isActiveCommercial: isActive,
          sede: i.sede_taquilla,
          instalaciones: 0,
          solicitudes: 0,
        });
      } else {
        const entry = map.get(nk)!;
        if (!entry.sede && i.sede_taquilla) entry.sede = i.sede_taquilla;
      }
      map.get(nk)!.instalaciones += 1;
    });

    solicitudes.forEach((s) => {
      if (!s.asesor) return;
      const adv = formatProperCase(s.asesor);
      const cleanName = s.asesor.trim();
      const raw = cleanName.toUpperCase();
      const nk = normKey(cleanName);
      if (
        !nk ||
        nk === "SIN ASESOR" ||
        nk === "N/A" ||
        nk === "DESCONOCIDO" ||
        nk === "NO IDENTIFICADO" ||
        nk === "ASESOR COMERCIAL"
      ) {
        return;
      }

      const isActive = activeCommercialAdvisors.has(raw) || activeCommercialAdvisors.has(nk);
      const isEx = !isActive && isAdvisorExColaborador(cleanName, (s as any).canal, s.tipo_asesor);

      let tipoLabel = "Asesor comercial";
      if (isActive) {
        tipoLabel = "Asesor comercial";
      } else if (isEx) {
        tipoLabel = "Excolaborador";
      } else {
        const normCanal = normKey((s as any).canal);
        if (normCanal.includes("TAQUILL") || nk.includes("TAQUILL") || s.tipo_asesor === "taquilla") {
          tipoLabel = "Taquilla";
        } else if (normCanal.includes("EXTERNO") || nk.includes("EXTERNO") || s.tipo_asesor === "externo") {
          tipoLabel = "Externo";
        } else if (normCanal.includes("PLANIFICAC") || nk.includes("PLANIFICAC") || s.tipo_asesor === "planificacion") {
          tipoLabel = "Planificación";
        } else {
          tipoLabel = "Excolaborador";
        }
      }

      if (!map.has(nk)) {
        map.set(nk, {
          name: adv,
          normName: nk,
          tipoLabel,
          isEx,
          isActiveCommercial: isActive,
          sede: s.sede_taquilla,
          instalaciones: 0,
          solicitudes: 0,
        });
      } else {
        const entry = map.get(nk)!;
        if (!entry.sede && s.sede_taquilla) entry.sede = s.sede_taquilla;
      }
      map.get(nk)!.solicitudes += 1;
    });

    let list = Array.from(map.values());

    // Filtrar por categoría activa
    if (activeCategory === "comercial") {
      list = list.filter((a) => a.isActiveCommercial);
    } else if (activeCategory === "excolaborador") {
      list = list.filter((a) => a.isEx);
    } else if (activeCategory === "taquilla") {
      list = list.filter((a) => a.tipoLabel === "Taquilla");
    } else if (activeCategory === "externo") {
      list = list.filter((a) => a.tipoLabel === "Externo");
    } else if (activeCategory === "planificacion") {
      list = list.filter((a) => a.tipoLabel === "Planificación");
    }

    // Filtrar por término de búsqueda si existe
    if (searchTerm.trim()) {
      const term = normKey(searchTerm);
      list = list.filter((a) => a.normName.includes(term) || normKey(a.name).includes(term));
    }

    // Ordenar según métrica activa
    return list.sort((a, b) => {
      if (activeMetric === "instalaciones") {
        if (b.instalaciones !== a.instalaciones) return b.instalaciones - a.instalaciones;
        return b.solicitudes - a.solicitudes;
      }
      if (b.solicitudes !== a.solicitudes) return b.solicitudes - a.solicitudes;
      return b.instalaciones - a.instalaciones;
    });
  }, [
    installations,
    solicitudes,
    activeMetric,
    activeCategory,
    activeCommercialList,
    activeCommercialAdvisors,
    isAdvisorExColaborador,
    searchTerm,
  ]);

  const totalInstalaciones = useMemo(() => {
    return advisorBreakdown.reduce((sum, a) => sum + a.instalaciones, 0);
  }, [advisorBreakdown]);

  const avgInstalaciones = useMemo(() => {
    if (advisorBreakdown.length === 0) return "0.0";
    return (totalInstalaciones / advisorBreakdown.length).toFixed(1);
  }, [totalInstalaciones, advisorBreakdown.length]);

  const grandTotal = useMemo(() => {
    return activeMetric === "instalaciones" ? installations.length : solicitudes.length;
  }, [activeMetric, installations.length, solicitudes.length]);

  const totalMetricAdvisors = useMemo(() => {
    return advisorBreakdown.reduce((sum, a) => {
      return sum + (activeMetric === "instalaciones" ? a.instalaciones : a.solicitudes);
    }, 0);
  }, [advisorBreakdown, activeMetric]);

  const pctRepresented = useMemo(() => {
    if (grandTotal === 0) return "0.0";
    return ((totalMetricAdvisors / grandTotal) * 100).toFixed(1);
  }, [totalMetricAdvisors, grandTotal]);

  const pieChartData = useMemo(() => {
    const validAdvisors = advisorBreakdown
      .map((a) => ({
        name: a.name,
        normName: a.normName,
        value: activeMetric === "instalaciones" ? a.instalaciones : a.solicitudes,
      }))
      .filter((a) => a.value > 0);

    const totalValid = validAdvisors.reduce((sum, a) => sum + a.value, 0) || 1;

    // Mostrar hasta 6 asesores de mayor volumen y agrupar el resto en "Otros asesores"
    if (validAdvisors.length <= 6) {
      return validAdvisors.map((a) => ({
        ...a,
        percentage: ((a.value / (grandTotal || totalValid)) * 100).toFixed(1),
        shareOfAdvisors: ((a.value / totalValid) * 100).toFixed(1),
      }));
    }

    const top6 = validAdvisors.slice(0, 6);
    const others = validAdvisors.slice(6);
    const othersSum = others.reduce((sum, a) => sum + a.value, 0);

    const result = top6.map((a) => ({
      ...a,
      percentage: ((a.value / (grandTotal || totalValid)) * 100).toFixed(1),
      shareOfAdvisors: ((a.value / totalValid) * 100).toFixed(1),
    }));

    if (othersSum > 0) {
      result.push({
        name: `Otros asesores (${others.length})`,
        normName: "__OTROS__",
        value: othersSum,
        percentage: ((othersSum / (grandTotal || totalValid)) * 100).toFixed(1),
        shareOfAdvisors: ((othersSum / totalValid) * 100).toFixed(1),
      });
    }

    return result;
  }, [advisorBreakdown, activeMetric, grandTotal]);

  const activePieItem = hoveredPieIndex !== null ? pieChartData[hoveredPieIndex] : null;

  return (
    <div className={cn("p-4 sm:p-6 bg-white flex flex-col justify-between h-full select-none", className)}>
      <div className="flex-1 flex flex-col min-h-0">
        {/* Encabezado y controles de visualización tipográficos (Sin marcos ni cajas) */}
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-neutral-900 tracking-tight truncate">
              Desglose de personal ({advisorBreakdown.length})
            </h3>
            <p className="text-[11px] text-neutral-500 font-mono mt-0.5 truncate">
              {selectedAdvisor
                ? `Filtro activo: ${formatProperCase(selectedAdvisor)} • Haz clic para limpiar`
                : viewMode === "torta"
                ? `Representan ${formatNumber(totalMetricAdvisors)} de ${formatNumber(grandTotal)} ${activeMetric === "instalaciones" ? "instalaciones" : "solicitudes"} (${pctRepresented}%)`
                : "Selecciona un asesor para filtrar las métricas"}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Alternador de Vista: Lista vs Torta (Tipográfico sin marcos) */}
            <div className="flex items-center gap-1.5 text-xs font-mono">
              <button
                type="button"
                onClick={() => setViewMode("lista")}
                className={cn(
                  "transition-colors text-xs cursor-pointer pb-0.5",
                  viewMode === "lista"
                    ? "text-neutral-950 font-semibold border-b border-neutral-900"
                    : "text-neutral-400 hover:text-neutral-900"
                )}
                title="Ver lista detallada"
              >
                Lista
              </button>
              <span className="text-neutral-300">·</span>
              <button
                type="button"
                onClick={() => setViewMode("torta")}
                className={cn(
                  "transition-colors text-xs cursor-pointer pb-0.5",
                  viewMode === "torta"
                    ? "text-neutral-950 font-semibold border-b border-neutral-900"
                    : "text-neutral-400 hover:text-neutral-900"
                )}
                title="Ver gráfico de torta de cuota de instalaciones"
              >
                Torta
              </button>
            </div>

            <span className="text-neutral-200">|</span>

            {/* Alternador de Métrica: puramente tipográfico */}
            <div className="flex items-center gap-1.5 text-xs font-mono">
              <span className="text-[10px] text-neutral-400 hidden sm:inline">Ordenar:</span>
              <button
                type="button"
                onClick={() => setActiveMetric("instalaciones")}
                className={cn(
                  "transition-colors text-xs cursor-pointer pb-0.5",
                  activeMetric === "instalaciones"
                    ? "text-emerald-700 font-semibold border-b border-emerald-700"
                    : "text-neutral-400 hover:text-neutral-900"
                )}
              >
                Inst.
              </button>
              <span className="text-neutral-300">·</span>
              <button
                type="button"
                onClick={() => setActiveMetric("solicitudes")}
                className={cn(
                  "transition-colors text-xs cursor-pointer pb-0.5",
                  activeMetric === "solicitudes"
                    ? "text-sky-700 font-semibold border-b border-sky-700"
                    : "text-neutral-400 hover:text-neutral-900"
                )}
              >
                Sol.
              </button>
            </div>

            {/* Botón de búsqueda minimalista que despliega el campo */}
            <button
              type="button"
              onClick={() => setShowSearch(!showSearch)}
              className={cn(
                "p-1.5 transition-colors cursor-pointer flex items-center justify-center min-w-[28px] min-h-[28px]",
                showSearch || searchTerm
                  ? "text-neutral-950 font-bold"
                  : "text-neutral-400 hover:text-neutral-900"
              )}
              title="Buscar asesor por nombre"
              aria-label="Buscar asesor"
            >
              <Search className="w-3.5 h-3.5 stroke-[1.75]" />
            </button>
          </div>
        </div>

        {/* Buscador de ancho completo integrado cuando se activa */}
        {(showSearch || searchTerm) && (
          <div className="flex items-center gap-1.5 w-full border-b border-neutral-300 focus-within:border-neutral-900 transition-colors py-1 mt-1 mb-1">
            <Search className="w-3 h-3 text-neutral-400 shrink-0 stroke-[1.25]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar asesor por nombre..."
              autoFocus
              className="w-full bg-transparent text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="text-neutral-400 hover:text-neutral-900 transition-colors p-0.5 cursor-pointer"
              >
                <X className="w-3 h-3 stroke-[1.5]" />
              </button>
            )}
          </div>
        )}

        {/* Selector de Categorías (Ocupa el ancho completo sin competir con el buscador) */}
        <div className="w-full flex items-center gap-3 overflow-x-auto no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden border-b border-neutral-100 pb-1.5 mt-1.5">
          {CATEGORY_TABS.filter((tab) => tab.id !== "otro" || (personnelCounts[tab.id] || 0) > 0).map((tab) => {
            const count = personnelCounts[tab.id] || 0;
            const isActive = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={cn(
                  "whitespace-nowrap transition-colors cursor-pointer py-0.5 text-xs shrink-0",
                  isActive
                    ? "text-neutral-950 font-semibold border-b-2 border-neutral-900 -mb-[2px]"
                    : "text-neutral-400 hover:text-neutral-700"
                )}
              >
                {tab.label}{" "}
                <span className="font-mono text-[10px] text-neutral-400 ml-0.5">
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        {viewMode === "torta" ? (
          /* VISTA TORTA: Gráfico Donut minimalista y desglose de cuota */
          <div className="flex-1 flex flex-col min-h-0 mt-1">
            {pieChartData.length === 0 ? (
              <div className="py-12 text-center text-xs text-neutral-400 font-mono">
                No hay {activeMetric === "instalaciones" ? "instalaciones" : "solicitudes"} registradas en esta categoría
              </div>
            ) : (
              <>
                {/* ElevenLabs Silk-Fade Bars (replaces Donut) */}
                <div className="w-full my-1 shrink-0">
                  {(() => {
                    const barItems = pieChartData.slice(0, 6);
                    const maxVal = Math.max(...barItems.map((b) => b.value), 1);
                    const maskFade: React.CSSProperties = {
                      maskImage: "linear-gradient(to bottom, #000000 0%, #000000 60%, rgba(0,0,0,0.42) 84%, transparent 100%)",
                      WebkitMaskImage: "linear-gradient(to bottom, #000000 0%, #000000 60%, rgba(0,0,0,0.42) 84%, transparent 100%)",
                    };
                    return (
                      <div className="h-32 w-full pt-4 flex items-end justify-between gap-1.5 px-1">
                        {barItems.map((entry, idx) => {
                          const heightPct = Math.max(16, Math.round((entry.value / maxVal) * 86));
                          const isTop = idx === 0 && entry.normName !== "__OTROS__";
                          const isSelected = selectedAdvisor && normKey(selectedAdvisor) === entry.normName;
                          const isHovered = hoveredPieIndex === idx;
                          const shortLabel =
                            entry.normName === "__OTROS__"
                              ? "Otros"
                              : formatProperCase(entry.name).split(" ")[0];
                          return (
                            <div
                              key={entry.normName || idx}
                              onClick={() => {
                                if (entry?.name && entry?.normName !== "__OTROS__" && onSelectAdvisor) {
                                  onSelectAdvisor(entry.name);
                                }
                              }}
                              onMouseEnter={() => setHoveredPieIndex(idx)}
                              onMouseLeave={() => setHoveredPieIndex(null)}
                              className="flex-1 h-full flex flex-col items-center justify-end gap-1 cursor-pointer group min-w-0"
                            >
                              <span
                                className={cn(
                                  "text-[9px] font-mono leading-none whitespace-nowrap",
                                  isTop || isSelected ? "text-[#D94E28] font-bold" : "text-neutral-500"
                                )}
                              >
                                {formatNumber(entry.value)}
                              </span>
                              <div
                                className={cn(
                                  "w-full max-w-[30px] rounded-t-[6px] transition-all duration-200",
                                  isHovered && "brightness-95"
                                )}
                                style={{
                                  ...maskFade,
                                  background:
                                    isTop || isSelected
                                      ? "linear-gradient(128deg, #D94E28 0%, #E6653D 34%, #F39776 52%, #DC542E 74%, #EA7A57 100%)"
                                      : "linear-gradient(180deg, #CFCFD4 0%, #DCDCE1 100%)",
                                  height: `${heightPct}%`,
                                }}
                              />
                              <span className="text-[9px] font-sans text-neutral-500 truncate w-full text-center leading-tight">
                                {shortLabel}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>

                {/* Leyenda interactiva con porcentajes sobre el total */}
                <div className="divide-y divide-neutral-100/70 overflow-y-auto no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden max-h-[140px] pr-1 flex-1 mt-1 text-xs font-mono">
                  {pieChartData.map((item, idx) => {
                    const isSelected = selectedAdvisor && normKey(selectedAdvisor) === item.normName;
                    const isHovered = hoveredPieIndex === idx;

                    return (
                      <div
                        key={item.normName}
                        onClick={() => {
                          if (item.normName !== "__OTROS__" && onSelectAdvisor) {
                            onSelectAdvisor(item.name);
                          }
                        }}
                        onMouseEnter={() => setHoveredPieIndex(idx)}
                        onMouseLeave={() => setHoveredPieIndex(null)}
                        className={cn(
                          "flex items-center justify-between py-1 px-1 transition-colors text-xs cursor-pointer rounded",
                          isHovered
                            ? "bg-neutral-100/80 font-medium"
                            : isSelected
                            ? "bg-neutral-100/80 font-semibold"
                            : "hover:bg-neutral-50/70"
                        )}
                        title={
                          item.normName !== "__OTROS__"
                            ? `Filtrar por ${item.name} (${item.value} inst. • ${item.percentage}% del total)`
                            : `${item.value} inst. acumuladas en otros asesores`
                        }
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1 pr-2">
                          <span
                            className="w-2 h-2 rounded-full shrink-0 transition-transform"
                            style={{
                              backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                              transform: isHovered ? "scale(1.25)" : "scale(1)",
                            }}
                          />
                          <span className="truncate font-medium text-neutral-900">
                            {item.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 font-mono text-right">
                          <span className="text-[11px] text-neutral-400 tabular-nums">
                            {formatNumber(item.value)}
                          </span>
                          <span className="text-neutral-900 font-bold tabular-nums min-w-[38px] text-right">
                            {item.percentage}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        ) : (
          /* VISTA LISTA: Desglose completo de Personal */
          <div className="divide-y divide-neutral-100/70 overflow-y-auto no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden max-h-[220px] sm:max-h-[240px] pr-1 flex-1 mt-1 text-xs font-mono">
            {advisorBreakdown.length === 0 ? (
              <div className="py-8 text-center text-xs text-neutral-400 font-mono">
                No se encontró personal en esta categoría o filtro
              </div>
            ) : (
              advisorBreakdown.map((adv, idx) => {
                const isSelected = selectedAdvisor && normKey(selectedAdvisor) === adv.normName;

                return (
                  <div
                    key={adv.normName}
                    onClick={() => {
                      if (onSelectAdvisor) {
                        onSelectAdvisor(adv.name);
                      }
                    }}
                    className={cn(
                      "group flex items-center justify-between py-1.5 text-xs transition-colors px-1 cursor-pointer rounded",
                      isSelected ? "bg-neutral-100/80 font-medium" : "hover:bg-neutral-50/70"
                    )}
                  >
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 pr-2">
                      <span className="text-[10px] font-mono text-neutral-400 w-4 shrink-0">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={cn(
                              "truncate font-medium",
                              isSelected ? "font-bold text-neutral-950" : "text-neutral-900"
                            )}
                          >
                            {adv.name}
                          </span>
                          {adv.isEx && (
                            <span className="text-[9px] font-mono text-neutral-400 shrink-0">
                              · Ex
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-neutral-400 font-mono truncate">
                          {adv.isActiveCommercial
                            ? "Asesor comercial activo"
                            : adv.sede && adv.sede !== "N/A" && adv.sede !== "OTROS"
                            ? `Sede: ${adv.sede}`
                            : adv.tipoLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 font-mono text-right">
                      <div className="text-right min-w-[36px]">
                        <span className="text-[9px] text-neutral-400 block font-sans leading-tight">
                          Inst.
                        </span>
                        <span
                          className={cn(
                            "text-xs font-semibold tabular-nums",
                            activeMetric === "instalaciones" ? "text-emerald-700" : "text-neutral-700"
                          )}
                        >
                          {formatNumber(adv.instalaciones)}
                        </span>
                      </div>

                      <div className="text-right min-w-[36px]">
                        <span className="text-[9px] text-neutral-400 block font-sans leading-tight">
                          Sol.
                        </span>
                        <span
                          className={cn(
                            "text-xs font-semibold tabular-nums",
                            activeMetric === "solicitudes" ? "text-sky-700" : "text-neutral-700"
                          )}
                        >
                          {formatNumber(adv.solicitudes)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="pt-2.5 border-t border-neutral-100 text-[11px] font-mono text-neutral-500 mt-2 flex items-center justify-between">
        <span>Total: {advisorBreakdown.length} integrantes</span>
        {viewMode === "torta" ? (
          <span className="text-neutral-900 font-bold">
            Cuota: {pctRepresented}% ({formatNumber(totalMetricAdvisors)} {activeMetric === "instalaciones" ? "inst." : "sol."})
          </span>
        ) : (
          <span className="text-neutral-900 font-bold">Promedio: {avgInstalaciones} inst.</span>
        )}
      </div>
    </div>
  );
}
