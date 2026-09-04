/**
 * LannaMascot — phase-aware flower mascot.
 *
 * Each cycle phase has a visibly different flower silhouette as well as its
 * own color and expression. Late luteal uses a closing flower.
 */

import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";
import { Phase } from "@/constants/phaseConfig";

export type MascotExpression = "sleepy" | "curious" | "bright" | "calm" | "wince";

const INK = "#26215C";

interface PhaseMascotConfig {
  backColor: string;
  frontColor: string;
  backRingRatio: number;
  backPetalRatio: number;
  frontRingRatio: number;
  frontPetalRatio: number;
  petalOpacity: number;
  rotateOffset: number;
  expression: MascotExpression;
  skinColor: string;
  backPetalCount: number;
  frontPetalCount: number;
  petalScaleX: number;
  petalScaleY: number;
}

const PHASE_CONFIG: Record<Phase, PhaseMascotConfig> = {
  menstrual: {
    backColor: "#9490C8",
    frontColor: "#B8B4E8",
    backRingRatio: 0.27,
    backPetalRatio: 0.145,
    frontRingRatio: 0.2,
    frontPetalRatio: 0.105,
    petalOpacity: 1,
    rotateOffset: 0,
    expression: "sleepy",
    skinColor: "#E8E6F8",
    backPetalCount: 4,
    frontPetalCount: 3,
    petalScaleX: 0.72,
    petalScaleY: 1.15,
  },
  follicular: {
    backColor: "#C07848",
    frontColor: "#E8A070",
    backRingRatio: 0.34,
    backPetalRatio: 0.185,
    frontRingRatio: 0.26,
    frontPetalRatio: 0.135,
    petalOpacity: 1,
    rotateOffset: 0,
    expression: "curious",
    skinColor: "#FAE8DC",
    backPetalCount: 5,
    frontPetalCount: 5,
    petalScaleX: 0.86,
    petalScaleY: 1.18,
  },
  ovulation: {
    backColor: "#B04020",
    frontColor: "#D85A30",
    backRingRatio: 0.41,
    backPetalRatio: 0.225,
    frontRingRatio: 0.31,
    frontPetalRatio: 0.165,
    petalOpacity: 1,
    rotateOffset: 0,
    expression: "bright",
    skinColor: "#FAE0D0",
    backPetalCount: 8,
    frontPetalCount: 8,
    petalScaleX: 1,
    petalScaleY: 1,
  },
  luteal: {
    backColor: "#4A9080",
    frontColor: "#7ABFB0",
    backRingRatio: 0.32,
    backPetalRatio: 0.17,
    frontRingRatio: 0.245,
    frontPetalRatio: 0.122,
    petalOpacity: 0.72,
    rotateOffset: 16,
    expression: "calm",
    skinColor: "#D8F0EC",
    backPetalCount: 6,
    frontPetalCount: 4,
    petalScaleX: 0.7,
    petalScaleY: 1.28,
  },
  late: {
    backColor: "#487F74",
    frontColor: "#9ACFC3",
    backRingRatio: 0.27,
    backPetalRatio: 0.16,
    frontRingRatio: 0.19,
    frontPetalRatio: 0.11,
    petalOpacity: 0.68,
    rotateOffset: 34,
    expression: "sleepy",
    skinColor: "#E4F2EE",
    backPetalCount: 5,
    frontPetalCount: 3,
    petalScaleX: 0.62,
    petalScaleY: 1.38,
  },
};

function PetalRing({
  cx,
  cy,
  ringR,
  petalR,
  fill,
  offset,
  opacity,
  count,
  scaleX,
  scaleY,
}: {
  cx: number;
  cy: number;
  ringR: number;
  petalR: number;
  fill: string;
  offset: number;
  opacity: number;
  count: number;
  scaleX: number;
  scaleY: number;
}) {
  return (
    <G>
      {Array.from({ length: count }, (_, index) => {
        const angleDegrees = offset + index * (360 / count);
        const angle = (angleDegrees * Math.PI) / 180;
        return (
          <Ellipse
            key={index}
            cx={cx + ringR * Math.cos(angle)}
            cy={cy + ringR * Math.sin(angle)}
            rx={petalR * scaleX}
            ry={petalR * scaleY}
            fill={fill}
            opacity={opacity}
            transform={`rotate(${angleDegrees + 90} ${cx + ringR * Math.cos(angle)} ${cy + ringR * Math.sin(angle)})`}
          />
        );
      })}
    </G>
  );
}

function Face({
  cx,
  cy,
  size,
  config,
}: {
  cx: number;
  cy: number;
  size: number;
  config: PhaseMascotConfig;
}) {
  const leftX = cx - size * 0.062;
  const rightX = cx + size * 0.062;
  const eyeY = cy - size * 0.015;
  const mouthY = cy + size * 0.075;
  const strokeWidth = size * 0.015;
  const isSleepy = config.expression === "sleepy";
  const isBright = config.expression === "bright";

  return (
    <G>
      <Circle cx={cx} cy={cy} r={size * 0.21} fill={config.skinColor} />
      <Ellipse cx={cx - size * 0.105} cy={cy + size * 0.055} rx={size * 0.036} ry={size * 0.02} fill={INK} opacity={0.07} />
      <Ellipse cx={cx + size * 0.105} cy={cy + size * 0.055} rx={size * 0.036} ry={size * 0.02} fill={INK} opacity={0.07} />
      {isSleepy ? (
        <>
          <Path d={`M ${leftX - size * 0.048} ${eyeY} L ${leftX + size * 0.048} ${eyeY}`} stroke={INK} strokeWidth={strokeWidth * 1.1} strokeLinecap="round" />
          <Path d={`M ${rightX - size * 0.048} ${eyeY} L ${rightX + size * 0.048} ${eyeY}`} stroke={INK} strokeWidth={strokeWidth * 1.1} strokeLinecap="round" />
        </>
      ) : (
        <>
          <Circle cx={leftX} cy={eyeY - (config.expression === "curious" ? size * 0.008 : 0)} r={size * 0.028 * (isBright ? 1.18 : 0.9)} fill={INK} />
          <Circle cx={rightX} cy={eyeY} r={size * 0.028 * (isBright ? 1.18 : 0.9)} fill={INK} />
          {isBright ? (
            <>
              <Circle cx={leftX + size * 0.012} cy={eyeY - size * 0.012} r={size * 0.01} fill={config.skinColor} />
              <Circle cx={rightX + size * 0.012} cy={eyeY - size * 0.012} r={size * 0.01} fill={config.skinColor} />
            </>
          ) : null}
        </>
      )}
      <Path
        d={
          isSleepy
            ? `M ${cx - size * 0.042} ${mouthY} L ${cx + size * 0.042} ${mouthY}`
            : `M ${cx - size * (isBright ? 0.056 : 0.04)} ${mouthY} Q ${cx} ${mouthY + size * (isBright ? 0.044 : 0.02)} ${cx + size * (isBright ? 0.056 : 0.04)} ${mouthY}`
        }
        stroke={INK}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        fill="none"
      />
    </G>
  );
}

function MascotSvg({ config, size }: { config: PhaseMascotConfig; size: number }) {
  const center = size / 2;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <PetalRing cx={center} cy={center} ringR={config.backRingRatio * size} petalR={config.backPetalRatio * size} fill={config.backColor} offset={-90 + config.rotateOffset} opacity={config.petalOpacity} count={config.backPetalCount} scaleX={config.petalScaleX} scaleY={config.petalScaleY} />
      <PetalRing cx={center} cy={center} ringR={config.frontRingRatio * size} petalR={config.frontPetalRatio * size} fill={config.frontColor} offset={-54 + config.rotateOffset} opacity={config.petalOpacity} count={config.frontPetalCount} scaleX={config.petalScaleX} scaleY={config.petalScaleY} />
      <Face cx={center} cy={center} size={size} config={config} />
    </Svg>
  );
}

interface LannaMascotProps {
  phase: Phase;
  size?: number;
  expression?: MascotExpression;
}

export function LannaMascot({ phase, size = 100 }: LannaMascotProps) {
  const reducedMotion = useReducedMotion();
  const config = PHASE_CONFIG[phase] ?? PHASE_CONFIG.menstrual;
  const previousConfig = useRef(config);
  const previousPhase = useRef(phase);
  const progress = useSharedValue(1);

  useEffect(() => {
    if (phase === previousPhase.current) return;
    previousConfig.current = PHASE_CONFIG[previousPhase.current] ?? PHASE_CONFIG.menstrual;
    previousPhase.current = phase;
    progress.value = reducedMotion ? 1 : 0;
    if (!reducedMotion) progress.value = withTiming(1, { duration: 1100 });
  }, [phase, progress, reducedMotion]);

  const previousStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const currentStyle = useAnimatedStyle(() => ({ opacity: progress.value }));

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[{ position: "absolute" }, previousStyle]} pointerEvents="none">
        <MascotSvg config={previousConfig.current} size={size} />
      </Animated.View>
      <Animated.View style={[{ position: "absolute" }, currentStyle]}>
        <MascotSvg config={config} size={size} />
      </Animated.View>
    </View>
  );
}

export default LannaMascot;