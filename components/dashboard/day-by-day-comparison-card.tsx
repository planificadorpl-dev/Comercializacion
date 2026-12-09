"use client";

import { useState, useMemo, useEffect } from "react";
import { ChevronDown, Check, X } from "lucide-react";
import { cn, formatNumber, formatProperCase } from "@/lib/utils";
import { Installation, Solicitud, MONTH_ORDER } from "@/lib/dashboard-data";
import {
  calculateDayByDayMTDComparison,
  DayByDayMTDComparison,
} from "@/lib/analytics-comparison";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface DayByDayComparisonCardProps {
  installations: Installation[];
  solicitudes?: Solicitud[];
  defaultMonthA?: string;
  defaultMonthB?: string;
  onSelectDate?: (dateStr: string) => void;
  selectedDate?: string;
  className?: string;
}

const ELEVEN_MASK_FADE: React.CSSProperties = {
  maskImage: "linear-gradient(to bottom, #000000 0%, #000000 60%, rgba(0,0,0,0.42) 84%, transparent 100%)",
  WebkitMaskImage: "linear-gradient(to bottom, #000000 0%, #000000 60%, rgba(0,0,0,0.42) 84%, transparent 100%)",
};

const ELEVEN_BAR_GRAY: React.CSSProperties = {
  ...ELEVEN_MASK_FADE,
  background: "linear-gradient(180deg, #CFCFD4 0%, #DCDCE1 100%)",
};

const ELEVEN_BAR_CORAL: React.CSSProperties = {
  ...ELEVEN_MASK_FADE,
  background: "linear-gradient(128deg, #D94E28 0%, #E6653D 34%, #F39776 52%, #DC542E 74%, #EA7A57 100%)",
};

export function DayByDayComparisonCard({
  installations = [],
  solicitudes = [],
  defaultMonthA,
  defaultMonthB,
  onSelectDate,
  selectedDate,
  className,
}: DayByDayComparisonCardProps) {
  const currentIdx = new Date().getMonth();
  const fallbackMonthB = MONTH_ORDER[currentIdx] || "Noviembre";
  const fallbackMonthA = currentIdx > 0 ? MONTH_ORDER[currentIdx - 1] : "Octubre";

  const availableMonths = useMemo(() => {
    const set = new Set(
      [
        ...installations.map((d) => formatProperCase(d.mes)),
        ...solicitudes.map((s) => formatProperCase(s.mes)),
      ].filter(Boolean)
    );
    return MONTH_ORDER.filter((m) => set.has(m));
  }, [installations, solicitudes]);

  const [monthA, setMonthA] = useState<string>(() => {
    const targetA = defaultMonthA || fallbackMonthA;
    return availableMonths.includes(targetA)
      ? targetA
      : availableMonths[availableMonths.length - 2] || fallbackMonthA;
  });

  const [monthB, setMonthB] = useState<string>(() => {
    const targetB = defaultMonthB || fallbackMonthB;
    return availableMonths.includes(targetB)
      ? targetB
      : availableMonths[availableMonths.length - 1] || fallbackMonthB;
  });

  useEffect(() => {
    if (defaultMonthB && availableMonths.includes(defaultMonthB)) {
      setMonthB(defaultMonthB);
      const bIdx = availableMonths.indexOf(defaultMonthB);
      if (!defaultMonthA && bIdx > 0) {
        setMonthA(availableMonths[bIdx - 1]);
      }
    }
  }, [defaultMonthB, defaultMonthA, availableMonths]);

  useEffect(() => {
    if (defaultMonthA && availableMonths.includes(defaultMonthA)) {
      setMonthA(defaultMonthA);
    }
  }, [defaultMonthA, availableMonths]);

  const [displayMode, setDisplayMode] = useState<"daily" | "cumulative" | "table">("daily");
  const [metricType, setMetricType] = useState<"installations" | "solicitudes">("installations");
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  // Auto-fallback to installations if solicitudes has no data (e.g. 2025)
  useEffect(() => {
    if (solicitudes.length === 0 && metricType === "solicitudes") {
      setMetricType("installations");
    }
  }, [solicitudes.length, metricType]);

  const activeDataset = metricType === "installations" ? installations : (solicitudes as any[]);

  const comparison: DayByDayMTDComparison = useMemo(() => {
    return calculateDayByDayMTDComparison(activeDataset, monthA, monthB, true);
  }, [activeDataset, monthA, monthB]);

  const isDeficit = comparison.differenceMTD < 0;
  const unitShort = metricType === "solicitudes" ? "sol." : "inst.";

  const isCumulative = displayMode === "cumulative";
  const rawMaxVal = useMemo(() => {
    if (comparison.rows.length === 0) return 10;
    if (isCumulative) {
      return Math.max(
        ...comparison.rows.map((r) => Math.max(r.cumulativeA, r.cumulativeB)),
        1
      );
    }
    return Math.max(...comparison.rows.map((r) => Math.max(r.valueA, r.valueB)), 1);
  }, [comparison.rows, isCumulative]);

  const ceiling = Math.max(10, Math.ceil(rawMaxVal / 10) * 10);
  const yAxisTicks = [
    ceiling,
    Math.round(ceiling * 0.75),
    Math.round(ceiling * 0.5),
    Math.round(ceiling * 0.25),
    0,
  ];

  // Auto-split table into 2 compact columns only when > 10 days so short MTD cutoffs look clean
  const useTwoColTable = comparison.rows.length > 10;
  const midIndex = Math.ceil(comparison.rows.length / 2);
  const leftRows = useMemo(() => comparison.rows.slice(0, midIndex), [comparison.rows, midIndex]);
  const rightRows = useMemo(() => comparison.rows.slice(midIndex), [comparison.rows, midIndex]);

  const renderComparisonRow = (row: (typeof comparison.rows)[0]) => {
    const isSelected = selectedDate === row.dateStrB;
    return (
      <tr
        key={row.day}
        onClick={() => {
          if (onSelectDate) {
            onSelectDate(isSelected ? "" : row.dateStrB);
          }
        }}
        className={cn(
          "hover:bg-neutral-50/80 transition-colors cursor-pointer",
          isSelected && "bg-neutral-100/80 font-semibold"
        )}
      >
        <td className="py-1 px-2 text-center text-neutral-400 font-mono">
          {String(row.day).padStart(2, "0")}
        </td>
        <td className="py-1 px-2 text-center">
          <span className={cn(row.valueA === 0 ? "text-neutral-300" : "text-neutral-600")}>
            {row.valueA}
          </span>
        </td>
        <td className="py-1 px-2 text-center font-medium">
          <span className={cn(row.valueB === 0 ? "text-neutral-300" : "text-neutral-950")}>
            {row.valueB}
          </span>
        </td>
        <td className="py-1 px-2 text-center">
          <span
            className={cn(
              "font-mono font-medium",
              row.diff > 0
                ? "text-emerald-700"
                : row.diff < 0
                ? "text-neutral-500"
                : "text-neutral-300"
            )}
          >
            {row.diff > 0 ? `+${row.diff}` : row.diff === 0 ? "0" : row.diff}
          </span>
        </td>
      </tr>
    );
  };

  return (
    <div className={cn("bg-white flex flex-col justify-between select-none", className)}>
      {/* Minimalist Single-Block Header (Zero boxed pills, inline month selectors) */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between mb-3 gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            <span className="font-semibold text-neutral-900 tracking-tight">Comparativa MTD:</span>

            {/* Month B (Actual) inline typographic dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex items-center gap-0.5 text-sm font-semibold text-neutral-900 hover:text-black transition-colors focus:outline-none cursor-pointer group">
                <span className="underline decoration-neutral-300 group-hover:decoration-neutral-900 underline-offset-4">
                  {monthB}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-neutral-400 group-hover:text-neutral-800 transition-colors" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-[8.5rem] p-1 bg-white border border-neutral-200/90 shadow-md rounded-lg font-mono text-xs z-50">
                {availableMonths.map((m) => (
                  <DropdownMenuItem
                    key={m}
                    onClick={() => setMonthB(m)}
                    className={cn(
                      "flex items-center justify-between px-2.5 py-1.5 rounded-md cursor-pointer transition-colors text-xs font-mono",
                      m === monthB
                        ? "bg-neutral-900 text-white font-semibold focus:bg-neutral-900 focus:text-white"
                        : "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900"
                    )}
                  >
                    <span>{m}</span>
                    {m === monthB && <Check className="w-3.5 h-3.5 stroke-[2]" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <span className="text-neutral-400 font-normal text-xs">vs</span>

            {/* Month A (Base) inline typographic dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex items-center gap-0.5 text-sm font-medium text-neutral-600 hover:text-neutral-950 transition-colors focus:outline-none cursor-pointer group">
                <span className="underline decoration-neutral-300 group-hover:decoration-neutral-900 underline-offset-4">
                  {monthA}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-neutral-400 group-hover:text-neutral-800 transition-colors" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-[8.5rem] p-1 bg-white border border-neutral-200/90 shadow-md rounded-lg font-mono text-xs z-50">
                {availableMonths.map((m) => (
                  <DropdownMenuItem
                    key={m}
                    onClick={() => setMonthA(m)}
                    className={cn(
                      "flex items-center justify-between px-2.5 py-1.5 rounded-md cursor-pointer transition-colors text-xs font-mono",
                      m === monthA
                        ? "bg-neutral-900 text-white font-semibold focus:bg-neutral-900 focus:text-white"
                        : "text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900"
                    )}
                  >
                    <span>{m}</span>
                    {m === monthA && <Check className="w-3.5 h-3.5 stroke-[2]" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Clean Monospace Legend & Net Variation */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-neutral-500 mt-1">
            <span>Corte d.{comparison.cutoffDay}</span>
            <span className="text-neutral-300">•</span>
            <span className="inline-flex items-center gap-1 text-neutral-900 font-medium">
              <span
                className="w-2.5 h-2.5 rounded-xs"
                style={{ background: "linear-gradient(135deg, #D94E28 0%, #F39776 100%)" }}
              />
              {monthB.slice(0, 3)}: {formatNumber(comparison.totalMonthBMTD)}
            </span>
            <span className="inline-flex items-center gap-1 text-neutral-500">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#CFCFD4]" />
              {monthA.slice(0, 3)}: {formatNumber(comparison.totalMonthAMTD)}
            </span>
            <span className="text-neutral-300">•</span>
            <span className={cn("font-medium", isDeficit ? "text-neutral-600" : "text-emerald-700")}>
              {comparison.differenceMTD > 0 ? `+${formatNumber(comparison.differenceMTD)}` : formatNumber(comparison.differenceMTD)} {unitShort} ({comparison.differencePercent > 0 ? `+${comparison.differencePercent}%` : `${comparison.differencePercent}%`})
            </span>
          </div>
        </div>

        {/* Right: Clean Typographic Mode Toggles (Zero boxes) */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono pt-0.5 shrink-0">
          {solicitudes.length > 0 && (
            <div className="flex items-center gap-2 pr-2 border-r border-neutral-200">
              <button
                type="button"
                onClick={() => setMetricType("installations")}
                className={cn(
                  "transition-colors cursor-pointer",
                  metricType === "installations"
                    ? "text-neutral-950 font-semibold underline decoration-neutral-900 underline-offset-4"
                    : "text-neutral-400 hover:text-neutral-800"
                )}
              >
                Inst.
              </button>
              <button
                type="button"
                onClick={() => setMetricType("solicitudes")}
                className={cn(
                  "transition-colors cursor-pointer",
                  metricType === "solicitudes"
                    ? "text-neutral-950 font-semibold underline decoration-neutral-900 underline-offset-4"
                    : "text-neutral-400 hover:text-neutral-800"
                )}
              >
                Sol.
              </button>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            {(
              [
                { id: "daily", label: "Por día" },
                { id: "cumulative", label: "Acumulado" },
                { id: "table", label: "Tabla" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDisplayMode(tab.id)}
                className={cn(
                  "transition-colors cursor-pointer",
                  displayMode === tab.id
                    ? "text-neutral-950 font-semibold underline decoration-neutral-900 underline-offset-4"
                    : "text-neutral-400 hover:text-neutral-800"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content: ElevenLabs Silk-Fade Paired Bars (Daily or Cumulative) or Compact Table */}
      {displayMode !== "table" ? (
        <div className="relative pt-6 pb-2">
          {/* Subtle Dotted Reference Grid Lines */}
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

          {/* Breathable ElevenLabs Paired Silk-Fade Bars (overflow-visible so hover tooltips never clip) */}
          <div className="relative h-60 w-full pt-12 flex items-end justify-between pl-4 sm:pl-6 pr-1 sm:pr-2 z-10 overflow-visible">
            {comparison.rows.map((row, index) => {
              const valA = isCumulative ? row.cumulativeA : row.valueA;
              const valB = isCumulative ? row.cumulativeB : row.valueB;
              const diffVal = isCumulative ? row.cumulativeDiff : row.diff;
              const heightA = ceiling > 0 && valA > 0 ? Math.max(8, Math.round((valA / ceiling) * 88)) : 0;
              const heightB = ceiling > 0 && valB > 0 ? Math.max(8, Math.round((valB / ceiling) * 88)) : 0;
              const isHovered = hoveredDay === row.day;
              const isSelected = selectedDate === row.dateStrB;
              const tooltipPosClass =
                index <= 2
                  ? "left-0"
                  : index >= comparison.rows.length - 3
                  ? "right-0"
                  : "left-1/2 -translate-x-1/2";

              return (
                <div
                  key={row.day}
                  onMouseEnter={() => setHoveredDay(row.day)}
                  onMouseLeave={() => setHoveredDay(null)}
                  onClick={() => {
                    if (onSelectDate) {
                      onSelectDate(isSelected ? "" : row.dateStrB);
                    }
                  }}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer h-full justify-end relative flex-1 min-w-0 max-w-[40px] mx-[1px]"
                >
                  {isHovered && (
                    <div className={cn(
                      "absolute top-0 bg-neutral-950 text-white font-mono text-[10px] px-2.5 py-1.5 rounded shadow-xl pointer-events-none whitespace-nowrap z-40 flex flex-col gap-0.5",
                      tooltipPosClass
                    )}>
                      <span className="text-neutral-300 text-[9px]">
                        Día {String(row.day).padStart(2, "0")} {isCumulative ? "(acumulado)" : "(diario)"}
                      </span>
                      <div className="flex items-center gap-2.5">
                        <span>
                          {monthB.slice(0, 3)}: <strong>{formatNumber(valB)}</strong>
                        </span>
                        <span className="text-neutral-400">
                          {monthA.slice(0, 3)}: {formatNumber(valA)}
                        </span>
                        <span className={diffVal >= 0 ? "text-emerald-300" : "text-neutral-400"}>
                          {diffVal > 0 ? `+${formatNumber(diffVal)}` : formatNumber(diffVal)}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="w-full h-full flex items-end justify-center gap-[2px] sm:gap-1">
                    {/* Month A (Base) Silver-Fade Bar */}
                    {valA > 0 ? (
                      <div
                        style={{ ...ELEVEN_BAR_GRAY, height: `${heightA}%` }}
                        className="flex-1 max-w-[12px] rounded-t-[4px] sm:rounded-t-[5px] transition-all duration-200 group-hover:brightness-95"
                      />
                    ) : (
                      <div className="flex-1 max-w-[12px] h-[2px] bg-neutral-200/70 rounded-xs" />
                    )}

                    {/* Month B (Actual) Coral-Silk Fade Bar */}
                    {valB > 0 ? (
                      <div
                        style={{ ...ELEVEN_BAR_CORAL, height: `${heightB}%` }}
                        className="flex-1 max-w-[12px] rounded-t-[4px] sm:rounded-t-[5px] transition-all duration-200 group-hover:brightness-95"
                      />
                    ) : (
                      <div className="flex-1 max-w-[12px] h-[2px] bg-neutral-200/70 rounded-xs" />
                    )}
                  </div>

                  {/* X-Axis Day Label */}
                  <span
                    className={cn(
                      "text-[8px] sm:text-[9px] font-mono transition-colors text-center leading-none",
                      comparison.rows.length <= 16 || row.day % 5 === 0 || row.day === 1 || row.day === comparison.cutoffDay || isSelected || isHovered
                        ? "block"
                        : "hidden sm:block",
                      isSelected
                        ? "text-[#D94E28] font-bold underline decoration-[#D94E28] underline-offset-4"
                        : isHovered
                        ? "text-neutral-900 font-bold"
                        : "text-neutral-400 group-hover:text-neutral-700"
                    )}
                  >
                    {String(row.day).padStart(2, "0")}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Compact Minimalist Table (Auto 2-col when > 10 days, 1-col when <= 10 days, max-h with subtle scroll if needed) */
        <div className="pt-1 pb-1 max-h-[248px] overflow-y-auto pr-1">
          {useTwoColTable ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
              <table className="w-full text-center border-collapse text-xs font-mono">
                <thead>
                  <tr className="border-b border-neutral-200 text-[10px] text-neutral-400 font-medium">
                    <th className="py-1 px-1.5 font-medium">Día</th>
                    <th className="py-1 px-1.5 font-medium">{monthA.slice(0, 3)}</th>
                    <th className="py-1 px-1.5 font-medium text-neutral-800">{monthB.slice(0, 3)}</th>
                    <th className="py-1 px-1.5 font-medium">Dif.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">{leftRows.map(renderComparisonRow)}</tbody>
              </table>

              <table className="w-full text-center border-collapse text-xs font-mono">
                <thead>
                  <tr className="border-b border-neutral-200 text-[10px] text-neutral-400 font-medium">
                    <th className="py-1 px-1.5 font-medium">Día</th>
                    <th className="py-1 px-1.5 font-medium">{monthA.slice(0, 3)}</th>
                    <th className="py-1 px-1.5 font-medium text-neutral-800">{monthB.slice(0, 3)}</th>
                    <th className="py-1 px-1.5 font-medium">Dif.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">{rightRows.map(renderComparisonRow)}</tbody>
              </table>
            </div>
          ) : (
            <table className="w-full text-center border-collapse text-xs font-mono">
              <thead>
                <tr className="border-b border-neutral-200 text-[10px] text-neutral-400 font-medium">
                  <th className="py-1.5 px-2 font-medium">Día</th>
                  <th className="py-1.5 px-2 font-medium">{monthA}</th>
                  <th className="py-1.5 px-2 font-medium text-neutral-800">{monthB}</th>
                  <th className="py-1.5 px-2 font-medium">Diferencia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">{comparison.rows.map(renderComparisonRow)}</tbody>
            </table>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="pt-3 border-t border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between text-[11px] font-mono text-neutral-500 mt-2 gap-1">
        <span>
          Ritmo diario:{" "}
          <strong className="text-neutral-900 font-semibold">
            {comparison.dailyAvgB}/d
          </strong>{" "}
          en {monthB.slice(0, 3)} vs{" "}
          <strong className="text-neutral-700 font-medium">
            {comparison.dailyAvgA}/d
          </strong>{" "}
          en {monthA.slice(0, 3)}
        </span>

        {selectedDate ? (
          <button
            type="button"
            onClick={() => onSelectDate && onSelectDate("")}
            className="text-neutral-600 hover:text-neutral-950 inline-flex items-center gap-1 cursor-pointer transition-colors"
            title={`Quitar filtro de día (${selectedDate})`}
          >
            <X className="w-3.5 h-3.5 stroke-[1.5]" />
            <span className="text-[10px]">{selectedDate}</span>
          </button>
        ) : (
          <span className="text-neutral-400">
            Haz clic en un día para filtrar el panel
          </span>
        )}
      </div>
    </div>
  );
}
