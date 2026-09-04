import React from "react";
import { View, StyleSheet, ViewStyle } from "react-native";
import { BRAND_COLORS } from "@/constants/onboardingTokens";
import { BorderRadius, Spacing } from "@/constants/theme";

interface GlassCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  intensity?: number;
}

export function OnboardingGlassCard({ children, style, intensity = 20 }: GlassCardProps) {
  return (
    <View style={[styles.fallbackCard, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  blurCard: {
    borderRadius: BorderRadius.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: BRAND_COLORS.glassBorder,
  },
  innerContent: {
    padding: Spacing.xl,
    backgroundColor: BRAND_COLORS.white,
  },
  fallbackCard: {
    backgroundColor: BRAND_COLORS.white,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: BRAND_COLORS.glassBorder,
  },
});
