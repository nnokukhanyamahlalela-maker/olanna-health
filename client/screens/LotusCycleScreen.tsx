import React, { useState, useCallback, useRef, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
  Pressable,
} from "react-native";
import Animated, {
  useSharedValue,
  withRepeat,
  withTiming,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
} from "react-native-reanimated";
import Svg, { Circle, G, Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";

import {
  Phase,
  getPhaseForDay,
  getPhaseBoundaries,
  phaseConfig,
} from "@/constants/phaseConfig";
import { storage, UserProfile, DailyLog } from "@/lib/storage";
import {
  getTodayQuickLog,
  localDateString,
} from "@/lib/quickLogHelpers";
import { useLotusCycle } from "@/hooks/useLotusCycle";
import { LannaMascot } from "@/components/LannaMascot";
import { LannaThresholdCard } from "@/components/LannaThresholdCard";
import { useLannaCheckIn } from "@/hooks/useLannaCheckIn";
import {
  shouldShowThresholdCard,
  dismissThresholdCard,
} from "@/lib/lannaNudgeStorage";
import { detectConsecutiveHighPain } from "@/lib/painStreakDetector";
import { HealthSummarySheet } from "@/components/HealthSummarySheet";
import { QuickLogSheet, QuickLogDomain, QuickLogPrefill } from "@/components/QuickLogSheet";
import { LannaReactionCard } from "@/components/LannaReactionCard";
import { buildLannaReaction } from "@/lib/lannaQuickReaction";
import {
  maybeSchedulePhaseReminder,
  maybeScheduleLapsedUserNudge,
  maybeScheduleHealthSummaryReminder,
  maybeFireMilestoneNudge,
  milestoneKeyFromLabel,
  maybeScheduleFertileWindowAlert,
} from "@/lib/notificationScheduler";
import { registerPushToken } from "@/lib/notificationService";
import { countLoggedCycles } from "@/services/cycleCalculator";
import { PredictionInfo } from "@/components/PredictionInfo";
import { fertileWindowDisplay, nextEstimatedEventLine } from "@/utils/predictionCopy";
import { countLoggedDays } from "@/utils/loggedDays";
import { calcMilestone } from "@/utils/cycleMilestone";
import { LoggedDaysInfo } from "@/components/LoggedDaysInfo";
import { toInternalPhase } from "@/types/cycle";
import { CyclePhaseSheet } from "@/components/CyclePhaseSheet";
import { useInsightsDisclosure } from "@/hooks/useInsightsDisclosure";
import { DashboardHealthSummary } from "@/components/DashboardHealthSummary";
import { buildDashboardHealthSummary } from "@/lib/dashboardHealthSummary";
import { getDailyCheckIns, getSymptomLogs } from "@/lib/symptomStorage";
import type { DailyCheckIn, SymptomLog } from "@/lib/symptomSchema";
import type { Screening } from "@/lib/storage";

const DEFAULT_CYCLE_LENGTH = 28;
const DEFAULT_CURRENT_DAY = 1;

// ─── Bento layout metrics ─────────────────────────────────────────────────────
const TILE_GAP = 8;

// ─── Phase dot colors ─────────────────────────────────────────────────────────
const PHASE_DOT_COLORS: Record<Phase, string> = {
  menstrual:  "#D85A30",
  follicular: "#E8A070",
  ovulation:  "#0F6E56",
  luteal:     "#7ABFB0",
  late:       "#7ABFB0",
};

// ─── Lanna companion messages (phase-keyed) ───────────────────────────────────
const LANNA_COMPANION_MESSAGES: Record<Phase, string> = {
  menstrual:  "Low energy is valid right now. Your body is doing a lot, so be gentle with yourself today.",
  follicular: "Your energy is quietly rebuilding. A good window to start something new or revisit an idea.",
  ovulation:  "Peak energy and peak vibes. You might feel extra sharp or social today, so lean into it.",
  luteal:     "Things can feel heavier as your cycle winds down. That's hormones, not you.",
  late:       "You're in the in-between space right now. Rest where you can because your next cycle is close.",
};

// ─── Mood display helpers ─────────────────────────────────────────────────────
// ─── Cycle Wheel ──────────────────────────────────────────────────────────────
function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

/** Clockwise SVG arc path from startDeg to endDeg (0 = 12 o'clock). */
function describeArc(
  cx: number, cy: number, r: number,
  startDeg: number, endDeg: number,
): string {
  const s    = polarToCartesian(cx, cy, r, startDeg);
  const e    = polarToCartesian(cx, cy, r, endDeg);
  const span = ((endDeg - startDeg) + 360) % 360;
  const large = span > 180 ? 1 : 0;
  return (
    `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} ` +
    `A ${r} ${r} 0 ${large} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`
  );
}

function CycleWheel({
  cycleLength,
  periodLength,
  currentDay,
  size: sizeProp,
  onLearn,
}: {
  cycleLength: number;
  periodLength: number;
  currentDay: number;
  size?: number;
  onLearn?: () => void;
}) {
  const { width: viewportWidth } = useWindowDimensions();
  const wheelSize  = sizeProp ?? Math.min(viewportWidth - 48, 300);
  const cx         = wheelSize / 2;
  const cy         = wheelSize / 2;
  const dotRingR   = wheelSize * 0.42;
  const dotR       = wheelSize * 0.033;
  const todayDotR  = wheelSize * 0.048;
  const mascotSize = wheelSize * 0.50;
  const arcSW      = wheelSize * 0.011; // phase arc stroke width
  const dayArc     = 360 / cycleLength; // degrees per day

  const currentPhase = getPhaseForDay(currentDay, cycleLength, periodLength);
  const { menstrualEnd, follicularEnd, ovulationEnd } =
    getPhaseBoundaries(cycleLength, periodLength);

  // ── Selected-day state ────────────────────────────────────────────────────
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const dismissRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (dismissRef.current) clearTimeout(dismissRef.current); }, []);

  // ── Ambient drift ─────────────────────────────────────────────────────────
  // One full revolution every ~200 s. Phase arcs and dots are in the same
  // rotating layer so they stay aligned. Mascot stays outside — always upright.
  const reducedMotion = useReducedMotion();
  const driftDeg      = useSharedValue(0);

  useEffect(() => {
    if (!reducedMotion) {
      driftDeg.value = withRepeat(
        withTiming(360, { duration: 200_000, easing: Easing.linear }),
        -1, false,
      );
    } else {
      driftDeg.value = 0;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion]);

  const driftStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${driftDeg.value}deg` }],
  }));

  // ── Touch handler — compensates for current drift ─────────────────────────
  const handleResponderGrant = useCallback((evt: any) => {
    if (onLearn) {
      onLearn();
      return;
    }

    const { locationX, locationY } = evt.nativeEvent;
    const dx   = locationX - cx;
    const dy   = locationY - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // Tapping the centre dismisses any active selection
    if (dist < dotRingR * 0.55) {
      setSelectedDay(null);
      if (dismissRef.current) clearTimeout(dismissRef.current);
      return;
    }

    // Only register taps near the dot ring (±13% of wheel size)
    if (Math.abs(dist - dotRingR) > wheelSize * 0.13) return;

    // Angle from 12 o'clock, clockwise
    const touchAngle    = ((Math.atan2(dy, dx) * 180 / Math.PI) + 90 + 360) % 360;
    // Subtract current drift offset so we hit the correct logical dot
    const adjustedAngle = (touchAngle - driftDeg.value + 720) % 360;
    const rawDay        = Math.round((adjustedAngle / 360) * cycleLength);
    const day           = rawDay === 0 ? cycleLength : rawDay;

    setSelectedDay((prev) => (prev === day ? null : day));
    if (dismissRef.current) clearTimeout(dismissRef.current);
    dismissRef.current = setTimeout(() => setSelectedDay(null), 3500);
  }, [cx, cy, dotRingR, wheelSize, cycleLength, driftDeg, onLearn]);

  // ── SVG content (inside rotating layer) ───────────────────────────────────
  function dayToAngle(d: number) { return ((d - 1) / cycleLength) * 360; }

  // Phase arc segments — thin coloured strokes that match their dot runs
  const phaseArcDefs = [
    { phase: "menstrual"  as Phase, s: 1,                   e: menstrualEnd   },
    { phase: "follicular" as Phase, s: menstrualEnd  + 1,   e: follicularEnd  },
    { phase: "ovulation"  as Phase, s: follicularEnd + 1,   e: ovulationEnd   },
    { phase: "luteal"     as Phase, s: ovulationEnd  + 1,   e: cycleLength    },
  ];

  const arcElements = phaseArcDefs.map(({ phase, s, e }) => (
    <Path
      key={phase}
      d={describeArc(cx, cy, dotRingR, dayToAngle(s) - dayArc * 0.3, dayToAngle(e) + dayArc * 0.5)}
      fill="none"
      stroke={PHASE_DOT_COLORS[phase]}
      strokeWidth={arcSW}
      strokeLinecap="round"
      opacity={0.25}
    />
  ));

  // Day dots
  const dotElements: React.ReactNode[] = [];
  for (let d = 1; d <= cycleLength; d++) {
    const pos      = polarToCartesian(cx, cy, dotRingR, dayToAngle(d));
    const dayPhase = getPhaseForDay(d, cycleLength, periodLength);
    const color    = PHASE_DOT_COLORS[dayPhase];
    const isToday  = d === currentDay;
    const isSel    = d === selectedDay;

    if (isToday) {
      // 3-layer: wide glow → solid → white pip
      dotElements.push(
        <G key={d}>
          <Circle cx={pos.x} cy={pos.y} r={todayDotR * 1.75} fill={color} opacity={0.14} />
          <Circle cx={pos.x} cy={pos.y} r={todayDotR}        fill={color} />
          <Circle cx={pos.x} cy={pos.y} r={todayDotR * 0.38} fill="#FFFFFF" opacity={0.92} />
        </G>
      );
    } else if (isSel) {
      // Selected: smaller glow, solid, white pip
      dotElements.push(
        <G key={d}>
          <Circle cx={pos.x} cy={pos.y} r={todayDotR * 1.45} fill={color} opacity={0.18} />
          <Circle cx={pos.x} cy={pos.y} r={dotR * 1.28}      fill={color} />
          <Circle cx={pos.x} cy={pos.y} r={dotR * 0.44}      fill="#FFFFFF" opacity={0.88} />
        </G>
      );
    } else {
      dotElements.push(
        <Circle key={d} cx={pos.x} cy={pos.y} r={dotR} fill={color} opacity={0.80} />
      );
    }
  }

  // ── Selected-day derived values ────────────────────────────────────────────
  const selPhase  = selectedDay != null ? getPhaseForDay(selectedDay, cycleLength, periodLength) : null;
  const selColor  = selPhase ? PHASE_DOT_COLORS[selPhase] : "#26215C";
  const selLabel  = selPhase ? phaseConfig[selPhase].label : "";

  return (
    <Pressable
      style={{ width: wheelSize, height: wheelSize, alignItems: "center", justifyContent: "center" }}
      onPress={handleResponderGrant}
      testID={onLearn ? "dashboard-cycle-learn" : undefined}
      accessibilityRole={onLearn ? "button" : undefined}
      accessibilityLabel={onLearn ? "Learn about your current cycle day and phase" : undefined}
    >
      {/* Static orbit rings — never rotate, give depth to the field */}
      <Svg
        width={wheelSize} height={wheelSize}
        style={{ position: "absolute" }}
        pointerEvents="none"
      >
        <Circle cx={cx} cy={cy} r={dotRingR}        fill="none" stroke="#26215C" strokeWidth={1.2} opacity={0.09} />
        <Circle cx={cx} cy={cy} r={dotRingR * 0.60} fill="none" stroke="#26215C" strokeWidth={0.8} opacity={0.05} />
      </Svg>

      {/* Rotating layer: phase arcs + dots (always aligned with each other) */}
      <Animated.View
        style={[{ position: "absolute", width: wheelSize, height: wheelSize }, driftStyle]}
        pointerEvents="none"
      >
        <Svg width={wheelSize} height={wheelSize}>
          {arcElements}
          {dotElements}
        </Svg>
      </Animated.View>

      {/* Centre: mascot normally; selected-day callout on tap */}
      <View style={{ width: mascotSize, height: mascotSize, alignItems: "center", justifyContent: "center" }}>
        {selectedDay != null ? (
          <View style={{ alignItems: "center", gap: 2 }}>
            <Text style={{
              fontSize: 28, fontWeight: "800", color: selColor,
              letterSpacing: -0.5, lineHeight: 32,
            }}>
              Day {selectedDay}
            </Text>
            <Text style={{
              fontSize: 10, fontWeight: "700", color: "#26215C",
              opacity: 0.5, letterSpacing: 1.4, textTransform: "uppercase",
            }}>
              {selLabel}
            </Text>
          </View>
        ) : (
          <LannaMascot phase={currentPhase} size={mascotSize} />
        )}
      </View>
    </Pressable>
  );
}

// ─── Bento tile icons ─────────────────────────────────────────────────────────
// Stroke-based line art — always 28×28, inherits a `color` prop so they work
// on both cream tiles (#26215C) and the coral accent tile (#FAECE7).

function MoodTileIcon({ color = "#26215C" }: { color?: string }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 28 28">
      <Circle cx={14} cy={14} r={9}    fill="none" stroke={color} strokeWidth={1.9} />
      <Circle cx={11} cy={12.5} r={1.3} fill={color} />
      <Circle cx={17} cy={12.5} r={1.3} fill={color} />
      <Path
        d="M 10.5 16.5 Q 14 20 17.5 16.5"
        fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round"
      />
    </Svg>
  );
}

function FertilityTileIcon({ color = "#26215C" }: { color?: string }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 28 28">
      {/* Stem */}
      <Path d="M 14 23 L 14 13" fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      {/* Left leaf */}
      <Path
        d="M 14 16 C 9 15 7 10 9 7 C 12 7 14 11 14 16"
        fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round"
      />
      {/* Right leaf */}
      <Path
        d="M 14 13 C 14 9 17 7 20 8 C 20 12 17 15 14 16"
        fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round"
      />
    </Svg>
  );
}

function LogTileIcon({ color = "#26215C" }: { color?: string }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 28 28">
      {/* Pencil body */}
      <Path
        d="M 8 20 L 18 8 L 21 11 L 11 23 Z"
        fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round"
      />
      {/* Eraser band */}
      <Path d="M 17 9 L 20 12" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      {/* Tip */}
      <Path d="M 9 21 L 11 23 L 7 24 Z" fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
    </Svg>
  );
}

function LearnTileIcon({ color = "#26215C" }: { color?: string }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 28 28">
      {/* Left page */}
      <Path
        d="M 14 8 Q 8 8 7 10 L 7 21 Q 8 20 14 21"
        fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round"
      />
      {/* Right page */}
      <Path
        d="M 14 8 Q 20 8 21 10 L 21 21 Q 20 20 14 21"
        fill="none" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round"
      />
      {/* Spine */}
      <Path d="M 14 8 L 14 21" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      {/* Page lines — left */}
      <Path d="M 9 13 L 13 13" stroke={color} strokeWidth={1.3} strokeLinecap="round" opacity={0.65} />
      <Path d="M 9 16 L 13 16" stroke={color} strokeWidth={1.3} strokeLinecap="round" opacity={0.65} />
      {/* Page lines — right */}
      <Path d="M 15 13 L 19 13" stroke={color} strokeWidth={1.3} strokeLinecap="round" opacity={0.65} />
      <Path d="M 15 16 L 19 16" stroke={color} strokeWidth={1.3} strokeLinecap="round" opacity={0.65} />
    </Svg>
  );
}

// ─── Phase legend ─────────────────────────────────────────────────────────────
const PHASE_LEGEND = [
  { label: "Menstrual",  color: "#D85A30" },
  { label: "Follicular", color: "#E8A070" },
  { label: "Ovulatory",  color: "#0F6E56" },
  { label: "Luteal",     color: "#7ABFB0" },
] as const;

function PhaseLegend() {
  return (
    <View style={styles.legendRow}>
      {PHASE_LEGEND.map((p) => (
        <View key={p.label} style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: p.color }]} />
          <Text style={styles.legendLabel}>{p.label}</Text>
        </View>
      ))}
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export function LotusCycleScreen() {
  const { width: viewportWidth } = useWindowDimensions();
  const contentWidth = Math.max(280, viewportWidth - 40);
  const wheelTileWidth = Math.floor(contentWidth * 0.55);
  const halfTileWidth = Math.floor((contentWidth - TILE_GAP) / 2);
  const insets      = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const navigation  = useNavigation();

  const [profile,            setProfile]            = useState<UserProfile | null>(null);
  const [dailyLogs,          setDailyLogs]          = useState<DailyLog[]>([]);
  const [summarySources,     setSummarySources]     = useState<{
    symptomLogs: SymptomLog[];
    checkIns: DailyCheckIn[];
    screenings: Screening[];
  } | null>(null);
  const [summaryLoading,     setSummaryLoading]     = useState(true);
  const [summaryError,       setSummaryError]       = useState<string | null>(null);
  const [summaryVisible,     setSummaryVisible]     = useState(false);
  const [cyclePhaseVisible,  setCyclePhaseVisible]  = useState(false);
  const [quickLogVisible,    setQuickLogVisible]    = useState(false);
  const [quickLogDomain,     setQuickLogDomain]     = useState<QuickLogDomain>("flow");
  const [reactionVisible,    setReactionVisible]    = useState(false);
  const [reactionMessage,    setReactionMessage]    = useState("");
  const [thresholdCardVisible, setThresholdCardVisible] = useState(false);
  const [thresholdEventDate, setThresholdEventDate] = useState<string | null>(null);

  const { data, loading } = useLotusCycle(profile?.id || "");
  const { activeNudge }   = useLannaCheckIn();
  const { expanded: insightsExpanded, toggle: toggleInsights, error: insightsDisclosureError } =
    useInsightsDisclosure();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const [userProfile, logs, symptomLogs, checkIns, screenings] = await Promise.all([
            storage.getUserProfile(),
            storage.getDailyLogs(),
            getSymptomLogs(),
            getDailyCheckIns(),
            storage.getScreenings(),
          ]);
          if (!active) return;
          setProfile(userProfile);
          setDailyLogs(logs);
          setSummarySources({ symptomLogs, checkIns, screenings });
          setSummaryError(null);
        } catch (e) {
          console.error("[LotusCycleScreen] load error:", e);
          if (active) setSummaryError("Your summary couldn't be refreshed. Reopen this tab to try again.");
        } finally {
          if (active) setSummaryLoading(false);
        }
      })();
      return () => { active = false; };
    }, [])
  );

  const hasCycleDate  = !!(profile?.lastPeriodStart);
  const cycleLength   = profile?.cycleLength  || DEFAULT_CYCLE_LENGTH;
  const periodLength  = profile?.periodLength || 5;
  const isLate        = data?.isLate          || false;
  const currentDay    = isLate
    ? (data?.rawCycleDay || data?.currentCycleDay || DEFAULT_CURRENT_DAY)
    : (data?.currentCycleDay || DEFAULT_CURRENT_DAY);
  const clampedDay    = Math.min(currentDay, cycleLength);

  const currentPhase: Phase = hasCycleDate && data
    ? toInternalPhase(data.currentPhase)
    : getPhaseForDay(clampedDay, cycleLength, periodLength);
  const config              = phaseConfig[currentPhase];

  const userName = profile?.name || "";
  const greeting = userName ? `Hey ${userName}` : "Hey";

  const todayRawLog = useMemo(() => {
    const today = localDateString();
    return dailyLogs.find((l) => l.date.slice(0, 10) === today) ?? null;
  }, [dailyLogs]);

  const quickLogPrefill: QuickLogPrefill | undefined = todayRawLog
    ? {
        flow:     todayRawLog.flow,
        mood:     todayRawLog.mood     ?? undefined,
        energy:   todayRawLog.energy   ?? undefined,
        symptoms: todayRawLog.symptoms,
      }
    : undefined;

  const cycleCount = countLoggedCycles(dailyLogs);
  const milestone  = calcMilestone(dailyLogs, cycleCount);
  const loggedDays = countLoggedDays(dailyLogs);

  // Register push token whenever we have a profile (no-ops if already registered or no permission)
  useEffect(() => {
    if (!profile) return;
    registerPushToken().catch(() => {});
  }, [profile?.id]);

  useEffect(() => {
    if (!profile) return;
    const cycleData   = data ?? null;
    const lastLogDate = dailyLogs.length > 0
      ? [...dailyLogs].sort((a, b) => b.date.localeCompare(a.date))[0].date
      : null;
    maybeSchedulePhaseReminder(profile, cycleData as any, dailyLogs).catch(() => {});
    maybeScheduleLapsedUserNudge(lastLogDate).catch(() => {});
    maybeScheduleHealthSummaryReminder(dailyLogs).catch(() => {});
    maybeScheduleFertileWindowAlert(profile, data).catch(() => {});
  }, [profile?.id, dailyLogs.length, data, clampedDay]);

  useEffect(() => {
    if (!milestone?.label) return;
    const key = milestoneKeyFromLabel(milestone.label);
    if (key) maybeFireMilestoneNudge(key, milestone.label).catch(() => {});
  }, [milestone?.label]);

  useEffect(() => {
    const eventDate = detectConsecutiveHighPain(dailyLogs);
    if (!eventDate) {
      setThresholdCardVisible(false);
      setThresholdEventDate(null);
      return;
    }
    setThresholdEventDate(eventDate);
    shouldShowThresholdCard(eventDate)
      .then((show) => setThresholdCardVisible(show))
      .catch(()   => setThresholdCardVisible(false));
  }, [dailyLogs]);

  const handleThresholdDismiss = () => {
    setThresholdCardVisible(false);
    if (thresholdEventDate) dismissThresholdCard(thresholdEventDate).catch(() => {});
  };

  const handleQuickLog = (id: string) => {
    setQuickLogDomain(id as QuickLogDomain);
    setQuickLogVisible(true);
  };

  // Derived display values
  const todayQuickLog    = getTodayQuickLog(dailyLogs);
  const todayMood        = todayQuickLog.mood;
  const fertileStatus    = fertileWindowDisplay(hasCycleDate ? data : null, cycleLength);
  const fertileAccent    = fertileStatus.active ? "#0F6E56" : fertileStatus.passed ? "#6B6591" : "#26215C";
  const estimatedEventLine = nextEstimatedEventLine(hasCycleDate ? data : null, cycleLength);
  const dashboardSummary = useMemo(() => buildDashboardHealthSummary({
    hasCycleDate,
    cycleAvailable: Boolean(data),
    cycleLoading: loading,
    currentDay,
    phase: currentPhase,
    dailyLogs,
    symptomLogs: summarySources?.symptomLogs ?? [],
    checkIns: summarySources?.checkIns ?? [],
    screenings: summarySources?.screenings ?? [],
  }), [hasCycleDate, data, loading, currentDay, currentPhase, dailyLogs, summarySources]);

  const companionMessage = LANNA_COMPANION_MESSAGES[currentPhase];

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop:    insets.top + 16,
            paddingBottom: insets.bottom + 24,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ─────────────────────────────────────────────────── */}
        <View style={styles.headerRow}>
          <Text style={styles.greeting} numberOfLines={1}>{greeting}</Text>
          <View style={styles.headerRight}>
            <View style={styles.milestoneBadge}>
              <Text
                style={styles.milestoneText}
                numberOfLines={1}
                accessibilityLabel={`${loggedDays} ${loggedDays === 1 ? "day" : "days"} logged`}
              >
                {viewportWidth < 360
                  ? `${loggedDays}d`
                  : `${loggedDays} ${loggedDays === 1 ? "day" : "days"} logged`}
              </Text>
              <LoggedDaysInfo />
            </View>
            <Pressable
              onPress={() => (navigation as any).navigate("ProfileTab")}
              style={({ pressed }) => [styles.profileBtn, { opacity: pressed ? 0.7 : 1 }]}
              accessibilityLabel="Profile"
              accessibilityRole="button"
            >
              <Svg width={22} height={22} viewBox="0 0 22 22">
                {/* Head */}
                <Circle cx={11} cy={7.5} r={3.8} fill="#26215C" />
                {/* Shoulders */}
                <Path
                  d="M 2.5 19.5 Q 11 13 19.5 19.5"
                  stroke="#26215C"
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  fill="none"
                />
              </Svg>
            </Pressable>
          </View>
        </View>

        <View style={styles.primaryPriorityGroup} testID="dashboard-primary-priorities">
          {/* 1. Current cycle day and phase */}
          <Pressable
            onPress={() => setCyclePhaseVisible(true)}
            style={({ pressed }) => [styles.cycleHero, { opacity: pressed ? 0.88 : 1 }]}
            testID="dashboard-cycle-hero"
            accessibilityRole="button"
            accessibilityLabel={
              hasCycleDate && data
                ? `Cycle day ${currentDay}, ${config.label} phase. Tap to learn more.`
                : "Cycle day and phase not available. Tap to learn more."
            }
          >
            <View style={styles.cycleHeroCopy}>
              <Text style={styles.cycleHeroEyebrow}>CURRENT CYCLE</Text>
              {hasCycleDate && data ? (
                <>
                  <View style={styles.cycleHeroDayRow}>
                    <Text style={styles.cycleHeroDay}>Day {currentDay}</Text>
                    <Text style={styles.cycleHeroLength}>of {cycleLength}</Text>
                  </View>
                  <Text style={styles.cycleHeroPhase}>{config.label} phase</Text>
                </>
              ) : (
                <>
                  <Text style={styles.cycleHeroUnknown}>
                    {hasCycleDate ? "Cycle day unavailable" : "Cycle day not set"}
                  </Text>
                  <Text style={styles.cycleHeroPhase}>
                    {hasCycleDate ? "Your estimate will appear here" : "Add your dates to see your phase"}
                  </Text>
                </>
              )}
            </View>
            <View style={styles.cycleHeroArt}>
              {hasCycleDate && data ? (
                <LannaMascot phase={currentPhase} size={54} />
              ) : (
                <View style={styles.cycleHeroMark}>
                  <Feather name="circle" size={27} color="#7ABFB0" />
                </View>
              )}
              <Text style={styles.learnHint}>Tap to learn more</Text>
            </View>
          </Pressable>

          {/* 2. One useful summary replaces the placeholder and duplicate CTA below. */}
          <DashboardHealthSummary
            cells={dashboardSummary.cells}
            highlightLabel={dashboardSummary.highlightLabel}
            highlightValue={dashboardSummary.highlightValue}
            loading={summaryLoading}
            error={summaryError}
            onPress={() => setSummaryVisible(true)}
          />

          {/* 3. Log Today retains its existing tile appearance and dimensions. */}
          <View style={styles.primaryLogRow}>
            <Pressable
              onPress={() => handleQuickLog("flow")}
              style={({ pressed }) => [
                styles.halfTile,
                styles.halfTileAccent,
                { width: halfTileWidth, opacity: pressed ? 0.88 : 1 },
              ]}
              accessibilityLabel="Log today's symptoms"
              accessibilityRole="button"
              testID="dashboard-log-today"
            >
              <View style={{ marginBottom: 4 }}>
                <LogTileIcon color="#FAECE7" />
              </View>
              <Text style={[styles.halfTileLabel, { color: "#FAECE7" }]}>Log today</Text>
              <Text style={[styles.halfTilePrompt, { color: "#F5C4B2" }]}>
                flow · mood · pain · energy
              </Text>
            </Pressable>
          </View>

          {/* 4. One concise estimate line, with the shared disclosure beside it. */}
          <View style={styles.predictionLine} testID="dashboard-prediction-line">
            <Feather name="calendar" size={16} color="#D7CBE3" />
            <Text style={styles.predictionLineText} numberOfLines={1}>
              {estimatedEventLine}
            </Text>
            <PredictionInfo color="#D7CBE3" />
          </View>
        </View>

        <>
            {/* Keep the setup prompt above Insights so cycle dates remain easy to add. */}
            {!hasCycleDate && (
              <View style={styles.cycleSetupCard}>
                <View style={styles.cycleSetupCopy}>
                  <Text style={styles.cycleSetupTitle}>Set your cycle dates</Text>
                  <Text style={styles.cycleSetupBody}>
                    Add your last period date to personalise your cycle view.
                  </Text>
                </View>
                <Pressable
                  onPress={() => (navigation as any).navigate("EditProfile")}
                  style={({ pressed }) => [styles.cycleSetupBtn, { opacity: pressed ? 0.82 : 1 }]}
                  accessibilityRole="button"
                >
                  <Text style={styles.cycleSetupBtnText}>Add date</Text>
                </Pressable>
              </View>
            )}

            <View style={styles.insightsSection}>
              <Pressable
                onPress={toggleInsights}
                style={({ pressed }) => [styles.insightsToggle, { opacity: pressed ? 0.84 : 1 }]}
                testID="dashboard-insights-toggle"
                accessibilityRole="button"
                accessibilityLabel={insightsExpanded ? "Collapse Insights" : "Expand Insights"}
                accessibilityState={{ expanded: insightsExpanded }}
                aria-expanded={insightsExpanded}
              >
                <View style={styles.insightsToggleCopy}>
                  <Text style={styles.insightsTitle}>Insights</Text>
                  <Text
                    style={styles.insightsPreview}
                    numberOfLines={1}
                    testID="dashboard-insights-preview"
                  >
                    {hasCycleDate && data
                      ? companionMessage
                      : "Add your cycle dates for a personalised insight."}
                  </Text>
                </View>
                <Feather
                  name={insightsExpanded ? "chevron-up" : "chevron-down"}
                  size={20}
                  color="#6B6591"
                />
              </Pressable>
              {insightsDisclosureError ? (
                <Text style={styles.insightsError}>{insightsDisclosureError}</Text>
              ) : null}

              {insightsExpanded && (
                <View testID="dashboard-insights-content" style={styles.insightsExpandedContent}>
                  {/* One secondary panel for the wheel, phase detail and Lanna. */}
                  {hasCycleDate && data && (
                    <View style={styles.secondaryCyclePanel}>
                <View style={styles.secondaryWheel}>
                  <CycleWheel
                    cycleLength={cycleLength}
                    periodLength={periodLength}
                    currentDay={clampedDay}
                    size={Math.min(138, wheelTileWidth - 16)}
                    onLearn={() => setCyclePhaseVisible(true)}
                  />
                  <Text style={styles.learnHint}>Tap to learn more</Text>
                </View>
                <View style={styles.secondaryCycleCopy}>
                  <View style={styles.phasePill}>
                    <Text style={styles.phasePillText}>{config.label} phase</Text>
                  </View>
                  <Text style={styles.secondaryTagline}>{config.tagline}</Text>
                  <View style={styles.secondaryDivider} />
                  <View style={styles.secondaryLanna}>
                    <LannaMascot phase={currentPhase} size={34} expression="bright" />
                    <View style={styles.secondaryLannaCopy}>
                      <Text style={styles.companionLabel}>Lanna</Text>
                      <Text style={styles.secondaryLannaMessage}>{companionMessage}</Text>
                    </View>
                  </View>
                    </View>
                    </View>
                  )}

                  {/* Mood, fertility and Learn share one lower-impact information panel. */}
                  <View style={styles.secondaryInsightsPanel}>
              <Pressable
                onPress={() => handleQuickLog("mood")}
                style={({ pressed }) => [
                  styles.secondaryInsightRow,
                  { opacity: pressed ? 0.82 : 1 },
                ]}
                accessibilityLabel={todayMood ? `Mood logged: ${todayMood}` : "Log your mood"}
                accessibilityRole="button"
              >
                <MoodTileIcon />
                <View style={styles.secondaryInsightCopy}>
                  <Text style={styles.secondaryInsightLabel}>Mood</Text>
                  <Text style={styles.secondaryInsightValue}>
                    {todayMood || "How are you feeling?"}
                  </Text>
                </View>
                <Feather name="chevron-right" size={18} color="#6B6591" />
              </Pressable>

              <View style={styles.secondaryInsightDivider} />

              <View style={styles.secondaryInsightRow}>
                <FertilityTileIcon />
                <View style={styles.secondaryInsightCopy}>
                  <Text style={styles.secondaryInsightLabel}>Fertility</Text>
                  <Text style={[styles.secondaryInsightValue, { color: fertileAccent }]}>
                    {fertileStatus.range}
                  </Text>
                  <Text style={styles.secondaryInsightNote}>
                    {!hasCycleDate || !data ? "Add cycle details" : "Estimated window"}
                  </Text>
                </View>
                <PredictionInfo color="#6B6591" />
              </View>

              <>
                  <View style={styles.secondaryInsightDivider} />
                  <Pressable
                    onPress={() => {
                      const parent = (navigation as any).getParent?.();
                      (parent ?? navigation).navigate("LearnTab");
                    }}
                    style={({ pressed }) => [
                      styles.secondaryInsightRow,
                      { opacity: pressed ? 0.82 : 1 },
                    ]}
                    accessibilityLabel="Learn about this phase"
                    accessibilityRole="button"
                  >
                    <LearnTileIcon />
                    <View style={styles.secondaryInsightCopy}>
                      <Text style={styles.secondaryInsightLabel}>Learn</Text>
                      <Text style={styles.secondaryInsightValue}>
                        {hasCycleDate && data ? `${config.label} phase` : "Explore cycle health"}
                      </Text>
                    </View>
                    <Feather name="chevron-right" size={18} color="#6B6591" />
                  </Pressable>
              </>
                  </View>
                </View>
              )}
            </View>

            {/* ── Threshold nudge card ───────────────────────────────── */}
            {thresholdCardVisible && (
              <LannaThresholdCard
                currentPhase={currentPhase}
                onDismiss={handleThresholdDismiss}
                conditionId={activeNudge?.pattern.conditionId ?? "endometriosis"}
              />
            )}

            {/* ── Endo tracker card ──────────────────────────────────── */}
            {profile?.hasEndometriosis && (
              <Pressable
                onPress={() => (navigation as any).navigate("EndoTracker")}
                style={({ pressed }) => [styles.endoCard, { opacity: pressed ? 0.88 : 1 }]}
                accessibilityLabel="Track your endometriosis symptoms today"
                accessibilityRole="button"
              >
                <View style={styles.endoCardLeft}>
                  <Text style={styles.endoCardTitle}>Track your endo symptoms</Text>
                  <Text style={styles.endoCardSub}>Pain, bleeding, and more · ~2 min</Text>
                </View>
                <Feather name="chevron-right" size={20} color="#D85A30" />
              </Pressable>
            )}

            {/* ── Phase legend ───────────────────────────────────────── */}
            <PhaseLegend />
        </>

      </ScrollView>

      {/* ── Sheets / overlays ─────────────────────────────────────────── */}
      <HealthSummarySheet
        visible={summaryVisible}
        onDismiss={() => setSummaryVisible(false)}
      />
      <CyclePhaseSheet
        visible={cyclePhaseVisible}
        onDismiss={() => setCyclePhaseVisible(false)}
        prediction={hasCycleDate && data ? data : null}
      />
      <QuickLogSheet
        visible={quickLogVisible}
        domain={quickLogDomain}
        prefill={quickLogPrefill}
        onDismiss={() => setQuickLogVisible(false)}
        onSaved={(domain, savedLog) => {
          const today             = localDateString();
          const hadExistingTodayLog = dailyLogs.some(
            (l) => l.date.slice(0, 10) === today
          );
          storage.getDailyLogs().then((fresh) => {
            setDailyLogs(fresh);
            const recent = [...fresh]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 7);
            const msg = buildLannaReaction(
              recent,
              { domain, log: savedLog },
              hadExistingTodayLog,
              hasCycleDate && data ? currentPhase : undefined
            );
            setReactionMessage(msg);
            setReactionVisible(true);
          }).catch(() => {});
        }}
      />
      <LannaReactionCard
        visible={reactionVisible}
        message={reactionMessage}
        phase={currentPhase}
        onDismiss={() => setReactionVisible(false)}
        tabBarHeight={tabBarHeight}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#172A46",
  },
  content: {
    paddingHorizontal: 20,
    alignItems: "flex-start",   // bento tiles are left-anchored
  },
  primaryPriorityGroup: {
    width: "100%",
    gap: 8,
    marginBottom: 12,
  },
  cycleHero: {
    width: "100%",
    minHeight: 104,
    borderRadius: 24,
    backgroundColor: "#FFF4E6",
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cycleHeroArt: {
    alignItems: "center",
    justifyContent: "center",
  },
  learnHint: {
    color: "#6B6591",
    fontSize: 9,
    lineHeight: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  cycleHeroCopy: {
    flex: 1,
    gap: 3,
  },
  cycleHeroEyebrow: {
    color: "#6B6591",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },
  cycleHeroDayRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
  cycleHeroDay: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 30,
    lineHeight: 34,
    color: "#172A46",
  },
  cycleHeroLength: {
    fontSize: 12,
    color: "#52617A",
    fontWeight: "600",
  },
  cycleHeroPhase: {
    color: "#0F6E56",
    fontSize: 13,
    fontWeight: "700",
  },
  cycleHeroUnknown: {
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 22,
    lineHeight: 27,
    color: "#172A46",
  },
  cycleHeroMark: {
    width: 54,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryLogRow: {
    width: "100%",
    flexDirection: "row",
  },
  predictionLine: {
    width: "100%",
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 2,
  },
  predictionLineText: {
    flex: 1,
    color: "#FFF4E6",
    fontSize: 12,
    fontWeight: "600",
  },

  // Header
  headerRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  profileBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#E8E0F4",
    alignItems: "center",
    justifyContent: "center",
  },
  greeting: {
    flexShrink: 1,
    fontFamily: "ArchivoBlack_400Regular",
    fontSize: 24,
    fontWeight: "700",
    color: "#FFF4E6",
    letterSpacing: -0.3,
  },
  milestoneBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8E0F4",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 5,
  },
  milestoneText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#52617A",
  },

  insightsSection: {
    width: "100%",
    marginBottom: TILE_GAP,
  },
  insightsToggle: {
    width: "100%",
    minHeight: 68,
    borderRadius: 24,
    backgroundColor: "#FFF4E6",
    paddingHorizontal: 16,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  insightsToggleCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  insightsTitle: {
    color: "#26215C",
    fontSize: 15,
    fontWeight: "700",
  },
  insightsPreview: {
    color: "#6B6591",
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "500",
  },
  insightsExpandedContent: {
    marginTop: TILE_GAP,
  },
  insightsError: {
    color: "#F5C4B2",
    fontSize: 11,
    lineHeight: 15,
    marginTop: 5,
    paddingHorizontal: 4,
  },

  // ── Combined cycle wheel, phase detail and Lanna panel ────────────────────
  secondaryCyclePanel: {
    width: "100%",
    borderRadius: 24,
    backgroundColor: "#FFF4E6",
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: TILE_GAP,
  },
  secondaryWheel: {
    width: 138,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryCycleCopy: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
  },
  phasePill: {
    alignSelf: "flex-start",
    backgroundColor: "#3E8F82",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 6,
  },
  phasePillText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFF4E6",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  secondaryTagline: {
    color: "#52617A",
    fontSize: 12,
    lineHeight: 16,
    fontStyle: "italic",
    marginTop: 2,
  },
  secondaryDivider: {
    height: 1,
    backgroundColor: "#D7CBE3",
    marginVertical: 7,
  },
  secondaryLanna: {
    width: "100%",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
  },
  secondaryLannaCopy: { flex: 1, minWidth: 0, gap: 2 },
  companionLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#0F6E56",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  secondaryLannaMessage: {
    color: "#26215C",
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "500",
  },

  // ── Consolidated secondary insight panel ──────────────────────────────────
  secondaryInsightsPanel: {
    width: "100%",
    borderRadius: 20,
    backgroundColor: "#FAF8F3",
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginBottom: TILE_GAP,
  },
  secondaryInsightRow: {
    width: "100%",
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  secondaryInsightCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  secondaryInsightLabel: {
    color: "#26215C",
    fontSize: 13,
    fontWeight: "700",
  },
  secondaryInsightValue: {
    color: "#26215C",
    fontSize: 12,
    fontWeight: "600",
  },
  secondaryInsightNote: {
    color: "#6B6591",
    fontSize: 10,
    lineHeight: 13,
  },
  secondaryInsightDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#D7CBE3",
    marginLeft: 40,
  },

  // ── Half tiles (rows 2 + 3) ───────────────────────────────────────────────
  halfTile: {
    borderRadius: 20,
    backgroundColor: "#FAF8F3",
    padding: 16,
    minHeight: 110,
    justifyContent: "center",
    gap: 4,
    shadowColor: "#26215C",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  halfTileAccent: {
    backgroundColor: "#D85A30",
  },
  halfTileEmoji: {
    marginBottom: 4,
  },
  halfTileLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#26215C",
  },
  halfTileValue: {
    fontSize: 13,
    fontWeight: "600",
    color: "#26215C",
  },
  halfTilePrompt: {
    fontSize: 11,
    color: "#6B6591",
    lineHeight: 15,
  },

  // ── Endo tracker card ─────────────────────────────────────────────────────
  endoCard: {
    width: "100%",
    borderRadius: 16,
    padding: 16,
    marginBottom: TILE_GAP,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FAF8F3",
    borderWidth: 1.5,
    borderColor: "#D85A3044",
  },
  endoCardLeft: {
    gap: 3,
    flex: 1,
  },
  endoCardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#26215C",
  },
  endoCardSub: {
    fontSize: 12,
    color: "#4A4580",
  },

  // ── Phase legend ──────────────────────────────────────────────────────────
  legendRow: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "center",
    gap: 14,
    marginBottom: 20,
    marginTop: 4,
    flexWrap: "wrap",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontSize: 11,
    color: "#D7CBE3",
  },

  // ── Cycle setup prompt ────────────────────────────────────────────────────
  cycleSetupCard: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8E0F4",
    borderRadius: 18,
    padding: 16,
    marginBottom: TILE_GAP,
    gap: 12,
  },
  cycleSetupCopy: {
    flex: 1,
    gap: 3,
  },
  cycleSetupTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#26215C",
  },
  cycleSetupBody: {
    fontSize: 12,
    color: "#4A4580",
    lineHeight: 17,
  },
  cycleSetupBtn: {
    backgroundColor: "#D85A30",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  cycleSetupBtnText: {
    color: "#FAECE7",
    fontSize: 13,
    fontWeight: "700",
  },
});

export default LotusCycleScreen;
