import React from "react";
import { Feather } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { Fonts } from "@/constants/theme";
import { phase as phaseTokens } from "@/constants/colors";
import { SpringPressable, useHealthTheme } from "./HealthUI";
import type { Phase } from "@/constants/phaseConfig";

const storyPhase: Record<string, Phase> = {
  Sleep: "menstrual",
  Mood: "follicular",
  Patterns: "ovulation",
  "Check-up": "luteal",
};

const toToken = (phase: Phase) =>
  phase === "ovulation" ? "ovulatory" : phase === "late" ? "luteal" : phase;

export function StoryCircle({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const theme = useHealthTheme();
  const token = phaseTokens[toToken(storyPhase[label] ?? "menstrual")];
  const icon =
    label === "Sleep"
      ? "moon"
      : label === "Mood"
        ? "heart"
        : label === "Patterns"
          ? "activity"
          : "clipboard";
  return (
    <SpringPressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${label} story`}
      onPress={onPress}
      style={styles.press}
    >
      <View
        style={[
          styles.storyRing,
          { borderColor: token.front, backgroundColor: theme.cardBackground },
        ]}
      >
        <Feather name={icon} size={22} color={token.front} />
      </View>
      <Text style={[styles.storyLabel, { color: theme.text }]}>{label}</Text>
    </SpringPressable>
  );
}

const styles = StyleSheet.create({
  press: { width: 72, minHeight: 78, alignItems: "center", gap: 7 },
  storyRing: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  storyLabel: { fontFamily: Fonts.bodySemibold, fontSize: 12 },
});
