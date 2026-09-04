import React from "react";
import { View, StyleSheet, ViewStyle } from "react-native";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, PhaseColors } from "@/constants/theme";
import { CyclePhase, PHASE_COLORS } from "@/components/Lotus";

interface HeroCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  phase?: CyclePhase;
  showGradient?: boolean;
}

const PINK_PRIMARY = "#C9654B";
const PINK_SOFT = "#FFF0E4";

export function HeroCard({ children, style, phase, showGradient = true }: HeroCardProps) {
  const { theme } = useTheme();

  return (
    <View 
      style={[
        styles.card, 
        styles.cardWrapper,
        { backgroundColor: phase ? PHASE_COLORS[phase] : (showGradient ? PINK_SOFT : theme.backgroundDefault) },
        style
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  cardWrapper: {
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "#D7CBE3",
    overflow: "hidden",
  },
  card: {
    borderRadius: 28,
    padding: Spacing.xl,
  },
});
