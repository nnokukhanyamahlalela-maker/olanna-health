import React from "react";
import { View, StyleSheet } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { CyclePhase, PHASE_COLORS } from "@/components/Lotus";
import { Spacing } from "@/constants/theme";

interface PhaseBadgeProps {
  phase: CyclePhase;
  size?: "small" | "medium" | "large";
}

const POETIC_NAMES: Record<CyclePhase, string> = {
  menstrual: "Rest and Release",
  follicular: "Rising Energy",
  ovulation: "Full Radiance",
  luteal: "Inner Reflection",
  late: "Awaiting Your Cycle",
};

export function PhaseBadge({ phase, size = "medium" }: PhaseBadgeProps) {
  const phaseColor = PHASE_COLORS[phase];
  const poeticName = POETIC_NAMES[phase];

  const sizeStyles = {
    small: { paddingVertical: 4, paddingHorizontal: 12, fontSize: 10 },
    medium: { paddingVertical: 6, paddingHorizontal: 16, fontSize: 12 },
    large: { paddingVertical: 8, paddingHorizontal: 20, fontSize: 14 },
  };

  const currentSize = sizeStyles[size];

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.badge,
          {
            paddingVertical: currentSize.paddingVertical,
            paddingHorizontal: currentSize.paddingHorizontal,
            backgroundColor: phaseColor,
          },
        ]}
      >
        <ThemedText
          style={[
            styles.text,
            { fontSize: currentSize.fontSize },
          ]}
        >
          {poeticName}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: "flex-start",
  },
  badge: {
    borderRadius: 20,
  },
  text: {
    fontFamily: "PlusJakartaSans_600SemiBold",
    color: "#172A46",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
});
