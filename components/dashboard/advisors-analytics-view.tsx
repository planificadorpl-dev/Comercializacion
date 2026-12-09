"use client";

import { useState, useMemo } from "react";
import { ChevronDown, Check } from "lucide-react";
import { cn, formatNumber, formatProperCase } from "@/lib/utils";
import { Installation, MONTH_ORDER, getMonthIndex } from "@/lib/dashboard-data";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface AdvisorsAnalyticsViewProps {
  rawData: Installation[];
}

export function AdvisorsAnalyticsView({ rawData }: AdvisorsAnalyticsViewProps) {
  const currentMonthIdx = new Date().getMonth();
  const defaultMonth = MONTH_ORDER[currentMonthIdx] || "Diciembre";

  const [selectedOficina, setSelectedOficina] = useState<string>("ALL");
  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);
  const [selectedAdvisor, setSelectedAdvisor] = useState<string>("");
  const [activeSubTab, setActiveSubTab] = useState<"mom" | "annual" | "yoy2526">("mom");
  const [showAllAdvisors, setShowAllAdvisors] = useState(false);
  const [showAllZones, setShowAllZones] = useState(false);

  const data2026 = useMemo(
    () => rawData.filter((d) => (d.anio || d.fecha?.slice(0, 4)) === "2026"),
    [rawData]
  );

  const oficinas = useMemo(() => {
    const set = new Set(data2026.map((d) => formatProperCase(d.oficina)).filter(Boolean));
    return Array.from(set).sort();
  }, [data2026]);

  const availableMonths = useMemo(() => {
    const set = new Set(data2026.map((d) => formatProperCase(d.mes)).filter(Boolean));
    return MONTH_ORDER.filter((m) => set.has(m));
  }, [data2026]);

  const scoped2026 = useMemo(() => {
    return data2026.filter((d) => {
      if (selectedOficina !== "ALL" && formatProperCase(d.oficina) !== selectedOficina) {
        return false;
      }
      return true;
    });
  }, [data2026, selectedOficina]);

  const prevMonth = useMemo(() => {
    const idx = MONTH_ORDER.indexOf(selectedMonth);
    return idx > 0 ? MONTH_ORDER[idx - 1] : null;
  }, [selectedMonth]);

  // 1. Comparativo por Mes (Asesor: Mes Anterior vs Mes Actual vs Diferencia)
  const momRows = useMemo(() => {
    const map: Record<string, { curr: number; prev: number }> = {};
    const currUpper = selectedMonth.toUpperCase();
    const prevUpper = prevMonth ? prevMonth.toUpperCase() : "";

    scoped2026.forEach((d) => {
      const adv = formatProperCase(d.asesor || "Sin Asesor");
      if (!adv || adv === "Sin Asesor" || adv === "Desconocido") return;
      if (!map[adv]) map[adv] = { curr: 0, prev: 0 };
      const m = (d.mes || "").toUpperCase();
      if (m === currUpper) map[adv].curr += 1;
      if (prevUpper && m === prevUpper) map[adv].prev += 1;
    });

    return Object.entries(map)
      .map(([name, counts]) => {
        const diff = counts.curr - counts.prev;
        const pct = counts.prev > 0 ? (diff / counts.prev) * 100 : counts.curr > 0 ? 100 : 0;
        return { name, curr: counts.curr, prev: counts.prev, diff, pct };
      })
      .filter((r) => r.curr > 0 || r.prev > 0)
      .sort((a, b) => b.curr - a.curr || b.prev - a.prev);
  }, [scoped2026, selectedMonth, prevMonth]);

  // 2. Instalaciones Anual (Asesor x 12 Meses en 2026)
  const annualMatrix = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    scoped2026.forEach((d) => {
      const adv = formatProperCase(d.asesor || "Sin Asesor");
      if (!adv || adv === "Sin Asesor" || adv === "Desconocido") return;
      const m = formatProperCase(d.mes || "");
      if (!m) return;
      if (!map[adv]) map[adv] = {};
      map[adv][m] = (map[adv][m] || 0) + 1;
    });

    return Object.entries(map)
      .map(([name, monthsMap]) => {
        const total = Object.values(monthsMap).reduce((a, b) => a + b, 0);
        return { name, monthsMap, total };
      })
      .sort((a, b) => b.total - a.total);
  }, [scoped2026]);

  // 3. Comparativo 25-26 por Asesor (Total 2025 vs Total 2026 + Mes seleccionado)
  const yoyAdvisorRows = useMemo(() => {
    const map: Record<string, { y25: number; y26: number }> = {};
    rawData.forEach((d) => {
      if (selectedOficina !== "ALL" && formatProperCase(d.oficina) !== selectedOficina) return;
      const adv = formatProperCase(d.asesor || "Sin Asesor");
      if (!adv || adv === "Sin Asesor" || adv === "Desconocido" || adv === "Otros") return;
      if (!map[adv]) map[adv] = { y25: 0, y26: 0 };
      const yr = d.anio || d.fecha?.slice(0, 4);
      if (yr === "2025") map[adv].y25 += 1;
      if (yr === "2026") map[adv].y26 += 1;
    });

    return Object.entries(map)
      .map(([name, c]) => {
        const diff = c.y26 - c.y25;
        const pct = c.y25 > 0 ? (diff / c.y25) * 100 : c.y26 > 0 ? 100 : 0;
        return { name, y25: c.y25, y26: c.y26, diff, pct };
      })
      .filter((r) => r.y25 > 0 || r.y26 > 0)
      .sort((a, b) => b.y26 - a.y26 || b.y25 - a.y25);
  }, [rawData, selectedOficina]);

  // 4. Zona - Sector breakdown (filtered by selectedAdvisor if clicked)
  const zoneSectorRows = useMemo(() => {
    const map: Record<string, { zona: string; sector: string; count: number }> = {};
    const currUpper = selectedMonth.toUpperCase();
    scoped2026.forEach((d) => {
      if ((d.mes || "").toUpperCase() !== currUpper) return;
      if (selectedAdvisor && formatProperCase(d.asesor) !== selectedAdvisor) return;
      const z = formatProperCase(d.zona || "N/A");
      const s = formatProperCase(d.sector || "N/A");
      const key = `${z}::${s}`;
      if (!map[key]) map[key] = { zona: z, sector: s, count: 0 };
      map[key].count += 1;
    });
    return Object.values(map).sort((a, b) => b.count - a.count).slice(0, 25);
  }, [scoped2026, selectedMonth, selectedAdvisor]);

  return (
    <div className="space-y-6 select-none">
      {/* Minimalist Filter & Sub-tab Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-neutral-100">
        <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
          {/* Oficina Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="text-neutral-400">Oficina:</span>
            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex items-center gap-1 text-neutral-900 font-medium hover:text-black cursor-pointer focus:outline-none">
                <span className="underline decoration-neutral-300 underline-offset-4">
                  {selectedOficina === "ALL" ? "Todas" : selectedOficina}
                </span>
                <ChevronDown className="w-3 h-3 text-neutral-400" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-[11rem] p-1 bg-white border border-neutral-200 shadow-md rounded-lg font-mono text-xs z-50 max-h-72 overflow-y-auto">
                <DropdownMenuItem
                  onClick={() => setSelectedOficina("ALL")}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded cursor-pointer"
                >
                  <span>Todas</span>
                  {selectedOficina === "ALL" && <Check className="w-3.5 h-3.5" />}
                </DropdownMenuItem>
                {oficinas.map((of) => (
                  <DropdownMenuItem
                    key={of}
                    onClick={() => setSelectedOficina(of)}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded cursor-pointer"
                  >
                    <span>{of}</span>
                    {selectedOficina === of && <Check className="w-3.5 h-3.5" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Month Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="text-neutral-400">Mes:</span>
            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex items-center gap-1 text-neutral-900 font-medium hover:text-black cursor-pointer focus:outline-none">
                <span className="underline decoration-neutral-300 underline-offset-4">
                  {selectedMonth}
                </span>
                <ChevronDown className="w-3 h-3 text-neutral-400" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-[9rem] p-1 bg-white border border-neutral-200 shadow-md rounded-lg font-mono text-xs z-50">
                {availableMonths.map((m) => (
                  <DropdownMenuItem
                    key={m}
                    onClick={() => setSelectedMonth(m)}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded cursor-pointer"
                  >
                    <span>{m}</span>
                    {selectedMonth === m && <Check className="w-3.5 h-3.5" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {selectedAdvisor && (
            <button
              type="button"
              onClick={() => setSelectedAdvisor("")}
              className="text-neutral-600 hover:text-neutral-950 underline decoration-neutral-300 underline-offset-4 cursor-pointer"
            >
              Asesor: {selectedAdvisor} ✕
            </button>
          )}
        </div>

        {/* Sub-view Tabs */}
        <div className="flex items-center gap-4 text-xs font-mono">
          {(
            [
              { id: "mom", label: "Comparativo por Mes" },
              { id: "annual", label: "Instalaciones Anual" },
              { id: "yoy2526", label: "Comparativo 25-26" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={cn(
                "transition-colors cursor-pointer pb-1",
                activeSubTab === tab.id
                  ? "text-neutral-950 font-semibold border-b-2 border-neutral-900"
                  : "text-neutral-400 hover:text-neutral-800"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Table Left (8 cols) + Zona-Sector Right (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 overflow-x-auto">
          {activeSubTab === "mom" && (
            <div>
              <h3 className="text-sm font-semibold text-neutral-900 mb-1">
                Comparativo por Mes — {selectedMonth} vs {prevMonth || "—"}
              </h3>
              <p className="text-[11px] font-mono text-neutral-500 mb-3">
                Haz clic en un asesor para filtrar sus zonas y sectores
              </p>
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr className="border-b border-neutral-200 text-[11px] text-neutral-500">
                    <th className="py-2 pr-3 font-medium">Asesor</th>
                    <th className="py-2 px-3 text-right font-medium">{prevMonth ? prevMonth.slice(0, 3) : "Ant."}</th>
                    <th className="py-2 px-3 text-right font-medium text-neutral-900">{selectedMonth.slice(0, 3)}</th>
                    <th className="py-2 px-3 text-right font-medium">Diferencia</th>
                    <th className="py-2 pl-3 text-right font-medium">% Var.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {(showAllAdvisors ? momRows : momRows.slice(0, 10)).map((r) => {
                    const isSel = selectedAdvisor === r.name;
                    return (
                      <tr
                        key={r.name}
                        onClick={() => setSelectedAdvisor(isSel ? "" : r.name)}
                        className={cn(
                          "cursor-pointer transition-colors hover:bg-neutral-50",
                          isSel && "bg-neutral-100 font-semibold"
                        )}
                      >
                        <td className="py-2 pr-3 text-neutral-900 font-sans font-medium">{r.name}</td>
                        <td className="py-2 px-3 text-right text-neutral-500">{formatNumber(r.prev)}</td>
                        <td className="py-2 px-3 text-right text-neutral-950 font-semibold">{formatNumber(r.curr)}</td>
                        <td className={cn("py-2 px-3 text-right font-medium", r.diff >= 0 ? "text-emerald-700" : "text-neutral-500")}>
                          {r.diff > 0 ? `+${r.diff}` : r.diff}
                        </td>
                        <td className={cn("py-2 pl-3 text-right", r.diff >= 0 ? "text-emerald-700" : "text-neutral-500")}>
                          {r.pct > 0 ? `+${r.pct.toFixed(1)}%` : `${r.pct.toFixed(1)}%`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {momRows.length > 10 && (
                <button
                  type="button"
                  onClick={() => setShowAllAdvisors((v) => !v)}
                  className="mt-2.5 text-xs font-mono text-neutral-500 hover:text-neutral-950 cursor-pointer transition-colors"
                >
                  {showAllAdvisors ? "Ver menos" : `Ver todos (${momRows.length})`}
                </button>
              )}
            </div>
          )}

          {activeSubTab === "annual" && (
            <div>
              <h3 className="text-sm font-semibold text-neutral-900 mb-1">Instalaciones Anual 2026</h3>
              <p className="text-[11px] font-mono text-neutral-500 mb-3">
                Matriz mensual consolidada por asesor
              </p>
              <table className="w-full text-left border-collapse text-[11px] font-mono">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-2 pr-2 font-medium">Asesor</th>
                    {availableMonths.map((m) => (
                      <th key={m} className="py-2 px-1.5 text-right font-medium">{m.slice(0, 3)}</th>
                    ))}
                    <th className="py-2 pl-2 text-right font-semibold text-neutral-900">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {(showAllAdvisors ? annualMatrix : annualMatrix.slice(0, 10)).map((r) => (
                    <tr
                      key={r.name}
                      onClick={() => setSelectedAdvisor(selectedAdvisor === r.name ? "" : r.name)}
                      className="cursor-pointer hover:bg-neutral-50 transition-colors"
                    >
                      <td className="py-1.5 pr-2 text-neutral-900 font-sans font-medium whitespace-nowrap">{r.name}</td>
                      {availableMonths.map((m) => (
                        <td key={m} className={cn("py-1.5 px-1.5 text-right", r.monthsMap[m] ? "text-neutral-800" : "text-neutral-300")}>
                          {r.monthsMap[m] || 0}
                        </td>
                      ))}
                      <td className="py-1.5 pl-2 text-right font-bold text-neutral-950">{formatNumber(r.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {annualMatrix.length > 10 && (
                <button
                  type="button"
                  onClick={() => setShowAllAdvisors((v) => !v)}
                  className="mt-2.5 text-xs font-mono text-neutral-500 hover:text-neutral-950 cursor-pointer transition-colors"
                >
                  {showAllAdvisors ? "Ver menos" : `Ver todos (${annualMatrix.length})`}
                </button>
              )}
            </div>
          )}

          {activeSubTab === "yoy2526" && (
            <div>
              <h3 className="text-sm font-semibold text-neutral-900 mb-1">Comparativo 25-26 por Asesor</h3>
              <p className="text-[11px] font-mono text-neutral-500 mb-3">
                Volumen acumulado 2025 vs 2026
              </p>
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr className="border-b border-neutral-200 text-[11px] text-neutral-500">
                    <th className="py-2 pr-3 font-medium">Asesor</th>
                    <th className="py-2 px-3 text-right font-medium">2025</th>
                    <th className="py-2 px-3 text-right font-medium text-neutral-900">2026</th>
                    <th className="py-2 px-3 text-right font-medium">Diferencia</th>
                    <th className="py-2 pl-3 text-right font-medium">% Crec.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {(showAllAdvisors ? yoyAdvisorRows : yoyAdvisorRows.slice(0, 10)).map((r) => (
                    <tr
                      key={r.name}
                      onClick={() => setSelectedAdvisor(selectedAdvisor === r.name ? "" : r.name)}
                      className="cursor-pointer hover:bg-neutral-50 transition-colors"
                    >
                      <td className="py-2 pr-3 text-neutral-900 font-sans font-medium">{r.name}</td>
                      <td className="py-2 px-3 text-right text-neutral-500">{formatNumber(r.y25)}</td>
                      <td className="py-2 px-3 text-right text-neutral-950 font-semibold">{formatNumber(r.y26)}</td>
                      <td className={cn("py-2 px-3 text-right font-medium", r.diff >= 0 ? "text-emerald-700" : "text-neutral-500")}>
                        {r.diff > 0 ? `+${formatNumber(r.diff)}` : formatNumber(r.diff)}
                      </td>
                      <td className={cn("py-2 pl-3 text-right", r.diff >= 0 ? "text-emerald-700" : "text-neutral-500")}>
                        {r.pct > 0 ? `+${r.pct.toFixed(1)}%` : `${r.pct.toFixed(1)}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {yoyAdvisorRows.length > 10 && (
                <button
                  type="button"
                  onClick={() => setShowAllAdvisors((v) => !v)}
                  className="mt-2.5 text-xs font-mono text-neutral-500 hover:text-neutral-950 cursor-pointer transition-colors"
                >
                  {showAllAdvisors ? "Ver menos" : `Ver todos (${yoyAdvisorRows.length})`}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: Zona - Sector */}
        <div className="lg:col-span-4 lg:border-l lg:border-neutral-100 lg:pl-6">
          <h3 className="text-sm font-semibold text-neutral-900 mb-1">
            Zona - Sector {selectedAdvisor ? `(${selectedAdvisor})` : ""}
          </h3>
          <p className="text-[11px] font-mono text-neutral-500 mb-3">
            Top sectores en {selectedMonth} 2026
          </p>
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr className="border-b border-neutral-200 text-[11px] text-neutral-500">
                <th className="py-2 pr-2 font-medium">Zona</th>
                <th className="py-2 px-2 font-medium">Sector</th>
                <th className="py-2 pl-2 text-right font-medium">Inst.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {(showAllZones ? zoneSectorRows : zoneSectorRows.slice(0, 8)).map((row, idx) => (
                <tr key={`${row.zona}-${row.sector}-${idx}`} className="hover:bg-neutral-50/60">
                  <td className="py-1.5 pr-2 text-neutral-500 font-sans truncate max-w-[110px]">{row.zona}</td>
                  <td className="py-1.5 px-2 text-neutral-900 font-sans truncate max-w-[140px]">{row.sector}</td>
                  <td className="py-1.5 pl-2 text-right font-semibold text-neutral-950">{formatNumber(row.count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {zoneSectorRows.length > 8 && (
            <button
              type="button"
              onClick={() => setShowAllZones((v) => !v)}
              className="mt-2.5 text-xs font-mono text-neutral-500 hover:text-neutral-950 cursor-pointer transition-colors"
            >
              {showAllZones ? "Ver menos" : `Ver todos (${zoneSectorRows.length})`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
