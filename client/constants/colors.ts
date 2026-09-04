import type { Phase } from "@/constants/phaseConfig";

// ─── Olanna visual tokens ─────────────────────────────────────────────────────
// Navy canvas · cream surfaces · lavender secondary surfaces · teal semantics.
// Terracotta is reserved for the one dominant action on a screen.

export const brand = {
  primary:      "#C9654B",
  primaryDeep:  "#A94E39",
  primarySoft:  "#FFF3E8",
  teal:         "#5BB7A6",
  tealSoft:     "#DDF3EE",
  gradientStart: "#C9654B",
  gradientMid:   "#C9654B",
  gradientEnd:   "#C9654B",
} as const;

// ─── Neutrals ─────────────────────────────────────────────────────────────────

export const neutral = {
  bgPrimary:     "#172A46",
  bgSecondary:   "#FFF4E6",
  bgSubtle:      "#E8E0F4",
  border:        "#D7CBE3",
  textPrimary:   "#FFF4E6",
  textSecondary: "#D9D0E3",
  textTertiary:  "#AAA5B9",
  textInverse:   "#172A46",
} as const;

// ─── Phase colour tokens ──────────────────────────────────────────────────────
// Each phase has petals (front/back), a background tint, a skin colour for the
// mascot face, and ink (always deep plum so Lanna is recognisable across phases).

export const phase = {
  menstrual: {
    // Bud — small, muted lavender petals, resting face
    front: "#B8B0D9",
    back:  "#8279AC",
    bg:    "#E8E0F4",
    skin:  "#F0EAF5",
    ink:   "#172A46",
    // legacy compat aliases
    solid:         "#B8B4E8",
    softBg:        "#EEEDFE",
    gradientStart: "#B8B4E8",
    gradientMid:   "#B8B4E8",
    gradientEnd:   "#EEEDFE",
  },
  follicular: {
    // Opening — medium petals in soft coral, alert face
    front: "#E7A477",
    back:  "#BB704D",
    bg:    "#FFF4E6",
    skin:  "#FCE5D7",
    ink:   "#172A46",
    solid:         "#E8A070",
    softBg:        "#FAF8F3",
    gradientStart: "#E8A070",
    gradientMid:   "#E8A070",
    gradientEnd:   "#FAF8F3",
  },
  ovulatory: {
    // Full bloom — largest petals, saturated coral, bright face
    front: "#C9654B",
    back:  "#A94E39",
    bg:    "#FFF0E4",
    skin:  "#FCE0D1",
    ink:   "#172A46",
    solid:         "#D85A30",
    softBg:        "#FAECE7",
    gradientStart: "#D85A30",
    gradientMid:   "#D85A30",
    gradientEnd:   "#FAECE7",
  },
  luteal: {
    // Settling — soft teal petals, slight droop, calm face
    front: "#71C4B1",
    back:  "#3E8F82",
    bg:    "#DDF3EE",
    skin:  "#D8F0EC",
    ink:   "#172A46",
    solid:         "#7ABFB0",
    softBg:        "#E8F5F2",
    gradientStart: "#7ABFB0",
    gradientMid:   "#7ABFB0",
    gradientEnd:   "#E8F5F2",
  },
} as const;

// ─── Semantic ─────────────────────────────────────────────────────────────────

export const semantic = {
  success: { base: "#0F6E56", soft: "#D6EFE8", border: "#9ACFC4" },
  warning: { base: "#C07848", soft: "#FAE8DC", border: "#E8A070" },
  danger:  { base: "#B04020", soft: "#FAECE7", border: "#D85A30" },
  info:    { base: "#4A4580", soft: "#E8E7F8", border: "#B8B4E8" },
} as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

export type PhaseColorKey = "menstrual" | "follicular" | "ovulatory" | "luteal";

const phaseKeyMap: Record<Phase, PhaseColorKey> = {
  menstrual:  "menstrual",
  follicular: "follicular",
  ovulation:  "ovulatory",
  luteal:     "luteal",
  late:       "luteal",
};

export function getPhaseColors(p: Phase) {
  return phase[phaseKeyMap[p]];
}

export function getPhaseGradient(p: Phase): [string, string, string] {
  const c = phase[phaseKeyMap[p]];
  return [c.gradientStart, c.gradientMid, c.gradientEnd];
}

export function getBrandGradient(): [string, string, string] {
  return [brand.gradientStart, brand.gradientMid, brand.gradientEnd];
}

export const colors = { brand, neutral, phase, semantic } as const;
