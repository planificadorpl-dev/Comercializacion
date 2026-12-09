"use client";

import { useState, useMemo } from "react";
import { cn, formatNumber } from "@/lib/utils";

interface PlanItem {
  name: string;
  value: number;
}

interface PlansCardProps {
  title?: string;
  subtitle?: string;
  currentPeriod?: string;
  data: PlanItem[];
  totalCount?: number;
  onSelectPlan?: (plan: string) => void;
  selectedPlan?: string;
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

export function PlansCard({
  title = "Planes Contratados",
  subtitle = "Distribución de paquetes activos",
  currentPeriod = "Todos los meses",
  data,
  totalCount,
  onSelectPlan,
  selectedPlan,
  className,
}: PlansCardProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const validPlans = useMemo(() => {
    return data.filter((d) => {
      const name = (d.name || "").trim().toLowerCase();
      return name && name !== "n/a" && name !== "na" && name !== "sin plan" && name !== "undefined";
    });
  }, [data]);

  const total = useMemo(() => {
    return totalCount || validPlans.reduce((acc, curr) => acc + curr.value, 0) || 1;
  }, [totalCount, validPlans]);

  const topPlans = useMemo(() => {
    if (validPlans.length === 0) {
      return [];
    }
    return validPlans.slice(0, 5).map((d) => ({
      name: d.name,
      value: d.value,
      percentage: Math.min(100, Math.round((d.value / total) * 100)),
    }));
  }, [validPlans, total]);

  const activeItem = hoveredIndex !== null ? topPlans[hoveredIndex] : null;

  return (
    <div className={cn("p-4 sm:p-6 bg-white flex flex-col justify-between h-full select-none", className)}>
      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-sm font-semibold text-neutral-900 tracking-tight">{title}</h3>
          <span className="text-[10px] font-mono text-neutral-400">{currentPeriod}</span>
        </div>
        <p className="text-[11px] font-mono text-neutral-500 mb-2">{subtitle}</p>

        {/* ElevenLabs Silk-Fade Bars (replaces Donut) */}
        <div className="w-full my-2">
          {topPlans.length > 0 ? (
            (() => {
              const maxVal = Math.max(...topPlans.map((p) => p.value), 1);
              return (
                <div className="h-32 w-full pt-4 flex items-end justify-between gap-2 px-1">
                  {topPlans.map((item, idx) => {
                    const heightPct = Math.max(16, Math.round((item.value / maxVal) * 86));
                    const isFirst = idx === 0;
                    const isSelected = selectedPlan === item.name;
                    const isHovered = hoveredIndex === idx;
                    return (
                      <div
                        key={item.name}
                        onClick={() => onSelectPlan && onSelectPlan(item.name)}
                        onMouseEnter={() => setHoveredIndex(idx)}
                        onMouseLeave={() => setHoveredIndex(null)}
                        className="flex-1 h-full flex flex-col items-center justify-end gap-1 cursor-pointer group min-w-0"
                      >
                        <span
                          className={cn(
                            "text-[9px] font-mono leading-none whitespace-nowrap",
                            isFirst || isSelected ? "text-[#D94E28] font-bold" : "text-neutral-500"
                          )}
                        >
                          {item.percentage}%
                        </span>
                        <div
                          className={cn(
                            "w-full max-w-[34px] rounded-t-[6px] transition-all duration-200",
                            isHovered && "brightness-95"
                          )}
                          style={{
                            ...(isFirst || isSelected ? ELEVEN_BAR_CORAL : ELEVEN_BAR_GRAY),
                            height: `${heightPct}%`,
                          }}
                        />
                        <span className="text-[9px] font-mono text-neutral-500 truncate w-full text-center leading-tight">
                          {item.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })()
          ) : (
            <div className="h-32 flex items-center justify-center text-xs font-mono text-neutral-400">
              Sin datos
            </div>
          )}
        </div>

        {/* Legend Breakdown */}
        <div className="space-y-1.5 mt-2 text-xs font-mono">
          {topPlans.map((item, idx) => {
            const isSelected = selectedPlan === item.name;
            const isHovered = hoveredIndex === idx;

            return (
              <div
                key={idx}
                onClick={() => onSelectPlan && onSelectPlan(item.name)}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className={cn(
                  "flex items-center justify-between p-1.5 rounded cursor-pointer transition-colors",
                  isHovered
                    ? "bg-neutral-100 text-neutral-900"
                    : isSelected
                    ? "bg-neutral-100 text-neutral-900 font-semibold"
                    : "hover:bg-neutral-50 text-neutral-600"
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={cn(
                      "w-2 h-2 rounded-xs shrink-0",
                      idx === 0 || isSelected ? "bg-[#D94E28]" : "bg-[#CFCFD4]"
                    )}
                  />
                  <span className="truncate text-neutral-800 font-medium">
                    {item.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-neutral-400">
                    {formatNumber(item.value)}
                  </span>
                  <span className="text-neutral-900 font-bold w-9 text-right font-mono">
                    {item.percentage}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div className="pt-3 border-t border-neutral-100 text-[11px] font-mono text-neutral-500 mt-4 flex items-center justify-between">
        <span>Plan principal:</span>
        <span className="text-neutral-900 font-semibold font-mono">
          {topPlans[0]?.name || "N/A"}{topPlans[0]?.percentage ? ` (${topPlans[0].percentage}%)` : ""}
        </span>
      </div>
    </div>
  );
}
