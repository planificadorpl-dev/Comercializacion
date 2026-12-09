"use client";

import { useState, useMemo } from "react";
import { cn, formatNumber, formatProperCase } from "@/lib/utils";

interface StatusItem {
  name: string;
  value: number;
}

interface ConnectionTypeCardProps {
  title?: string;
  subtitle?: string;
  data: StatusItem[];
  totalCount?: number;
  onSelectStatus?: (status: string) => void;
  selectedStatus?: string;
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

export function ConnectionTypeCard({
  title = "Tipo de Solicitud / Conexión",
  subtitle = "Distribución por tipo de solicitud y conexión",
  data,
  totalCount,
  onSelectStatus,
  selectedStatus,
  className,
}: ConnectionTypeCardProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const topItems = useMemo(() => {
    if (data.length === 0) {
      return [];
    }
    const total = totalCount || data.reduce((sum, d) => sum + d.value, 0) || 1;
    // Show all significant categories up to 6 so Exonerado is always visible
    return data.slice(0, 6).map((d) => ({
      name: d.name,
      value: d.value,
      percentage: Math.min(100, Math.round((d.value / total) * 100)),
    }));
  }, [data, totalCount]);

  const total = useMemo(() => {
    return totalCount || topItems.reduce((sum, d) => sum + d.value, 0);
  }, [totalCount, topItems]);

  const activeItem = hoveredIndex !== null ? topItems[hoveredIndex] : null;

  return (
    <div className={cn("p-4 sm:p-6 bg-white flex flex-col justify-between h-full select-none", className)}>
      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-sm font-semibold text-neutral-900 tracking-tight">{title}</h3>
          <span className="text-[11px] font-mono text-neutral-400">
            {formatNumber(total)} total
          </span>
        </div>
        <p className="text-[11px] font-mono text-neutral-500 mb-2">{subtitle}</p>

        {/* ElevenLabs Silk-Fade Bars (replaces Donut) */}
        <div className="w-full my-2">
          {topItems.length > 0 ? (
            (() => {
              const barItems = topItems.slice(0, 5);
              const maxVal = Math.max(...barItems.map((b) => b.value), 1);
              return (
                <div className="h-32 w-full pt-4 flex items-end justify-between gap-2 px-1">
                  {barItems.map((item, idx) => {
                    const heightPct = Math.max(16, Math.round((item.value / maxVal) * 86));
                    const isFirst = idx === 0;
                    const isSelected = selectedStatus === item.name;
                    const isHovered = hoveredIndex === idx;
                    return (
                      <div
                        key={item.name}
                        onClick={() => onSelectStatus && onSelectStatus(item.name)}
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
                        <span className="text-[9px] font-sans text-neutral-500 truncate w-full text-center leading-tight">
                          {formatProperCase(item.name).slice(0, 7)}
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
          {topItems.map((item, idx) => {
            const isSelected = selectedStatus === item.name;
            const isHovered = hoveredIndex === idx;

            return (
              <div
                key={idx}
                onClick={() => onSelectStatus && onSelectStatus(item.name)}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className={cn(
                  "flex items-center justify-between cursor-pointer transition-colors px-1.5 py-1 rounded",
                  isHovered
                    ? "bg-neutral-100 text-neutral-900"
                    : isSelected
                    ? "bg-neutral-100 text-neutral-900 font-semibold"
                    : "hover:bg-neutral-50"
                )}
              >
                <span className="flex items-center gap-2 text-neutral-700 truncate max-w-[150px]">
                  <span
                    className={cn(
                      "w-2 h-2 rounded-xs shrink-0 transition-transform",
                      idx === 0 || isSelected ? "bg-[#D94E28]" : "bg-[#CFCFD4]"
                    )}
                    style={{ transform: isHovered ? "scale(1.2)" : "scale(1)" }}
                  />
                  <span className="truncate">{formatProperCase(item.name)}</span>
                </span>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-[11px] text-neutral-400 font-mono">
                    {formatNumber(item.value)}
                  </span>
                  <span className="text-neutral-900 font-bold w-9 text-right">{item.percentage}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div className="pt-3 border-t border-neutral-100 text-[11px] font-mono text-neutral-500 mt-3 flex items-center justify-between">
        <span>Mayor tipo: <strong className="text-neutral-900 font-semibold">{formatProperCase(topItems[0]?.name || "N/A")}</strong></span>
        <span className="text-neutral-900 font-bold">{topItems[0]?.percentage || 0}%</span>
      </div>
    </div>
  );
}
