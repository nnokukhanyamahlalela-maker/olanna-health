/**
 * LaunchOverlay — cold-launch splash overlay
 *
 * Renders as an absoluteFill sibling on top of NavigationContainer.
 * The navigator is already at the correct screen (Main or Onboarding)
 * underneath; the overlay simply covers it, animates, then unmounts.
 *
 * The lavender circle and square mirror the current app icon. Both shapes
 * spring into place, hold briefly, then the overlay fades away.
 */

import React, { useEffect } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import Animated, {
  SharedValue,
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withTiming,
  withSpring,
  runOnJS,
  Easing,
} from "react-native-reanimated";

// ── Brand colours ──────────────────────────────────────────────────────────────
const NAVY = "#1A1730";
const LAVENDER = "#C3BEEB";

interface MarkShapeProps {
  left: number;
  top: number;
  size: number;
  rounded: boolean;
  opacity: SharedValue<number>;
  scale: SharedValue<number>;
}

function AnimatedMarkShape({
  left,
  top,
  size,
  rounded,
  opacity,
  scale,
}: MarkShapeProps) {
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left,
          top,
          width: size,
          height: size,
          borderRadius: rounded ? size / 2 : 0,
          backgroundColor: LAVENDER,
        },
        style,
      ]}
    />
  );
}

// ── Public component ──────────────────────────────────────────────────────────
interface LaunchOverlayProps {
  onComplete: () => void;
}

export function LaunchOverlay({ onComplete }: LaunchOverlayProps) {
  const { width: W, height: H } = useWindowDimensions();
  const unit = Math.min(W, H);
  const shapeSize = unit * 0.3;
  const groupLeft = (W - shapeSize * 2) / 2;
  const groupTop = (H - shapeSize) / 2;

  const op0 = useSharedValue(0), sc0 = useSharedValue(0.4);
  const op1 = useSharedValue(0), sc1 = useSharedValue(0.4);
  const overlayOp = useSharedValue(1);

  useEffect(() => {
    // Helper: pop-in for each dot
    const pop = (
      opSV:    SharedValue<number>,
      scaleSV: SharedValue<number>,
      delay:   number,
    ) => {
      opSV.value    = withDelay(delay, withTiming(1,  { duration: 260 }));
      scaleSV.value = withDelay(
        delay,
        withSpring(1, { damping: 13, stiffness: 210, mass: 0.65 }),
      );
    };

    pop(op0, sc0, 0);
    pop(op1, sc1, 160);

    overlayOp.value = withDelay(
      1400,
      withTiming(0, { duration: 500, easing: Easing.out(Easing.quad) }, (done) => {
        if (done) runOnJS(onComplete)();
      }),
    );
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const overlayStyle = useAnimatedStyle(() => ({ opacity: overlayOp.value }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.container, overlayStyle]}>
      <AnimatedMarkShape
        left={groupLeft}
        top={groupTop}
        size={shapeSize}
        rounded
        opacity={op0}
        scale={sc0}
      />
      <AnimatedMarkShape
        left={groupLeft + shapeSize}
        top={groupTop}
        size={shapeSize}
        rounded={false}
        opacity={op1}
        scale={sc1}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: NAVY,
    zIndex:          9999,
    elevation:       9999,
  },
});
