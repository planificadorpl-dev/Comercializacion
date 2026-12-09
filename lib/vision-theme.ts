"use client";

import { useMemo, useSyncExternalStore } from "react";

export type VisionTheme = "light" | "warm" | "dark" | "elevenlabs";
export type VisionScale = "100" | "115" | "130";

export const VISION_THEME_KEY = "comercializacion_vision_theme";
export const VISION_SCALE_KEY = "comercializacion_vision_scale";
export const VISION_THEME_FALLBACK_KEY = "monitor_vision_theme";
export const VISION_SCALE_FALLBACK_KEY = "monitor_vision_scale";
export const VISION_CHANGE_EVENT = "comercializacion-vision-prefs-change";

export const VISION_THEMES: Array<{ key: VisionTheme; label: string; hint: string }> = [
  { key: "light", label: "Claro", hint: "Fondo blanco de alto contraste" },
  { key: "warm", label: "Cálido", hint: "Fondo papel suave para reducir reflejo" },
  { key: "dark", label: "Oscuro", hint: "Fondo oscuro antifotofobia" },
  {
    key: "elevenlabs",
    label: "ElevenLabs",
    hint: "Estética Warm Stone (#FDFCFC / #F5F3F1, Inter + Geist Mono)",
  },
];

export const VISION_SCALES: Array<{ key: VisionScale; label: string; hint: string }> = [
  { key: "100", label: "Normal", hint: "Tamaño de texto estándar (100%)" },
  { key: "115", label: "Grande", hint: "Texto ampliado (115%)" },
  { key: "130", label: "Extra", hint: "Texto extra grande (130%)" },
];

export function isValidVisionTheme(val: string | null | undefined): val is VisionTheme {
  return val === "light" || val === "warm" || val === "dark" || val === "elevenlabs";
}

export function isValidVisionScale(val: string | null | undefined): val is VisionScale {
  return val === "100" || val === "115" || val === "130";
}

function subscribeVisionPrefs(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(VISION_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(VISION_CHANGE_EVENT, callback);
  };
}

export function getVisionThemeSnapshot(): VisionTheme {
  if (typeof document === "undefined") return "light";
  try {
    const raw =
      document.documentElement.dataset.visionTheme ||
      localStorage.getItem(VISION_THEME_KEY) ||
      localStorage.getItem(VISION_THEME_FALLBACK_KEY);
    if (isValidVisionTheme(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return "light";
}

export function getVisionScaleSnapshot(): VisionScale {
  if (typeof document === "undefined") return "100";
  try {
    const raw =
      document.documentElement.dataset.visionScale ||
      localStorage.getItem(VISION_SCALE_KEY) ||
      localStorage.getItem(VISION_SCALE_FALLBACK_KEY);
    if (isValidVisionScale(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return "100";
}

export function setStoredVisionTheme(next: VisionTheme) {
  if (typeof document === "undefined") return;
  try {
    document.documentElement.setAttribute("data-vision-theme", next);
    localStorage.setItem(VISION_THEME_KEY, next);
    window.dispatchEvent(new Event(VISION_CHANGE_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function setStoredVisionScale(next: VisionScale) {
  if (typeof document === "undefined") return;
  try {
    document.documentElement.setAttribute("data-vision-scale", next);
    localStorage.setItem(VISION_SCALE_KEY, next);
    window.dispatchEvent(new Event(VISION_CHANGE_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function useVisionTheme(): [VisionTheme, (next: VisionTheme) => void] {
  const theme = useSyncExternalStore<VisionTheme>(
    subscribeVisionPrefs,
    getVisionThemeSnapshot,
    () => "light"
  );
  return [theme, setStoredVisionTheme];
}

export function useVisionScale(): [VisionScale, (next: VisionScale) => void] {
  const scale = useSyncExternalStore<VisionScale>(
    subscribeVisionPrefs,
    getVisionScaleSnapshot,
    () => "100"
  );
  return [scale, setStoredVisionScale];
}

export function useVisionChartTheme() {
  const [visionTheme] = useVisionTheme();

  return useMemo(() => {
    if (visionTheme === "dark") {
      return {
        visionTheme,
        canvasBg: "#111214",
        emeraldAccent: "#34D399",
        orangeAccent: "#FB923C",
        gridStroke: "#272B34",
        axisTick: "#9CA3AF",
        lineBaseStroke: "#6B7280",
        barGrayGradient: "linear-gradient(180deg, #525967 0%, #313641 100%)",
        barSlateGradient: "linear-gradient(180deg, #6B7280 0%, #4B5563 100%)",
        barActiveGradient: "linear-gradient(135deg, #F4F3EE 0%, #B4B2AA 48%, #E2E0D8 100%)",
        dotGrayColor: "#6B7280",
        neutralPalette: ["#6B7280", "#525967", "#434955", "#353A45", "#272B34"],
        tooltipContentStyle: {
          backgroundColor: "#181B20",
          border: "1px solid #313641",
          borderRadius: "8px",
          fontSize: "12px",
          color: "#F4F3EE",
          boxShadow: "0 4px 14px rgba(0,0,0,0.45)",
        },
        tooltipItemStyle: { color: "#F4F3EE" },
        tooltipLabelStyle: { color: "#B4B2AA" },
      };
    }

    if (visionTheme === "warm") {
      return {
        visionTheme,
        canvasBg: "#F4EFE4",
        emeraldAccent: "#065F46",
        orangeAccent: "#B45309",
        gridStroke: "#DDD4C0",
        axisTick: "#4B443B",
        lineBaseStroke: "#8C7F6A",
        barGrayGradient: "linear-gradient(180deg, #C7BCA7 0%, #DDD4C0 100%)",
        barSlateGradient: "linear-gradient(180deg, #B5A890 0%, #CCC1AC 100%)",
        barActiveGradient: "linear-gradient(135deg, #24201B 0%, #5C5346 48%, #141210 100%)",
        dotGrayColor: "#C7BCA7",
        neutralPalette: ["#B5A890", "#C7BCA7", "#D4C9B6", "#DFD6C3", "#EAE3D3"],
        tooltipContentStyle: {
          backgroundColor: "#FAF7F0",
          border: "1px solid #CFC4AE",
          borderRadius: "8px",
          fontSize: "12px",
          color: "#141210",
          boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
        },
        tooltipItemStyle: { color: "#141210" },
        tooltipLabelStyle: { color: "#4B443B" },
      };
    }

    if (visionTheme === "elevenlabs") {
      return {
        visionTheme,
        canvasBg: "#FDFCFC",
        emeraldAccent: "#00A63E",
        orangeAccent: "#EA580C",
        gridStroke: "#EBE8E4",
        axisTick: "#59544F",
        lineBaseStroke: "#A59F97",
        barGrayGradient: "linear-gradient(180deg, #D7D2CC 0%, #EBE8E4 100%)",
        barSlateGradient: "linear-gradient(180deg, #C4BEB6 0%, #DBD6D0 100%)",
        barActiveGradient: "linear-gradient(135deg, #292524 0%, #59544F 48%, #000000 100%)",
        dotGrayColor: "#D7D2CC",
        neutralPalette: ["#B8B1A8", "#CCC7C0", "#DBD7D2", "#E6E3DF", "#F0EEEB"],
        tooltipContentStyle: {
          backgroundColor: "#0A0A0A",
          border: "1px solid #292524",
          borderRadius: "12px",
          fontSize: "12px",
          color: "#FFFFFF",
          boxShadow: "0 12px 32px rgba(0,0,0,0.24)",
        },
        tooltipItemStyle: { color: "#FFFFFF" },
        tooltipLabelStyle: { color: "#A59F97" },
      };
    }

    return {
      visionTheme,
      canvasBg: "#FFFFFF",
      emeraldAccent: "#059669",
      orangeAccent: "#D94E28",
      gridStroke: "#F0F0F0",
      axisTick: "#737373",
      lineBaseStroke: "#A3A3A3",
      barGrayGradient: "linear-gradient(180deg, #CFCFD4 0%, #DCDCE1 100%)",
      barSlateGradient: "linear-gradient(180deg, #B8B8C0 0%, #CECED5 100%)",
      barActiveGradient: "linear-gradient(135deg, #27272A 0%, #52525B 48%, #18181B 100%)",
      dotGrayColor: "#CFCFD4",
      neutralPalette: ["#B8B8C0", "#CFCFD4", "#DCDCE1", "#E4E4E7", "#ECECF0"],
      tooltipContentStyle: {
        backgroundColor: "#0A0A0A",
        border: "none",
        borderRadius: "6px",
        fontSize: "12px",
        color: "#FFFFFF",
        boxShadow: "0 4px 12px rgba(0,0,0,0.12)",
      },
      tooltipItemStyle: { color: "#FFFFFF" },
      tooltipLabelStyle: { color: "#A1A1AA" },
    };
  }, [visionTheme]);
}
