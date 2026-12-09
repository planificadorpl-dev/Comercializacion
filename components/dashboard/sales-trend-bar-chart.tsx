"use client";

import { useState, useMemo, useEffect } from "react";
import { ArrowLeft, ChevronDown, Check, X, Maximize2, Minimize2 } from "lucide-react";
import { cn, formatNumber, formatProperCase } from "@/lib/utils";
import { Installation, Solicitud } from "@/lib/dashboard-data";
import {
  getMonthDailyBreakdown,
  MonthDailyBreakdown,
  getDayFromDate,
  getMaxDayForMonth,
} from "@/lib/analytics-comparison";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DayByDayComparisonCard } from "@/components/dashboard/day-by-day-comparison-card";

interface DataPoint {
  name: string;
  value: number;
  subValue?: number;
  fullDate?: string;
}

export interface YoYMonthPoint {
  name: string;
  value2026: number;
  value2025: number;
  value2025Mtd?: number;
  isPartial2026?: boolean;
  maxDay2026?: number;
}

type TrendViewMode = "monthly" | "daily" | "mtdComparison" | "yoyComparison";

interface SalesTrendBarChartProps {
  title?: string;
  subtitle?: string;
  data: DataPoint[];
  yoyData?: YoYMonthPoint[];
  installations?: Installation[];
  solicitudes?: Solicitud[];
  onSelectMonth?: (month: string) => void;
  selectedMonth?: string;
  onSelectDate?: (dateStr: string) => void;
  selectedDate?: string;
  className?: string;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  viewMode?: TrendViewMode;
  onViewModeChange?: (mode: TrendViewMode) => void;
}

const MONTH_ORDER_LIST = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

// ElevenLabs-inspired silk bar styles with smooth vertical alpha dissolve into canvas
const ELEVEN_MASK_FADE: React.CSSProperties = {
  maskImage: "linear-gradient(to bottom, #000000 0%, #000000 60%, rgba(0,0,0,0.42) 84%, transparent 100%)",
  WebkitMaskImage: "linear-gradient(to bottom, #000000 0%, #000000 60%, rgba(0,0,0,0.42) 84%, transparent 100%)",
};

const ELEVEN_BAR_GRAY: React.CSSProperties = {
  ...ELEVEN_MASK_FADE,
  background: "linear-gradient(180deg, #CFCFD4 0%, #DCDCE1 100%)",
};

const ELEVEN_BAR_SLATE: React.CSSProperties = {
  ...ELEVEN_MASK_FADE,
  background: "linear-gradient(180deg, #B8B8C0 0%, #CECED5 100%)",
};

const ELEVEN_BAR_ACTIVE_DARK: React.CSSProperties = {
  ...ELEVEN_MASK_FADE,
  background: "linear-gradient(135deg, #27272A 0%, #52525B 48%, #18181B 100%)",
};

const ELEVEN_BAR_CORAL: React.CSSProperties = {
  ...ELEVEN_MASK_FADE,
  background: "linear-gradient(128deg, #D94E28 0%, #E6653D 34%, #F39776 52%, #DC542E 74%, #EA7A57 100%)",
};

export function SalesTrendBarChart({
  title = "Rendimiento Mensual",
  subtitle = "Instalaciones registradas • Mensual",
  data,
  yoyData = [],
  installations = [],
  solicitudes = [],
  onSelectMonth,
  selectedMonth,
  onSelectDate,
  selectedDate,
  className,
  isExpanded,
  onToggleExpand,
  viewMode: controlledViewMode,
  onViewModeChange,
}: SalesTrendBarChartProps) {
  const [internalViewMode, setInternalViewMode] = useState<TrendViewMode>("monthly");
  const viewMode = controlledViewMode !== undefined ? controlledViewMode : internalViewMode;

  const handleSetViewMode = (mode: TrendViewMode) => {
    setInternalViewMode(mode);
    if (onViewModeChange) {
      onViewModeChange(mode);
    }
  };

  const [activeDailyMonth, setActiveDailyMonth] = useState<string>("Julio");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  // Sync activeDailyMonth when selectedMonth changes
  useEffect(() => {
    if (selectedMonth && selectedMonth.trim()) {
      setActiveDailyMonth(formatProperCase(selectedMonth));
    }
  }, [selectedMonth]);

  // Available months from installations or fallback list
  const availableMonths = useMemo(() => {
    if (data && data.length > 0) {
      return data.map((d) => formatProperCase(d.name)).filter((m) => m && m !== "N/a");
    }
    return MONTH_ORDER_LIST;
  }, [data]);

  // Monthly View Data (no fake mock bars when loading/empty)
  const displayData = data;

  const maxValue = displayData.length > 0 ? Math.max(...displayData.map((d) => d.value), 1) : 1;
  const peakItem = displayData.length > 0
    ? displayData.reduce((prev, curr) => (curr.value > prev.value ? curr : prev), displayData[0])
    : null;

  // Normalized MTD calculation between last two months (prevents distorted -61% drops)
  const deltaInfo = useMemo(() => {
    if (displayData.length < 2) return { text: "—", isPositive: true };

    const last = displayData[displayData.length - 1];
    const prev = displayData[displayData.length - 2];

    const lastNorm = (last.name || "").trim().toUpperCase();
    const prevNorm = (prev.name || "").trim().toUpperCase();

    if (installations.length > 0) {
      const maxDay = getMaxDayForMonth(installations, last.name);
      if (maxDay < 28) {
        // Incomplete month: like-for-like MTD comparison up to actual recorded maxDay
        const currentItems = installations.filter(
          (i) => (i.mes || "").trim().toUpperCase() === lastNorm
        );
        const prevItems = installations.filter(
          (i) => (i.mes || "").trim().toUpperCase() === prevNorm
        );
        const currentCut = currentItems.filter((i) => {
          const d = getDayFromDate(i.fecha);
          return d > 0 && d <= maxDay;
        }).length;
        const prevCut = prevItems.filter((i) => {
          const d = getDayFromDate(i.fecha);
          return d > 0 && d <= maxDay;
        }).length;

        if (prevCut > 0) {
          const diff = currentCut - prevCut;
          const isPos = diff >= 0;
          const pct = (diff / prevCut) * 100;
          if (Math.abs(pct) > 100 || prevCut < 15) {
            return {
              text: `${isPos ? "↑ +" : "↓ "}${formatNumber(Math.abs(diff))} inst. MTD`,
              isPositive: isPos,
            };
          }
          return {
            text: `${isPos ? "↑ +" : "↓ "}${Math.abs(pct).toFixed(1)}% MTD`,
            isPositive: isPos,
          };
        }
      }
    }

    if (prev.value > 0) {
      const diff = last.value - prev.value;
      const isPos = diff >= 0;
      const pct = (diff / prev.value) * 100;
      if (Math.abs(pct) > 100 || prev.value < 15) {
        return {
          text: `${isPos ? "↑ +" : "↓ "}${formatNumber(Math.abs(diff))} inst.`,
          isPositive: isPos,
        };
      }
      return {
        text: `${isPos ? "↑ +" : "↓ "}${Math.abs(pct).toFixed(1)}%`,
        isPositive: isPos,
      };
    }

    return { text: "—", isPositive: true };
  }, [displayData, installations]);

  // Monthly Y-axis grid ticks
  const yAxisTicks = [
    Math.round(maxValue),
    Math.round(maxValue * 0.75),
    Math.round(maxValue * 0.5),
    Math.round(maxValue * 0.25),
    0,
  ];

  // Daily View Breakdown computation
  const dailyBreakdown: MonthDailyBreakdown = useMemo(() => {
    const target = activeDailyMonth || selectedMonth || "Julio";
    return getMonthDailyBreakdown(installations, target);
  }, [installations, activeDailyMonth, selectedMonth]);

  // Daily Y-axis grid ticks
  const maxDailyValue = dailyBreakdown.maxDailyValue;
  const dailyYAxisTicks = [
    Math.round(maxDailyValue),
    Math.round(maxDailyValue * 0.75),
    Math.round(maxDailyValue * 0.5),
    Math.round(maxDailyValue * 0.25),
    0,
  ];

  // Average line height percentage
  const avgHeightPct = maxDailyValue > 0
    ? Math.round((dailyBreakdown.dailyAvg / maxDailyValue) * 88)
    : 0;

  // Handle month bar click in monthly view: DRILL DOWN TO DAILY BARS
  const handleMonthBarClick = (monthName: string) => {
    const properMonth = formatProperCase(monthName);
    setActiveDailyMonth(properMonth);
    handleSetViewMode("daily");
    if (onSelectMonth) {
      onSelectMonth(properMonth);
    }
    // Clear any day filter when switching months
    if (onSelectDate) {
      onSelectDate("");
    }
  };

  // Handle back to monthly view (without boxes)
  const handleBackToMonthly = () => {
    handleSetViewMode("monthly");
    if (onSelectDate) {
      onSelectDate("");
    }
  };

  return (
    <div className={cn("p-4 sm:p-6 bg-white flex flex-col justify-between h-full select-none", className)}>
      {/* Top View Mode Navigation Tabs */}
      <div className="flex items-center justify-between border-b border-neutral-100 pb-1 mb-4 overflow-x-auto no-scrollbar whitespace-nowrap">
        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <button
            onClick={() => handleSetViewMode("monthly")}
            className={cn(
              "text-xs min-h-[40px] py-2 px-1 flex items-center transition-colors cursor-pointer",
              viewMode === "monthly"
                ? "text-neutral-950 font-bold border-b-2 border-neutral-900 -mb-[1px]"
                : "text-neutral-400 hover:text-neutral-800 font-medium"
            )}
          >
            Mensual
          </button>
          <button
            onClick={() => handleSetViewMode("daily")}
            className={cn(
              "text-xs min-h-[40px] py-2 px-1 flex items-center transition-colors cursor-pointer",
              viewMode === "daily"
                ? "text-neutral-950 font-bold border-b-2 border-neutral-900 -mb-[1px]"
                : "text-neutral-400 hover:text-neutral-800 font-medium"
            )}
          >
            Diario
          </button>
          <button
            onClick={() => handleSetViewMode("mtdComparison")}
            className={cn(
              "text-xs min-h-[40px] py-2 px-1 flex items-center transition-colors cursor-pointer",
              viewMode === "mtdComparison"
                ? "text-neutral-950 font-bold border-b-2 border-neutral-900 -mb-[1px]"
                : "text-neutral-400 hover:text-neutral-800 font-medium"
            )}
          >
            Comparativa MTD
          </button>
          {yoyData.length > 0 && (
            <button
              onClick={() => handleSetViewMode("yoyComparison")}
              className={cn(
                "text-xs min-h-[40px] py-2 px-1 flex items-center transition-colors cursor-pointer",
                viewMode === "yoyComparison"
                  ? "text-neutral-950 font-bold border-b-2 border-neutral-900 -mb-[1px]"
                  : "text-neutral-400 hover:text-neutral-800 font-medium"
              )}
            >
              2026 vs 2025
            </button>
          )}
        </div>

        {onToggleExpand && (
          <button
            onClick={onToggleExpand}
            className="min-w-[40px] min-h-[40px] text-neutral-400 hover:text-neutral-900 transition-colors flex items-center justify-center cursor-pointer p-2 shrink-0"
            title={isExpanded ? "Reducir a vista estándar" : "Expandir a ancho completo"}
            aria-label="Alternar tamaño de vista"
          >
            {isExpanded ? (
              <Minimize2 className="w-3.5 h-3.5 stroke-[1.5]" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 stroke-[1.5]" />
            )}
          </button>
        )}
      </div>

      {viewMode === "yoyComparison" ? (
        (() => {
          const maxYoY = Math.max(
            ...yoyData.map((d) => Math.max(d.value2026, d.value2025)),
            1
          );
          const yoyTicks = [
            Math.round(maxYoY),
            Math.round(maxYoY * 0.75),
            Math.round(maxYoY * 0.5),
            Math.round(maxYoY * 0.25),
            0,
          ];
          const total2026 = yoyData.reduce((acc, d) => acc + d.value2026, 0);
          // Comparable 2025 sum (uses MTD cutoff on partial 2026 months, full month on closed months with 2026 data)
          const comparable2025 = yoyData.reduce((acc, d) => {
            if (d.value2026 === 0 && !d.isPartial2026) return acc;
            return acc + (d.isPartial2026 && typeof d.value2025Mtd === "number" ? d.value2025Mtd : d.value2025);
          }, 0);
          const full2025 = yoyData.reduce((acc, d) => acc + d.value2025, 0);
          const yoyDiff = total2026 - comparable2025;
          const yoyPct = comparable2025 > 0 ? (yoyDiff / comparable2025) * 100 : 0;

          return (
            <div>
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-900 tracking-tight">
                    Comparativa Interanual 2026 vs 2025
                  </h3>
                  <p className="text-[11px] font-mono text-neutral-500 mt-0.5">
                    Instalaciones homologadas mes a mes • Haz clic en un mes para filtrar el panel
                  </p>
                </div>

                <div className="flex items-center gap-4 text-[11px] font-mono">
                  <div className="flex items-center gap-1.5 text-neutral-500">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#CFCFD4]" />
                    <span>2025 ({formatNumber(full2025)})</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-neutral-900 font-medium">
                    <span
                      className="w-2.5 h-2.5 rounded-xs"
                      style={{ background: "linear-gradient(135deg, #D94E28 0%, #F39776 100%)" }}
                    />
                    <span>2026 ({formatNumber(total2026)})</span>
                  </div>
                  {comparable2025 > 0 && (
                    <span className={cn("font-medium", yoyDiff >= 0 ? "text-emerald-700" : "text-neutral-600")}>
                      {yoyDiff >= 0 ? "↑ +" : "↓ "}
                      {Math.abs(yoyPct).toFixed(1)}% vs ’25
                    </span>
                  )}
                </div>
              </div>

              {/* ElevenLabs Paired Silk-Fade Bars Chart */}
              <div className="relative pt-6 pb-2">
                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none text-[10px] text-neutral-400 font-mono pb-6">
                  {yoyTicks.map((tick, i) => (
                    <div key={i} className="flex flex-col">
                      {i < yoyTicks.length - 1 ? (
                        <>
                          <span className="text-[10px] text-neutral-400 mb-1 leading-none">
                            {tick >= 1000 ? `${(tick / 1000).toFixed(1)}k` : tick}
                          </span>
                          <div className="w-full border-t border-dotted border-neutral-300/80" />
                        </>
                      ) : (
                        <div className="h-3" />
                      )}
                    </div>
                  ))}
                </div>

                <div className="relative h-56 w-full pt-10 flex items-end justify-between pl-2 pr-1 sm:px-6 z-10 overflow-visible">
                  {yoyData.map((d, index) => {
                    const h25 = d.value2025 > 0 ? Math.max(10, Math.round((d.value2025 / maxYoY) * 88)) : 2;
                    const h26 = d.value2026 > 0 ? Math.max(10, Math.round((d.value2026 / maxYoY) * 88)) : 2;
                    const isSelected = Boolean(selectedMonth && selectedMonth.toLowerCase() === d.name.toLowerCase());
                    const base25 = d.isPartial2026 && typeof d.value2025Mtd === "number" ? d.value2025Mtd : d.value2025;
                    const diff = d.value2026 - base25;
                    const pct = base25 > 0 ? (diff / base25) * 100 : 0;

                    return (
                      <div
                        key={d.name}
                        onClick={() => onSelectMonth && onSelectMonth(isSelected ? "" : d.name)}
                        onMouseEnter={() => setHoveredIdx(index)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        className="flex flex-col items-center gap-2 group cursor-pointer h-full justify-end relative flex-1 max-w-[64px] mx-0.5"
                      >
                        {hoveredIdx === index && (
                          <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-neutral-950 text-white font-mono text-[10px] px-2.5 py-1.5 rounded shadow-xl pointer-events-none whitespace-nowrap z-30 flex flex-col gap-0.5">
                            <span className="text-neutral-300 text-[9px]">
                              {d.name}{d.isPartial2026 && d.maxDay2026 ? ` (corte d.${d.maxDay2026})` : ""}
                            </span>
                            <div className="flex items-center gap-2">
                              <span>’26: <strong>{formatNumber(d.value2026)}</strong></span>
                              <span className="text-neutral-400">’25: {formatNumber(base25)}{d.isPartial2026 ? `/${formatNumber(d.value2025)}` : ""}</span>
                              {base25 > 0 && d.value2026 > 0 && (
                                <span className={diff >= 0 ? "text-emerald-300" : "text-neutral-400"}>
                                  {diff >= 0 ? `+${pct.toFixed(1)}%` : `${pct.toFixed(1)}%`}
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="w-full h-full flex items-end justify-center gap-[3px] sm:gap-1">
                          {/* 2025 ElevenLabs Silver-Fade Bar */}
                          <div
                            className="w-2.5 sm:w-3.5 md:w-4 rounded-t-[5px] transition-all duration-300 group-hover:brightness-95"
                            style={{ ...ELEVEN_BAR_GRAY, height: `${h25}%` }}
                          />
                          {/* 2026 ElevenLabs Coral-Silk Fade Bar */}
                          <div
                            className="w-2.5 sm:w-3.5 md:w-4 rounded-t-[5px] transition-all duration-300 group-hover:brightness-95"
                            style={{ ...ELEVEN_BAR_CORAL, height: `${h26}%` }}
                          />
                        </div>

                        <span
                          className={cn(
                            "text-[10px] sm:text-[11px] font-mono transition-colors truncate",
                            isSelected
                              ? "text-[#D94E28] font-bold underline decoration-[#D94E28] underline-offset-4"
                              : "text-neutral-500 group-hover:text-neutral-900 font-medium"
                          )}
                        >
                          {d.name.slice(0, 3)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer */}
              <div className="pt-3 border-t border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between text-[11px] font-mono text-neutral-500 mt-2 gap-1">
                <span>
                  Corte equivalente:{" "}
                  <strong className="text-neutral-900 font-semibold">{formatNumber(total2026)}</strong> en 2026 vs{" "}
                  <strong className="text-neutral-900 font-semibold">{formatNumber(comparable2025)}</strong> en 2025{" "}
                  ({yoyDiff >= 0 ? `+${formatNumber(yoyDiff)}` : formatNumber(yoyDiff)} inst.)
                </span>
                <span className="text-neutral-400">
                  Cierre total 2025: {formatNumber(full2025)} inst.
                </span>
              </div>
            </div>
          );
        })()
      ) : viewMode === "mtdComparison" ? (
        <DayByDayComparisonCard
          installations={installations}
          solicitudes={solicitudes}
          defaultMonthB={selectedMonth}
          onSelectDate={onSelectDate}
          selectedDate={selectedDate}
          className="p-0"
        />
      ) : viewMode === "monthly" ? (
        <div>
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2">
            <div>
              <h3 className="text-sm font-semibold text-neutral-900 tracking-tight">{title}</h3>
              <p className="text-[11px] font-mono text-neutral-500 mt-0.5">{subtitle}</p>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-neutral-600">
                <span
                  className="w-2.5 h-2.5 rounded-xs"
                  style={{ background: "linear-gradient(135deg, #D94E28 0%, #F39776 100%)" }}
                />
                <span>Instalaciones</span>
              </div>
              <div className="flex items-center gap-1 text-[11px] font-sans">
                <span className={cn("font-mono font-medium", deltaInfo.isPositive ? "text-emerald-700" : "text-neutral-500")}>
                  {deltaInfo.text}
                </span>
                <span className="text-neutral-400 text-[10px]">vs prev</span>
              </div>
            </div>
          </div>

          {/* ElevenLabs Silk-Fade Monthly Bar Chart */}
          <div className="relative pt-6 pb-2">
            {/* Subtle Dotted Reference Lines (Labels above line, zero hard bottom border) */}
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none text-[10px] text-neutral-400 font-mono pb-6">
              {yAxisTicks.map((tick, i) => (
                <div key={i} className="flex flex-col">
                  {i < yAxisTicks.length - 1 ? (
                    <>
                      <span className="text-[10px] text-neutral-400 mb-1 leading-none">
                        {tick >= 1000 ? `${(tick / 1000).toFixed(1)}k` : tick}
                      </span>
                      <div className="w-full border-t border-dotted border-neutral-300/80" />
                    </>
                  ) : (
                    <div className="h-3" />
                  )}
                </div>
              ))}
            </div>

            {/* ElevenLabs Fading Bars */}
            <div className="relative h-56 w-full pt-10 flex items-end justify-between pl-2 pr-1 sm:px-6 z-10 overflow-visible">
              {displayData.map((d, index) => {
                const heightPct = Math.max(16, Math.round((d.value / maxValue) * 90));
                const isPeak = d.name === peakItem?.name;
                const isSelected = Boolean(selectedMonth && selectedMonth.toLowerCase() === d.name.toLowerCase());
                const barStyle = isPeak
                  ? ELEVEN_BAR_CORAL
                  : isSelected
                  ? ELEVEN_BAR_ACTIVE_DARK
                  : ELEVEN_BAR_GRAY;

                return (
                  <div
                    key={index}
                    onClick={() => handleMonthBarClick(d.name)}
                    onMouseEnter={() => setHoveredIdx(index)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="flex flex-col items-center gap-2 group cursor-pointer h-full justify-end relative flex-1 max-w-[60px] mx-0.5 sm:mx-1 transition-transform duration-200 hover:-translate-y-0.5"
                    title={`Ver desglose día por día de ${d.name}`}
                  >
                    {/* Mobile peak value above narrow bar */}
                    {isPeak && (
                      <div className="sm:hidden absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-mono font-semibold text-[#D94E28] whitespace-nowrap z-20">
                        {formatNumber(d.value)}
                      </div>
                    )}

                    {/* Hover tooltip */}
                    {hoveredIdx === index && (
                      <div className="absolute -top-7 left-1/2 -translate-x-1/2 text-[10px] font-mono text-white bg-neutral-950 px-2 py-0.5 rounded shadow-md pointer-events-none whitespace-nowrap z-30">
                        {formatNumber(d.value)}
                        {typeof d.subValue === "number" && d.subValue > 0 ? ` · ’25: ${formatNumber(d.subValue)}` : ""}
                      </div>
                    )}

                    <div
                      className="w-6 sm:w-9 md:w-11 rounded-t-[7px] transition-all duration-300 group-hover:brightness-95 relative flex items-start justify-center pt-1.5"
                      style={{ ...barStyle, height: `${heightPct}%` }}
                    >
                      {/* ElevenLabs Inner Frosted Capsule inside Peak Bar */}
                      {isPeak && (
                        <span className="hidden sm:inline-block bg-black/20 text-white/95 font-mono text-[9px] md:text-[10px] px-1.5 py-0.5 rounded-full leading-none tracking-tight">
                          {formatNumber(d.value)}
                        </span>
                      )}
                    </div>

                    <span
                      className={cn(
                        "text-[10px] sm:text-[11px] font-mono transition-colors truncate max-w-full text-center",
                        isPeak
                          ? "text-[#D94E28] font-bold"
                          : isSelected
                          ? "text-neutral-950 font-bold underline decoration-neutral-900 underline-offset-4"
                          : "text-neutral-500 group-hover:text-neutral-900 font-medium"
                      )}
                    >
                      {d.name.length > 3 ? d.name.slice(0, 3) : d.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Footer of Chart (Monthly) */}
          <div className="pt-3 border-t border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between text-[11px] font-mono text-neutral-500 mt-2 gap-1">
            <span>
              Mes con más volumen:{" "}
              <strong className="text-neutral-900 font-semibold">{peakItem?.name || "—"}</strong>{" "}
              ({formatNumber(peakItem?.value || 0)} inst.)
            </span>
            <span className="text-neutral-400">
              Haz clic en cualquier mes para ver los días
            </span>
          </div>
        </div>
      ) : (
        /* ============================================================ */
        /* 2. DRILL-DOWN: DAY-BY-DAY BARS VIEW */
        /* ============================================================ */
        <div>
          {/* Header - Completely clean, without boxes or colored backgrounds */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3 gap-2">
            <div className="flex items-center gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-neutral-900 tracking-tight">
                    Rendimiento Diario – {dailyBreakdown.monthName}
                  </h3>
                  {selectedDate && (
                    <span className="text-[11px] font-mono text-neutral-900 font-semibold">
                      (Día {selectedDate.split("-")[2]} filtrado)
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-mono text-neutral-500 mt-0.5">
                  {formatNumber(dailyBreakdown.total)} instalaciones • {dailyBreakdown.activeDaysCount} días operativos • Promedio: {dailyBreakdown.dailyAvg.toFixed(1)}/día
                </p>
              </div>
            </div>

            {/* Seamless Monochromatic Month Switcher - Pure text without border/box */}
            <div className="flex items-center gap-1.5 text-xs font-mono">
              <span className="text-[11px] font-medium text-neutral-400">Mes:</span>
              <DropdownMenu>
                <DropdownMenuTrigger className="inline-flex items-center gap-1 text-xs font-mono font-medium text-neutral-800 hover:text-black transition-colors focus:outline-none cursor-pointer select-none py-0.5 group">
                  <span className="underline decoration-neutral-300 group-hover:decoration-neutral-900 underline-offset-2">{activeDailyMonth}</span>
                  <ChevronDown className="w-3 h-3 text-neutral-400 group-hover:text-neutral-700 shrink-0 transition-colors" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-[8.5rem] p-1 bg-white border border-neutral-200/90 shadow-md rounded-lg font-mono text-xs z-50">
                  {availableMonths.map((m) => {
                    const isSelected = m === activeDailyMonth;
                    return (
                      <DropdownMenuItem
                        key={m}
                        onClick={() => handleMonthBarClick(m)}
                        className={cn(
                          "flex items-center justify-between px-2.5 py-1.5 rounded-md cursor-pointer transition-colors text-xs font-mono",
                          isSelected
                            ? "bg-neutral-900 text-white font-semibold focus:bg-neutral-900 focus:text-white"
                            : "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 focus:bg-neutral-100 focus:text-neutral-900"
                        )}
                      >
                        <span>{m}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[2]" />}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* ElevenLabs Silk-Fade Day-by-Day Bar Chart */}
          <div className="relative pt-6 pb-2">
            {/* Subtle Dotted Reference Lines */}
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none text-[10px] text-neutral-400 font-mono pb-6">
              {dailyYAxisTicks.map((tick, i) => (
                <div key={i} className="flex flex-col">
                  {i < dailyYAxisTicks.length - 1 ? (
                    <>
                      <span className="text-[10px] text-neutral-400 mb-1 leading-none">{tick}</span>
                      <div className="w-full border-t border-dotted border-neutral-300/80" />
                    </>
                  ) : (
                    <div className="h-3" />
                  )}
                </div>
              ))}
            </div>

            {/* Daily Average Reference Dotted Line */}
            {avgHeightPct > 0 && (
              <div
                className="absolute left-7 right-0 border-t border-dotted border-neutral-400/75 pointer-events-none z-10 flex items-center justify-end pr-1"
                style={{ bottom: `calc(${avgHeightPct}% + 24px)` }}
              >
                <span className="text-neutral-500 text-[9px] font-mono px-1 -translate-y-2.5">
                  prom. {dailyBreakdown.dailyAvg.toFixed(1)}/d
                </span>
              </div>
            )}

            {/* 28 to 31 Day Bars Container (overflow-visible so hover tooltips never clip) */}
            <div className="relative h-60 w-full pt-12 flex items-end justify-between pl-4 sm:pl-6 pr-1 sm:pr-2 z-10 overflow-visible">
              {dailyBreakdown.days.map((dayPoint, index) => {
                const heightPct = dayPoint.value > 0
                  ? Math.max(10, Math.round((dayPoint.value / maxDailyValue) * 88))
                  : 0;
                const isPeak = dayPoint.isPeak && dayPoint.value > 0;
                const isSunday = dayPoint.dayName === "Dom";
                const isZero = dayPoint.value === 0;
                const isDaySelected = selectedDate === dayPoint.dateStr;

                const dailyBarStyle = isPeak || isDaySelected
                  ? ELEVEN_BAR_CORAL
                  : dayPoint.value >= dailyBreakdown.dailyAvg
                  ? ELEVEN_BAR_SLATE
                  : ELEVEN_BAR_GRAY;

                const tooltipPosClass =
                  index <= 2
                    ? "left-0"
                    : index >= dailyBreakdown.days.length - 3
                    ? "right-0"
                    : "left-1/2 -translate-x-1/2";

                return (
                  <div
                    key={dayPoint.day}
                    onClick={() => {
                      if (dayPoint.value > 0 && onSelectDate) {
                        onSelectDate(isDaySelected ? "" : dayPoint.dateStr);
                      }
                    }}
                    onMouseEnter={() => setHoveredDayIdx(index)}
                    onMouseLeave={() => setHoveredDayIdx(null)}
                    className={cn(
                      "flex flex-col items-center gap-1 sm:gap-1.5 group cursor-pointer h-full justify-end relative flex-1 min-w-0 sm:min-w-[14px] sm:max-w-[28px] mx-[0.5px] sm:mx-[1.5px]",
                      isZero && !dayPoint.isFuture && "cursor-default"
                    )}
                    aria-label={
                      dayPoint.value > 0
                        ? `Día ${dayPoint.day}: ${dayPoint.value} instalaciones`
                        : `Día ${dayPoint.day}: Sin instalaciones registradas`
                    }
                  >
                    {/* Peak Highlight Badge */}
                    {isPeak && !isDaySelected && (
                      <div className="mb-0.5 text-[#D94E28] font-mono font-bold text-[9px] sm:text-[10px] whitespace-nowrap tracking-tight z-20">
                        {dayPoint.value}
                      </div>
                    )}

                    {/* Selected Day Badge */}
                    {isDaySelected && (
                      <div className="mb-0.5 bg-[#D94E28] text-white font-mono text-[9px] px-1.5 py-0.5 rounded-full shadow-sm whitespace-nowrap tracking-tight z-20">
                        {dayPoint.value}
                      </div>
                    )}

                    {/* Telemetry Hover Tooltip (never clipped) */}
                    {hoveredDayIdx === index && dayPoint.value > 0 && (
                      <div className={cn(
                        "absolute top-0 bg-neutral-950 text-white font-mono text-[10px] px-2.5 py-1.5 rounded shadow-xl pointer-events-none whitespace-nowrap z-40 flex flex-col gap-0.5",
                        tooltipPosClass
                      )}>
                        <div className="flex items-center gap-1.5 text-neutral-300 text-[9px]">
                          <span>{dayPoint.dayName}</span>
                          <span>•</span>
                          <span>{dayPoint.dateStr}</span>
                        </div>
                        <div className="font-bold text-white text-[11px] flex items-center gap-1">
                          <span>{formatNumber(dayPoint.value)} inst.</span>
                          <span className={cn(
                            "text-[9px] font-normal px-1 rounded",
                            dayPoint.deltaVsAvgPercent >= 0 ? "text-emerald-300" : "text-neutral-400"
                          )}>
                            {dayPoint.deltaVsAvgPercent >= 0 ? `+${dayPoint.deltaVsAvgPercent}%` : `${dayPoint.deltaVsAvgPercent}%`}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Bar representation */}
                    {dayPoint.isFuture ? (
                      <div
                        className="w-full border-b border-dotted border-neutral-200 h-1 opacity-50"
                        title={`Día ${dayPoint.day}: Sin registros aún (mes en curso)`}
                      />
                    ) : isZero ? (
                      <div
                        className={cn(
                          "w-full rounded-xs transition-colors h-[2px]",
                          isSunday ? "bg-neutral-100" : "bg-neutral-200/70"
                        )}
                      />
                    ) : (
                      <div
                        className="w-full rounded-t-[4px] sm:rounded-t-[5px] transition-all duration-200 group-hover:brightness-95 relative"
                        style={{ ...dailyBarStyle, height: `${heightPct}%` }}
                      />
                    )}

                    {/* X-axis Day Number Label */}
                    <span
                      className={cn(
                        "text-[8px] sm:text-[9px] font-mono transition-colors text-center leading-none",
                        dayPoint.day % 5 === 0 || dayPoint.day === 1 || isDaySelected || isPeak ? "block" : "hidden sm:block",
                        isDaySelected || isPeak
                          ? "text-[#D94E28] font-bold"
                          : hoveredDayIdx === index
                          ? "text-neutral-900 font-bold"
                          : isSunday
                          ? "text-neutral-300"
                          : "text-neutral-400 group-hover:text-neutral-700"
                      )}
                    >
                      {dayPoint.dayLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Footer of Daily Chart */}
          <div className="pt-3 border-t border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between text-[11px] font-mono text-neutral-500 mt-2 gap-1">
            <span>
              Día récord:{" "}
              <strong className="text-neutral-900 font-semibold">
                Día {dailyBreakdown.peakDay?.dayLabel || "—"} ({dailyBreakdown.peakDay?.dayName})
              </strong>{" "}
              con{" "}
              <strong className="text-neutral-900 font-semibold">
                {dailyBreakdown.peakDay?.value || 0} instalaciones
              </strong>
            </span>

            <div className="flex items-center gap-2">
              {selectedDate ? (
                <button
                  onClick={() => onSelectDate && onSelectDate("")}
                  className="px-1.5 py-0.5 text-neutral-600 hover:text-neutral-900 flex items-center gap-1 cursor-pointer transition-colors"
                  title={`Quitar filtro de día (${selectedDate})`}
                  aria-label="Quitar filtro de día"
                >
                  <X className="w-3.5 h-3.5 stroke-[1.75]" />
                  <span className="text-[10px] font-mono">{selectedDate}</span>
                </button>
              ) : (
                <span className="text-neutral-400">
                  Haz clic en cualquier día para filtrar el dashboard
                </span>
              )}

              <button
                onClick={handleBackToMonthly}
                className="p-1 text-neutral-400 hover:text-neutral-900 flex items-center justify-center cursor-pointer transition-colors"
                title="Volver a vista de meses"
                aria-label="Volver a meses"
              >
                <ArrowLeft className="w-3.5 h-3.5 stroke-[1.75]" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
