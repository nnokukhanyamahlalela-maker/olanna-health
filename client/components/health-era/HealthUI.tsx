import React, { useEffect, useRef } from "react";
import {
  AccessibilityInfo,
  Animated,
  Platform,
  Pressable,
  PressableProps,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import * as Haptics from "expo-haptics";
import { useTheme } from "@/hooks/useTheme";
import { brand, neutral, phase as phaseTokens, semantic } from "@/constants/colors";

export function useHealthTheme() {
  const { theme, isDark } = useTheme();
  return {
    ...theme,
    backgroundDefault: isDark
      ? theme.backgroundDefault
      : phaseTokens.menstrual.softBg,
    cardBackground: isDark ? theme.backgroundSecondary : theme.cardBackground,
    cardAccentSoft: isDark ? theme.backgroundSecondary : theme.primaryLight,
    primary: isDark ? phaseTokens.follicular.front : brand.primaryDeep,
    error: isDark ? phaseTokens.follicular.front : semantic.danger.base,
    buttonText: isDark ? neutral.textInverse : theme.buttonText,
    doodle: isDark ? phaseTokens.follicular.front : brand.primary,
  };
}

interface SpringPressableProps extends PressableProps {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  haptics?: boolean;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function SpringPressable({
  children,
  style,
  haptics = true,
  onPress,
  onPressIn,
  onPressOut,
  ...props
}: SpringPressableProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const reducedMotion = useRef(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) reducedMotion.current = value;
    });
    const listener = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (value) => {
        reducedMotion.current = value;
        if (value) {
          scale.stopAnimation();
          scale.setValue(1);
        }
      },
    );
    return () => {
      active = false;
      listener.remove();
    };
  }, []);

  const pressIn = (
    event: Parameters<NonNullable<PressableProps["onPressIn"]>>[0],
  ) => {
    if (!reducedMotion.current) {
      Animated.spring(scale, {
        toValue: 0.97,
        useNativeDriver: true,
        speed: 30,
        bounciness: 3,
      }).start();
    }
    onPressIn?.(event);
  };

  const pressOut = (
    event: Parameters<NonNullable<PressableProps["onPressOut"]>>[0],
  ) => {
    if (!reducedMotion.current) {
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 18,
        bounciness: 8,
      }).start();
    }
    onPressOut?.(event);
  };

  const press: PressableProps["onPress"] = (event) => {
    if (haptics && (Platform.OS === "ios" || Platform.OS === "android")) {
      void Haptics.selectionAsync().catch(() => undefined);
    }
    onPress?.(event);
  };

  return (
    <AnimatedPressable
      {...props}
      style={[style, { transform: [{ scale }] }]}
      onPress={press}
      onPressIn={pressIn}
      onPressOut={pressOut}
    >
      {children}
    </AnimatedPressable>
  );
}

export function HealthSkeleton() {
  const theme = useHealthTheme();
  return (
    <View
      accessibilityLabel="Loading your health data"
      style={styles.skeletonWrap}
    >
      {[112, 175, 210, 142].map((height, index) => (
        <View
          key={index}
          style={[
            styles.skeleton,
            { height, backgroundColor: theme.backgroundSecondary },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  skeletonWrap: { paddingHorizontal: 20, paddingTop: 40, gap: 16 },
  skeleton: { borderRadius: 26 },
});
