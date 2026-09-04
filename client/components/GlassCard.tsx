import React from "react";
import { View, StyleSheet, ViewStyle } from "react-native";
import { CardSpacing } from "@/constants/spacing";
import { useTheme, ThemeProvider } from "@/components/ThemeProvider";

export { ThemeProvider };

export function useReduceTransparency() {
  const { reduceTransparency } = useTheme();
  return { reduceTransparency };
}

export const ReduceTransparencyProvider = ThemeProvider;

type Props = {
  children: React.ReactNode;
  style?: ViewStyle;
  intensity?: number;
  gradient?: boolean;
};

export function GlassCard({
  children,
  style,
  intensity = 60,
  gradient = false,
}: Props) {
  const { theme, isDark } = useTheme();

  return (
    <View style={[
      styles.blurOuter,
      {
        borderColor: theme.glass.border,
        backgroundColor: theme.surface,
      },
      style,
    ]}>
      <View style={styles.inner}>{children}</View>
    </View>
  );
}

export function useGlassTextColors() {
  const { isDark } = useTheme();
  return {
    primary: isDark ? "#FFF4E6" : "#172A46",
    secondary: isDark ? "#D9D0E3" : "#52617A",
  };
}

const styles = StyleSheet.create({
  blurOuter: {
    borderRadius: CardSpacing.radius,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: "transparent",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  blur: {
    borderRadius: CardSpacing.radius,
  },
  blurInner: {},
  inner: {
    padding: CardSpacing.padding,
  },
});
