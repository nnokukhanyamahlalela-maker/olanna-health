import React from "react";
import { StyleSheet, Pressable, ViewStyle, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  WithSpringConfig,
} from "react-native-reanimated";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing } from "@/constants/theme";
import { NavySurfaceProvider } from "@/contexts/SurfaceToneContext";

interface CardProps {
  title?: string;
  description?: string;
  children?: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
}

const springConfig: WithSpringConfig = {
  damping: 15,
  mass: 0.3,
  stiffness: 150,
  overshootClamping: true,
  energyThreshold: 0.001,
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Card({
  title,
  description,
  children,
  onPress,
  style,
}: CardProps) {
  const { isDark } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.98, springConfig);
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, springConfig);
  };

  // QA: Dark mode readability - adjust glass fill and border
  const cardBackground = isDark ? "#172A46" : "#FFF4E6";
  const cardBorder = isDark ? "#314362" : "#D7CBE3";

  return (
    <NavySurfaceProvider onNavy={false}>
      <AnimatedPressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.card,
          { backgroundColor: cardBackground, borderColor: cardBorder, borderWidth: 1 },
          animatedStyle,
          style
        ]}
      >
        <View style={styles.blurContainer}>
          <View style={styles.cardContent}>
            {title ? (
              <ThemedText type="h4" style={styles.cardTitle}>
                {title}
              </ThemedText>
            ) : null}
            {description ? (
              <ThemedText type="small" style={styles.cardDescription}>
                {description}
              </ThemedText>
            ) : null}
            {children}
          </View>
        </View>
      </AnimatedPressable>
    </NavySurfaceProvider>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#FFF4E6",
  },
  blurContainer: {
    flex: 1,
  },
  cardContent: {
    padding: Spacing.md,
  },
  cardTitle: {
    marginBottom: Spacing.sm,
  },
  cardDescription: {
    opacity: 0.7,
  },
});
