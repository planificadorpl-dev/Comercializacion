"use client";

import { useState, useMemo, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { cn, formatNumber, formatProperCase } from "@/lib/utils";
import { Installation, MONTH_ORDER } from "@/lib/dashboard-data";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useVisionChartTheme } from "@/lib/vision-theme";

interface YoYComparisonViewProps {
  rawData: Installation[];
  availableYears?: string[];
}

export function YoYComparisonView({ rawData, availableYears = [] }: YoYComparisonViewProps) {
  const chartTheme = useVisionChartTheme();
  const detectedYears = useMemo(() => {
    if (availableYears.length > 0) return availableYears;
    const set = new Set(
      rawData.map((d) => d.anio || (d.fecha ? String(d.fecha).slice(0, 4) : "")).filter((y) => /^\d{4}$/.test(y))
    );
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [availableYears, rawData]);

  const [yearCurrent, setYearCurrent] = useState<string>(() => detectedYears[0] || String(new Date().getFullYear()));
  const [yearBase, setYearBase] = useState<string>(
    () => detectedYears[1] || String((Number(detectedYears[0]) || new Date().getFullYear()) - 1)
  );
  const [selectedMonth, setSelectedMonth] = useState<string>("ALL");

  useEffect(() => {
    if (detectedYears.length > 0 && !detectedYears.includes(yearCurrent)) {
      setYearCurrent(detectedYears[0]);
    }
    if (detectedYears.length > 1 && !detectedYears.includes(yearBase)) {
      setYearBase(detectedYears[1]);
    }
  }, [detectedYears, yearCurrent, yearBase]);

  const dataBase = useMemo(
    () => rawData.filter((d) => (d.anio || d.fecha?.slice(0, 4)) === yearBase),
    [rawData, yearBase]
  );
  const dataCurrent = useMemo(
    () => rawData.filter((d) => (d.anio || d.fecha?.slice(0, 4)) === yearCurrent),
    [rawData, yearCurrent]
  );

  const scopedBase = useMemo(() => {
    if (selectedMonth === "ALL") return dataBase;
    const upper = selectedMonth.toUpperCase();
    return dataBase.filter((d) => (d.mes || "").toUpperCase() === upper);
  }, [dataBase, selectedMonth]);

  const scopedCurrent = useMemo(() => {
    if (selectedMonth === "ALL") return dataCurrent;
    const upper = selectedMonth.toUpperCase();
    return dataCurrent.filter((d) => (d.mes || "").toUpperCase() === upper);
  }, [dataCurrent, selectedMonth]);

  const totalBase = scopedBase.length;
  const totalCurrent = scopedCurrent.length;
  const diffVentas = totalCurrent - totalBase;
  const pctCrecimiento = totalBase > 0 ? (diffVentas / totalBase) * 100 : 0;

  // Line Chart: Comparativo Interanual dinámico (Monthly across all 12 months, or Daily when a month is selected)
  const lineChartData = useMemo(() => {
    if (selectedMonth === "ALL") {
      const mBase: Record<string, number> = {};
      const mCurr: Record<string, number> = {};
      dataBase.forEach((d) => {
        const m = formatProperCase(d.mes || "");
        if (m) mBase[m] = (mBase[m] || 0) + 1;
      });
      dataCurrent.forEach((d) => {
        const m = formatProperCase(d.mes || "");
        if (m) mCurr[m] = (mCurr[m] || 0) + 1;
      });
      return MONTH_ORDER.map((m) => ({
        label: m.slice(0, 3),
        fullName: m,
        ventasBase: mBase[m] || 0,
        ventasCurrent: mCurr[m] || 0,
      }));
    }

    const dBase: Record<number, number> = {};
    const dCurr: Record<number, number> = {};
    scopedBase.forEach((d) => {
      const day = parseInt(String(d.fecha || "").split("-")[2] || "0", 10);
      if (day > 0) dBase[day] = (dBase[day] || 0) + 1;
    });
    scopedCurrent.forEach((d) => {
      const day = parseInt(String(d.fecha || "").split("-")[2] || "0", 10);
      if (day > 0) dCurr[day] = (dCurr[day] || 0) + 1;
    });

    return Array.from({ length: 31 }, (_, i) => i + 1).map((day) => ({
      label: String(day).padStart(2, "0"),
      fullName: `Día ${day}`,
      ventasBase: dBase[day] || 0,
      ventasCurrent: dCurr[day] || 0,
    }));
  }, [selectedMonth, dataBase, dataCurrent, scopedBase, scopedCurrent]);

  // Bar Chart: Comparativo por Zona dinámico
  const zoneComparisonData = useMemo(() => {
    const zBase: Record<string, number> = {};
    const zCurr: Record<string, number> = {};
    scopedBase.forEach((d) => {
      const z = formatProperCase(d.zona || "N/A");
      if (z && z !== "N/a") zBase[z] = (zBase[z] || 0) + 1;
    });
    scopedCurrent.forEach((d) => {
      const z = formatProperCase(d.zona || "N/A");
      if (z && z !== "N/a") zCurr[z] = (zCurr[z] || 0) + 1;
    });

    const allZones = Array.from(new Set([...Object.keys(zBase), ...Object.keys(zCurr)]));
    return allZones
      .map((zona) => ({
        zona,
        ventasBase: zBase[zona] || 0,
        ventasCurrent: zCurr[zona] || 0,
      }))
      .sort((a, b) => b.ventasCurrent - a.ventasCurrent || b.ventasBase - a.ventasBase);
  }, [scopedBase, scopedCurrent]);

  const selectableYears = detectedYears.length > 0 ? detectedYears : [yearCurrent, yearBase];

  return (
    <div className="space-y-6 select-none">
      {/* Header & Dynamic Year + Month Selectors */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-100">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900 tracking-tight">
            Comparativo Interanual {yearBase} – {yearCurrent}
          </h2>
          <p className="text-[11px] font-mono text-neutral-500 mt-0.5">
            {selectedMonth === "ALL" ? "Acumulado anual completo" : `Mes seleccionado: ${selectedMonth}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
          {/* Dynamic Base Year vs Target Year Selectors */}
          <div className="flex items-center gap-1.5">
            <span className="text-neutral-400">Base:</span>
            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex items-center gap-1 text-neutral-700 font-medium hover:text-black cursor-pointer focus:outline-none">
                <span className="underline decoration-neutral-300 underline-offset-4">{yearBase}</span>
                <ChevronDown className="w-3 h-3 text-neutral-400" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="vision-popover min-w-[6rem] p-1 bg-white border border-neutral-200 shadow-md rounded-lg font-mono text-xs z-50">
                {selectableYears.map((yr) => (
                  <DropdownMenuItem
                    key={yr}
                    onClick={() => setYearBase(yr)}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded cursor-pointer"
                  >
                    <span>{yr}</span>
                    {yearBase === yr && <Check className="w-3.5 h-3.5" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <span className="text-neutral-300 mx-0.5">vs</span>

            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex items-center gap-1 text-neutral-950 font-semibold hover:text-black cursor-pointer focus:outline-none">
                <span className="underline decoration-neutral-900 underline-offset-4">{yearCurrent}</span>
                <ChevronDown className="w-3 h-3 text-neutral-400" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="vision-popover min-w-[6rem] p-1 bg-white border border-neutral-200 shadow-md rounded-lg font-mono text-xs z-50">
                {selectableYears.map((yr) => (
                  <DropdownMenuItem
                    key={yr}
                    onClick={() => setYearCurrent(yr)}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded cursor-pointer"
                  >
                    <span>{yr}</span>
                    {yearCurrent === yr && <Check className="w-3.5 h-3.5" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-neutral-400">Mes:</span>
            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex items-center gap-1 text-neutral-900 font-medium hover:text-black cursor-pointer focus:outline-none">
                <span className="underline decoration-neutral-300 underline-offset-4">
                  {selectedMonth === "ALL" ? "Todos los meses" : selectedMonth}
                </span>
                <ChevronDown className="w-3 h-3 text-neutral-400" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="vision-popover min-w-[10rem] p-1 bg-white border border-neutral-200 shadow-md rounded-lg font-mono text-xs z-50">
                <DropdownMenuItem
                  onClick={() => setSelectedMonth("ALL")}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded cursor-pointer"
                >
                  <span>Todos los meses</span>
                  {selectedMonth === "ALL" && <Check className="w-3.5 h-3.5" />}
                </DropdownMenuItem>
                {MONTH_ORDER.map((m) => (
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
        </div>
      </div>

      {/* KPIs Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pb-4 border-b border-neutral-100">
        <div>
          <p className="text-xs text-neutral-500">Operaciones {yearBase}</p>
          <p className="text-2xl font-semibold text-neutral-700 font-mono mt-1">{formatNumber(totalBase)}</p>
        </div>
        <div>
          <p className="text-xs text-neutral-500">Operaciones {yearCurrent}</p>
          <p className="text-2xl font-semibold text-neutral-950 font-mono mt-1">{formatNumber(totalCurrent)}</p>
        </div>
        <div>
          <p className="text-xs text-neutral-500">Diferencia Ventas</p>
          <p className={cn("text-2xl font-semibold font-mono mt-1", diffVentas >= 0 ? "text-emerald-700" : "text-[#D94E28]")}>
            {diffVentas > 0 ? `+${formatNumber(diffVentas)}` : formatNumber(diffVentas)}
          </p>
        </div>
        <div>
          <p className="text-xs text-neutral-500">% Crecimiento</p>
          <p className={cn("text-2xl font-semibold font-mono mt-1", pctCrecimiento >= 0 ? "text-emerald-700" : "text-[#D94E28]")}>
            {pctCrecimiento > 0 ? `+${pctCrecimiento.toFixed(1)}%` : `${pctCrecimiento.toFixed(1)}%`}
          </p>
        </div>
      </div>

      {/* Charts Stack: Line Chart above, Zone Comparison below */}
      <div className="space-y-8">
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-neutral-900">
              Comparativo {yearBase} – {yearCurrent}
            </h3>
            <div className="flex items-center gap-4 text-[11px] font-mono">
              <span className="inline-flex items-center gap-1.5 text-neutral-500">
                <span className="w-2.5 h-0.5 bg-neutral-400 inline-block" /> {yearBase}
              </span>
              <span className="inline-flex items-center gap-1.5 text-neutral-900 font-medium">
                <span className="w-2.5 h-0.5 bg-emerald-600 inline-block" /> {yearCurrent}
              </span>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineChartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: chartTheme.axisTick }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: chartTheme.axisTick }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={chartTheme.tooltipContentStyle}
                  itemStyle={chartTheme.tooltipItemStyle}
                  labelStyle={chartTheme.tooltipLabelStyle}
                />
                <Line type="monotone" dataKey="ventasBase" name={yearBase} stroke={chartTheme.lineBaseStroke} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="ventasCurrent" name={yearCurrent} stroke={chartTheme.emeraldAccent} strokeWidth={2.5} dot={{ r: 2.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Bar Chart: Comparativo por Zona (ElevenLabs silk vertical fade bars) */}
        <div className="border-t border-neutral-100 pt-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-neutral-900">Comparativo por Zona</h3>
            <div className="flex items-center gap-4 text-[11px] font-mono">
              <span className="inline-flex items-center gap-1.5 text-neutral-500">
                <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: chartTheme.dotGrayColor }} /> {yearBase}
              </span>
              <span className="inline-flex items-center gap-1.5 text-neutral-900 font-medium">
                <span
                  className="w-2.5 h-2.5 rounded-xs inline-block"
                  style={{ background: "linear-gradient(135deg, #D94E28 0%, #F39776 100%)" }}
                />{" "}
                {yearCurrent}
              </span>
            </div>
          </div>

          {(() => {
            const maxZ = Math.max(
              ...zoneComparisonData.map((z) => Math.max(z.ventasBase, z.ventasCurrent)),
              1
            );
            const ticks = [Math.round(maxZ), Math.round(maxZ * 0.66), Math.round(maxZ * 0.33), 0];
            const maskStyle: React.CSSProperties = {
              maskImage: "linear-gradient(to bottom, #000000 0%, #000000 60%, rgba(0,0,0,0.42) 84%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(to bottom, #000000 0%, #000000 60%, rgba(0,0,0,0.42) 84%, transparent 100%)",
            };

            return (
              <div className="relative pt-4 pb-2">
                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none text-[10px] text-neutral-400 font-mono pb-10">
                  {ticks.map((t, i) => (
                    <div key={i} className="flex flex-col">
                      {i < ticks.length - 1 ? (
                        <>
                          <span className="text-[10px] text-neutral-400 mb-1 leading-none">
                            {t >= 1000 ? `${(t / 1000).toFixed(1)}k` : t}
                          </span>
                          <div className="w-full border-t border-dotted border-neutral-300/80" />
                        </>
                      ) : (
                        <div className="h-3" />
                      )}
                    </div>
                  ))}
                </div>

                <div className="relative h-64 w-full pt-6 flex items-end justify-between gap-2 sm:gap-5 pl-2 pr-1 z-10 overflow-x-auto no-scrollbar">
                  {zoneComparisonData.map((z) => {
                    const hBase = z.ventasBase > 0 ? Math.max(10, Math.round((z.ventasBase / maxZ) * 86)) : 2;
                    const hCurr = z.ventasCurrent > 0 ? Math.max(10, Math.round((z.ventasCurrent / maxZ) * 86)) : 2;
                    const diff = z.ventasCurrent - z.ventasBase;
                    const pct = z.ventasBase > 0 ? (diff / z.ventasBase) * 100 : 0;

                    return (
                      <div
                        key={z.zona}
                        className="flex flex-col items-center gap-2 h-full justify-end flex-1 min-w-[56px] group"
                      >
                        <div className="w-full h-full flex items-end justify-center gap-1.5 sm:gap-2">
                          <div className="flex flex-col items-center justify-end h-full w-5 sm:w-8">
                            <span className="text-[9px] font-mono text-neutral-400 mb-1 hidden sm:block">
                              {formatNumber(z.ventasBase)}
                            </span>
                            <div
                              style={{
                                ...maskStyle,
                                background: chartTheme.barGrayGradient,
                                height: `${hBase}%`,
                              }}
                              className="w-full rounded-t-[7px] transition-all duration-300 group-hover:brightness-95"
                            />
                          </div>

                          <div className="flex flex-col items-center justify-end h-full w-5 sm:w-8">
                            <span className="text-[9px] font-mono font-semibold text-[#D94E28] mb-1">
                              {formatNumber(z.ventasCurrent)}
                            </span>
                            <div
                              style={{
                                ...maskStyle,
                                background: "linear-gradient(128deg, #D94E28 0%, #E6653D 34%, #F39776 52%, #DC542E 74%, #EA7A57 100%)",
                                height: `${hCurr}%`,
                              }}
                              className="w-full rounded-t-[7px] transition-all duration-300 group-hover:brightness-95"
                            />
                          </div>
                        </div>

                        <div className="text-center leading-tight">
                          <span className="text-[10px] sm:text-[11px] font-sans text-neutral-700 font-medium block truncate max-w-[78px]">
                            {z.zona}
                          </span>
                          {z.ventasBase > 0 && (
                            <span className={cn("text-[9px] font-mono", diff >= 0 ? "text-emerald-700" : "text-[#D94E28]")}>
                              {diff >= 0 ? `+${pct.toFixed(0)}%` : `${pct.toFixed(0)}%`}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
