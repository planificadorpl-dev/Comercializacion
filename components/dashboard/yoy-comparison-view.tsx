"use client";

import { useState, useMemo } from "react";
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

interface YoYComparisonViewProps {
  rawData: Installation[];
}

export function YoYComparisonView({ rawData }: YoYComparisonViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>("ALL");

  const data2025 = useMemo(
    () => rawData.filter((d) => (d.anio || d.fecha?.slice(0, 4)) === "2025"),
    [rawData]
  );
  const data2026 = useMemo(
    () => rawData.filter((d) => (d.anio || d.fecha?.slice(0, 4)) === "2026"),
    [rawData]
  );

  const scoped2025 = useMemo(() => {
    if (selectedMonth === "ALL") return data2025;
    const upper = selectedMonth.toUpperCase();
    return data2025.filter((d) => (d.mes || "").toUpperCase() === upper);
  }, [data2025, selectedMonth]);

  const scoped2026 = useMemo(() => {
    if (selectedMonth === "ALL") return data2026;
    const upper = selectedMonth.toUpperCase();
    return data2026.filter((d) => (d.mes || "").toUpperCase() === upper);
  }, [data2026, selectedMonth]);

  const total2025 = scoped2025.length;
  const total2026 = scoped2026.length;
  const diffVentas = total2026 - total2025;
  const pctCrecimiento = total2025 > 0 ? (diffVentas / total2025) * 100 : 0;

  // Line Chart: Comparativo 2025 - 2026 (Monthly across all 12 months, or Daily when a month is selected)
  const lineChartData = useMemo(() => {
    if (selectedMonth === "ALL") {
      const m25: Record<string, number> = {};
      const m26: Record<string, number> = {};
      data2025.forEach((d) => {
        const m = formatProperCase(d.mes || "");
        if (m) m25[m] = (m25[m] || 0) + 1;
      });
      data2026.forEach((d) => {
        const m = formatProperCase(d.mes || "");
        if (m) m26[m] = (m26[m] || 0) + 1;
      });
      return MONTH_ORDER.map((m) => ({
        label: m.slice(0, 3),
        fullName: m,
        ventas2025: m25[m] || 0,
        ventas2026: m26[m] || 0,
      }));
    }

    // Daily breakdown for selectedMonth
    const d25: Record<number, number> = {};
    const d26: Record<number, number> = {};
    scoped2025.forEach((d) => {
      const day = parseInt(String(d.fecha || "").split("-")[2] || "0", 10);
      if (day > 0) d25[day] = (d25[day] || 0) + 1;
    });
    scoped2026.forEach((d) => {
      const day = parseInt(String(d.fecha || "").split("-")[2] || "0", 10);
      if (day > 0) d26[day] = (d26[day] || 0) + 1;
    });

    return Array.from({ length: 31 }, (_, i) => i + 1).map((day) => ({
      label: String(day).padStart(2, "0"),
      fullName: `Día ${day}`,
      ventas2025: d25[day] || 0,
      ventas2026: d26[day] || 0,
    }));
  }, [selectedMonth, data2025, data2026, scoped2025, scoped2026]);

  // Bar Chart: Comparativo por Zona (2025 vs 2026)
  const zoneComparisonData = useMemo(() => {
    const z25: Record<string, number> = {};
    const z26: Record<string, number> = {};
    scoped2025.forEach((d) => {
      const z = formatProperCase(d.zona || "N/A");
      if (z && z !== "N/a") z25[z] = (z25[z] || 0) + 1;
    });
    scoped2026.forEach((d) => {
      const z = formatProperCase(d.zona || "N/A");
      if (z && z !== "N/a") z26[z] = (z26[z] || 0) + 1;
    });

    const allZones = Array.from(new Set([...Object.keys(z25), ...Object.keys(z26)]));
    return allZones
      .map((zona) => ({
        zona,
        ventas2025: z25[zona] || 0,
        ventas2026: z26[zona] || 0,
      }))
      .sort((a, b) => b.ventas2026 - a.ventas2026 || b.ventas2025 - a.ventas2025);
  }, [scoped2025, scoped2026]);

  return (
    <div className="space-y-6 select-none">
      {/* Header & Month Slicer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-100">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900 tracking-tight">
            Comparativo 2025 – 2026
          </h2>
          <p className="text-[11px] font-mono text-neutral-500 mt-0.5">
            {selectedMonth === "ALL" ? "Acumulado anual completo" : `Mes seleccionado: ${selectedMonth}`}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="text-neutral-400">Mes:</span>
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center gap-1 text-neutral-900 font-medium hover:text-black cursor-pointer focus:outline-none">
              <span className="underline decoration-neutral-300 underline-offset-4">
                {selectedMonth === "ALL" ? "Todos los meses" : selectedMonth}
              </span>
              <ChevronDown className="w-3 h-3 text-neutral-400" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[10rem] p-1 bg-white border border-neutral-200 shadow-md rounded-lg font-mono text-xs z-50">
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

      {/* KPIs Row (Clean typographic, zero boxed cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pb-4 border-b border-neutral-100">
        <div>
          <p className="text-xs text-neutral-500">Operaciones 2025</p>
          <p className="text-2xl font-semibold text-neutral-700 font-mono mt-1">{formatNumber(total2025)}</p>
        </div>
        <div>
          <p className="text-xs text-neutral-500">Operaciones 2026</p>
          <p className="text-2xl font-semibold text-neutral-950 font-mono mt-1">{formatNumber(total2026)}</p>
        </div>
        <div>
          <p className="text-xs text-neutral-500">Diferencia Ventas</p>
          <p className={cn("text-2xl font-semibold font-mono mt-1", diffVentas >= 0 ? "text-emerald-700" : "text-neutral-600")}>
            {diffVentas > 0 ? `+${formatNumber(diffVentas)}` : formatNumber(diffVentas)}
          </p>
        </div>
        <div>
          <p className="text-xs text-neutral-500">% Crecimiento</p>
          <p className={cn("text-2xl font-semibold font-mono mt-1", pctCrecimiento >= 0 ? "text-emerald-700" : "text-neutral-600")}>
            {pctCrecimiento > 0 ? `+${pctCrecimiento.toFixed(1)}%` : `${pctCrecimiento.toFixed(1)}%`}
          </p>
        </div>
      </div>

      {/* Charts Stack: Line Chart above, Zone Comparison below */}
      <div className="space-y-8">
        {/* Line Chart: Comparativo 2025 - 2026 */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-neutral-900">Comparativo 2025 – 2026</h3>
            <div className="flex items-center gap-4 text-[11px] font-mono">
              <span className="inline-flex items-center gap-1.5 text-neutral-500">
                <span className="w-2.5 h-0.5 bg-neutral-400 inline-block" /> 2025
              </span>
              <span className="inline-flex items-center gap-1.5 text-neutral-900 font-medium">
                <span className="w-2.5 h-0.5 bg-neutral-950 inline-block" /> 2026
              </span>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineChartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#737373" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#737373" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0a0a0a",
                    border: "none",
                    borderRadius: "6px",
                    fontSize: "11px",
                    color: "#fff",
                  }}
                />
                <Line type="monotone" dataKey="ventas2025" name="2025" stroke="#a3a3a3" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="ventas2026" name="2026" stroke="#171717" strokeWidth={2.5} dot={{ r: 2.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Bar Chart: Comparativo por Zona (ElevenLabs-inspired silk vertical fade bars, mobile friendly) */}
        <div className="border-t border-neutral-100 pt-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-neutral-900">Comparativo por Zona</h3>
            <div className="flex items-center gap-4 text-[11px] font-mono">
              <span className="inline-flex items-center gap-1.5 text-neutral-500">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#CFCFD4] inline-block" /> 2025
              </span>
              <span className="inline-flex items-center gap-1.5 text-neutral-900 font-medium">
                <span
                  className="w-2.5 h-2.5 rounded-xs inline-block"
                  style={{ background: "linear-gradient(135deg, #D94E28 0%, #F39776 100%)" }}
                />{" "}
                2026
              </span>
            </div>
          </div>

          {(() => {
            const maxZ = Math.max(
              ...zoneComparisonData.map((z) => Math.max(z.ventas2025, z.ventas2026)),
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
                    const h25 = z.ventas2025 > 0 ? Math.max(10, Math.round((z.ventas2025 / maxZ) * 86)) : 2;
                    const h26 = z.ventas2026 > 0 ? Math.max(10, Math.round((z.ventas2026 / maxZ) * 86)) : 2;
                    const diff = z.ventas2026 - z.ventas2025;
                    const pct = z.ventas2025 > 0 ? (diff / z.ventas2025) * 100 : 0;

                    return (
                      <div
                        key={z.zona}
                        className="flex flex-col items-center gap-2 h-full justify-end flex-1 min-w-[56px] group"
                        title={`${z.zona}: 2026 (${formatNumber(z.ventas2026)}) vs 2025 (${formatNumber(z.ventas2025)})`}
                      >
                        <div className="w-full h-full flex items-end justify-center gap-1.5 sm:gap-2">
                          {/* 2025 Soft Silver Silk-Fade Bar */}
                          <div className="flex flex-col items-center justify-end h-full w-5 sm:w-8">
                            <span className="text-[9px] font-mono text-neutral-400 mb-1 hidden sm:block">
                              {formatNumber(z.ventas2025)}
                            </span>
                            <div
                              style={{
                                ...maskStyle,
                                background: "linear-gradient(180deg, #CFCFD4 0%, #DCDCE1 100%)",
                                height: `${h25}%`,
                              }}
                              className="w-full rounded-t-[7px] transition-all duration-300 group-hover:brightness-95"
                            />
                          </div>

                          {/* 2026 Highlighted ElevenLabs Coral-Silk Fade Bar */}
                          <div className="flex flex-col items-center justify-end h-full w-5 sm:w-8">
                            <span className="text-[9px] font-mono font-semibold text-[#D94E28] mb-1">
                              {formatNumber(z.ventas2026)}
                            </span>
                            <div
                              style={{
                                ...maskStyle,
                                background: "linear-gradient(128deg, #D94E28 0%, #E6653D 34%, #F39776 52%, #DC542E 74%, #EA7A57 100%)",
                                height: `${h26}%`,
                              }}
                              className="w-full rounded-t-[7px] transition-all duration-300 group-hover:brightness-95"
                            />
                          </div>
                        </div>

                        <div className="text-center leading-tight">
                          <span className="text-[10px] sm:text-[11px] font-sans text-neutral-700 font-medium block truncate max-w-[78px]">
                            {z.zona}
                          </span>
                          {z.ventas2025 > 0 && (
                            <span className={cn("text-[9px] font-mono", diff >= 0 ? "text-emerald-700" : "text-neutral-400")}>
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
