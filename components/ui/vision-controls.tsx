"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  VISION_SCALES,
  VISION_THEMES,
  useVisionScale,
  useVisionTheme,
} from "@/lib/vision-theme";

interface VisionControlsProps {
  variant?: "inline" | "sidebar" | "popover";
  includeScale?: boolean;
  className?: string;
}

export function VisionControls({
  variant = "inline",
  includeScale = true,
  className,
}: VisionControlsProps) {
  const [visionTheme, setVisionTheme] = useVisionTheme();
  const [visionScale, setVisionScale] = useVisionScale();
  const [open, setOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", handleClickOutside);
    return () => window.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  if (variant === "sidebar") {
    return (
      <div className={cn("px-2 py-2.5 space-y-2.5 select-none", className)} suppressHydrationWarning>
        <div className="space-y-1.5">
          <span className="sidebar-separator-title block">Apariencia</span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" role="group" aria-label="Fondo de pantalla">
            {VISION_THEMES.map((opt) => {
              const active = visionTheme === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  title={opt.hint}
                  onClick={() => setVisionTheme(opt.key)}
                  className={cn(
                    "pb-0.5 transition-colors cursor-pointer text-[11px]",
                    active
                      ? "text-neutral-950 font-semibold border-b-2 border-neutral-900"
                      : "text-neutral-500 hover:text-neutral-950 font-medium"
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {includeScale && (
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 text-[11px]" role="group" aria-label="Tamaño de texto">
              <span className="text-neutral-400">Texto:</span>
              {VISION_SCALES.map((opt) => {
                const active = visionScale === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={active}
                    title={opt.hint}
                    onClick={() => setVisionScale(opt.key)}
                    className={cn(
                      "pb-0.5 transition-colors cursor-pointer",
                      active
                        ? "text-neutral-950 font-semibold border-b-2 border-neutral-900"
                        : "text-neutral-500 hover:text-neutral-950 font-medium"
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (variant === "popover") {
    const activeThemeObj = VISION_THEMES.find((t) => t.key === visionTheme) || VISION_THEMES[0];
    return (
      <div ref={popoverRef} className={cn("relative inline-block text-left", className)}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1 text-xs text-neutral-600 hover:text-neutral-950 transition-colors cursor-pointer py-1"
          title="Cambiar tema visual y tamaño de texto"
          aria-expanded={open}
        >
          <span>Tema:</span>
          <span className="font-semibold text-neutral-900">{activeThemeObj.label}</span>
          <ChevronDown
            className={cn(
              "w-3 h-3 text-neutral-400 transition-transform duration-150",
              open && "rotate-180 text-neutral-900"
            )}
          />
        </button>

        {open && (
          <div className="vision-popover absolute right-0 top-full mt-2 w-64 bg-white rounded-lg shadow-xl border border-neutral-200/90 p-3.5 z-50 space-y-3 animate-in fade-in zoom-in-95 duration-100">
            <div className="space-y-1.5">
              <span className="text-[11px] text-neutral-500 font-medium block">Fondo</span>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs" role="group" aria-label="Fondo de pantalla">
                {VISION_THEMES.map((opt) => {
                  const active = visionTheme === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      aria-pressed={active}
                      title={opt.hint}
                      onClick={() => setVisionTheme(opt.key)}
                      className={cn(
                        "pb-0.5 transition-colors cursor-pointer",
                        active
                          ? "text-neutral-950 font-semibold border-b-2 border-neutral-900"
                          : "text-neutral-600 hover:text-neutral-950 font-medium"
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {includeScale && (
              <>
                <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-neutral-200 to-transparent" />
                <div className="space-y-1.5">
                  <span className="text-[11px] text-neutral-500 font-medium block">Tamaño de texto</span>
                  <div className="flex items-center gap-3 text-xs" role="group" aria-label="Tamaño de texto">
                    {VISION_SCALES.map((opt) => {
                      const active = visionScale === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          aria-pressed={active}
                          title={opt.hint}
                          onClick={() => setVisionScale(opt.key)}
                          className={cn(
                            "pb-0.5 transition-colors cursor-pointer",
                            active
                              ? "text-neutral-950 font-semibold border-b-2 border-neutral-900"
                              : "text-neutral-600 hover:text-neutral-950 font-medium"
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs select-none", className)} suppressHydrationWarning>
      <div className="flex items-center gap-2.5" role="group" aria-label="Fondo de pantalla">
        <span className="text-neutral-500">Fondo:</span>
        {VISION_THEMES.map((opt) => {
          const active = visionTheme === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              aria-pressed={active}
              title={opt.hint}
              onClick={() => setVisionTheme(opt.key)}
              className={cn(
                "pb-0.5 transition-colors cursor-pointer",
                active
                  ? "text-neutral-950 font-semibold border-b-2 border-neutral-900"
                  : "text-neutral-600 hover:text-neutral-950 font-medium"
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {includeScale && (
        <div className="flex items-center gap-2.5" role="group" aria-label="Tamaño de texto">
          <span className="text-neutral-500">Texto:</span>
          {VISION_SCALES.map((opt) => {
            const active = visionScale === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                title={opt.hint}
                onClick={() => setVisionScale(opt.key)}
                className={cn(
                  "pb-0.5 transition-colors cursor-pointer",
                  active
                    ? "text-neutral-950 font-semibold border-b-2 border-neutral-900"
                    : "text-neutral-600 hover:text-neutral-950 font-medium"
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
