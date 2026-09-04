import { ColorValue } from "react-native";

export interface GlassStyle {
  fill: ColorValue;
  border: ColorValue;
  solidFallback: ColorValue;
}

export interface CycleWheelColors {
  baseHalo: ColorValue;
  inactive: ColorValue;
  active: ColorValue;
  glow: ColorValue;
}

export interface ThemeColors {
  background: ColorValue;
  surface: ColorValue;
  surfaceElevated: ColorValue;
  
  textPrimary: ColorValue;
  textSecondary: ColorValue;
  textTertiary: ColorValue;
  textOnGradient: ColorValue;
  
  accent: ColorValue;
  accentSoft: ColorValue;
  
  divider: ColorValue;
  overlay: ColorValue;
  
  glass: GlassStyle;
  cycleWheel: CycleWheelColors;
  
  gradientStops: readonly [string, string, string, string];
  gradientOverlay: ColorValue;
  
  statusBar: "light" | "dark";
  
  phaseMenstrual: ColorValue;
  phaseFollicular: ColorValue;
  phaseOvulatory: ColorValue;
  phaseLuteal: ColorValue;
}

export const lightTheme: ThemeColors = {
  background: "#172A46",
  surface: "#FFF4E6",
  surfaceElevated: "#E8E0F4",
  
  textPrimary: "#FFF4E6",
  textSecondary: "#D9D0E3",
  textTertiary: "#AAA5B9",
  textOnGradient: "#FFF4E6",
  
  accent: "#C9654B",
  accentSoft: "#FFF0E4",
  
  divider: "#314362",
  overlay: "rgba(0, 0, 0, 0.4)",
  
  glass: {
    fill: "#FFF4E6",
    border: "#D7CBE3",
    solidFallback: "#FFF4E6",
  },
  
  cycleWheel: {
    baseHalo: "rgba(246, 191, 211, 0.25)",
    inactive: "rgba(246, 191, 211, 0.15)",
    active: "rgba(246, 191, 211, 0.85)",
    glow: "rgba(246, 191, 211, 0.35)",
  },
  
  gradientStops: ["#C9654B", "#C9654B", "#C9654B", "#C9654B"] as const,
  gradientOverlay: "transparent",
  
  statusBar: "light",
  
  phaseMenstrual: "#B8B0D9",
  phaseFollicular: "#E7A477",
  phaseOvulatory: "#C9654B",
  phaseLuteal: "#71C4B1",
};
