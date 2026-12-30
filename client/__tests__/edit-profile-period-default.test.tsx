/**
 * Exercise the real screens with host-only native components, following the
 * IntroLogo tests' in-memory transpilation pattern. No device or user data is
 * touched; storage, navigation and native widgets are controllable test doubles.
 */
import React from "react";
import { act, create } from "react-test-renderer";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as phases from "@/constants/phaseConfig";
import * as colors from "@/constants/colors";
import * as theme from "@/constants/theme";
import { parseDateString } from "@/utils/dateUtils";
import { calcMilestone } from "@/utils/cycleMilestone";
import { buildDashboardHealthSummary } from "@/lib/dashboardHealthSummary";

const baseProfile = {
  id: "test-profile",
  name: "Test",
  dateOfBirth: "2000-01-01",
  cycleLength: 28,
  periodLength: 5,
  healthGoals: [],
  hasPCOS: false,
  hasEndometriosis: false,
  createdAt: "2026-01-01T00:00:00Z",
};
let storedProfile: Record<string, unknown>;
let focusVersion = 0;
const storage = {
  getUserProfile: vi.fn(async () => storedProfile),
  getDailyLogs: vi.fn(async () => []),
  getScreenings: vi.fn(async () => []),
  setUserProfile: vi.fn(async (profile) => { storedProfile = profile; }),
};
const goBack = vi.fn();
const saveCycle = vi.fn(async () => undefined);
const noOpAsync = vi.fn(async () => undefined);
const renderers: ReturnType<typeof create>[] = [];

function loadScreen(file: string) {
  const code = ts.transpileModule(
    readFileSync(new URL(`../screens/${file}.tsx`, import.meta.url), "utf8"),
    {
      fileName: `${file}.tsx`,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.React,
        esModuleInterop: true,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const modules: Record<string, unknown> = {
    react: React,
    "react-native": {
      View: "View", Text: "Text", TextInput: "TextInput",
      Pressable: "Pressable", ScrollView: "ScrollView",
      Platform: { OS: "ios" }, Alert: { alert: vi.fn() },
      StyleSheet: { create: (styles: unknown) => styles },
      useWindowDimensions: () => ({ width: 390, height: 844 }),
    },
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
    },
    "@react-navigation/elements": { useHeaderHeight: () => 0 },
    "@react-navigation/bottom-tabs": { useBottomTabBarHeight: () => 60 },
    "@react-navigation/native": {
      useNavigation: () => ({ goBack, navigate: vi.fn() }),
      // Rerendering with a new focusVersion models returning to the mounted tab.
      useFocusEffect: (callback: React.EffectCallback) =>
        React.useEffect(callback, [callback, focusVersion]),
    },
    "@react-native-community/datetimepicker": "DateTimePicker",
    "@expo/vector-icons": { Feather: "Feather" },
    "expo-haptics": {
      notificationAsync: noOpAsync,
      NotificationFeedbackType: { Success: "success", Error: "error" },
    },
    "react-native-reanimated": {
      __esModule: true,
      default: { View: "AnimatedView" },
      useSharedValue: (value: unknown) => ({ value }),
      useAnimatedStyle: () => ({}),
      useReducedMotion: () => true,
      withRepeat: (value: unknown) => value,
      withTiming: (value: unknown) => value,
      Easing: {},
    },
    "react-native-svg": { __esModule: true, default: "Svg", Circle: "Circle", G: "G", Path: "Path" },
    "@/hooks/useTheme": { useTheme: () => ({ theme: theme.Colors.light }) },
    "@/constants/theme": theme,
    "@/constants/phaseConfig": phases,
    "@/types/cycle": {
      toInternalPhase: (phase: string) => phase.toLowerCase(),
    },
    "@/constants/colors": colors,
    "@/lib/storage": { storage },
    "@/utils/dateUtils": { parseDateString },
    "@/utils/predictionCopy": {
      fertileWindowDisplay: () => ({ active: false, passed: false, range: "Not estimated" }),
      nextEstimatedEventLine: () => "Add cycle dates for an estimate",
    },
    "@/utils/loggedDays": { countLoggedDays: () => 0 },
    "@/services/cycleProfileService": { saveOnboardingCycleProfile: saveCycle },
    // Keep cycle prediction pending: the wheel must not wait for this response.
    "@/hooks/useLotusCycle": { useLotusCycle: () => ({ data: null, loading: true }) },
    "@/hooks/useLannaCheckIn": { useLannaCheckIn: () => ({ activeNudge: null }) },
    "@/hooks/useInsightsDisclosure": {
      useInsightsDisclosure: () => ({ expanded: false, toggle: vi.fn(), error: null }),
    },
    "@/lib/dashboardHealthSummary": {
      buildDashboardHealthSummary,
    },
    "@/lib/symptomStorage": {
      getDailyCheckIns: async () => [],
      getSymptomLogs: async () => [],
    },
    "@/lib/quickLogHelpers": {
      localDateString: () => "2026-07-31",
      getTodayQuickLog: () => ({}),
      ENERGY_LABELS: {},
    },
    "@/lib/lannaNudgeStorage": {
      shouldShowThresholdCard: async () => false,
      dismissThresholdCard: noOpAsync,
    },
    "@/lib/painStreakDetector": { detectConsecutiveHighPain: () => null },
    "@/lib/lannaQuickReaction": { buildLannaReaction: vi.fn() },
    "@/lib/notificationService": { registerPushToken: noOpAsync },
    "@/lib/notificationScheduler": {
      maybeSchedulePhaseReminder: noOpAsync,
      maybeScheduleLapsedUserNudge: noOpAsync,
      maybeScheduleHealthSummaryReminder: noOpAsync,
      maybeFireMilestoneNudge: noOpAsync,
      milestoneKeyFromLabel: vi.fn(),
      maybeScheduleFertileWindowAlert: noOpAsync,
    },
    "@/services/cycleCalculator": { countLoggedCycles: () => 0 },
    "@/utils/cycleMilestone": { calcMilestone },
    "@/components/CustomTabBar": { TAB_BAR_HEIGHT: 60 },
  };
  for (const name of [
    "KeyboardAwareScrollViewCompat", "ThemedText", "Button", "SymptomChip",
    "AppGradient", "GlassSurface", "LannaMascot", "LannaInsightBadge",
    "LannaThresholdCard", "HealthSummarySheet", "QuickLogSheet", "LannaReactionCard",
    "DashboardHealthSummary", "PredictionInfo", "CyclePhaseSheet", "LoggedDaysInfo",
  ]) {
    modules[`@/components/${name}`] = { [name]: name };
  }
  const module = { exports: {} as Record<string, React.ComponentType> };
  runInNewContext(code, {
    module, exports: module.exports, Date, console,
    setTimeout, clearTimeout,
    require: (name: string) => {
      if (!(name in modules)) throw new Error(`Unmocked import: ${name}`);
      return modules[name];
    },
  });
  return module.exports;
}

function text(renderer: ReturnType<typeof create>) {
  return JSON.stringify(renderer.toJSON());
}

async function mount(Component: React.ComponentType) {
  let renderer!: ReturnType<typeof create>;
  await act(async () => { renderer = create(<Component />); });
  renderers.push(renderer);
  return renderer;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  // Local late evening also catches accidental UTC serialization of today.
  vi.setSystemTime(new Date(2026, 6, 31, 23, 30));
  focusVersion = 0;
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(async () => {
  await act(async () => { renderers.splice(0).forEach((r) => r.unmount()); });
  vi.useRealTimers();
  delete (globalThis as any).IS_REACT_ACT_ENVIRONMENT;
});

describe("EditProfile skipped period-date default", () => {
  it.each(["empty", "missing"])(
    "%s date shows today, saves a valid date and refreshes the mounted Home tab",
    async (kind) => {
      storedProfile = { ...baseProfile, ...(kind === "empty" ? { lastPeriodStart: "" } : {}) };
      const Home = loadScreen("LotusCycleScreen").LotusCycleScreen;
      const home = await mount(Home);
      expect(text(home)).toContain("Set your cycle dates");

      const EditProfile = loadScreen("EditProfileScreen").default;
      const edit = await mount(EditProfile);
      expect(text(edit)).toContain("July 31, 2026");
      expect(text(edit)).not.toContain("Invalid Date");
      const dateButtons = edit.root.findAllByType("Pressable");
      await act(async () => { dateButtons[1].props.onPress(); });
      const picker = edit.root.findByType("DateTimePicker");
      expect(picker.props.value.getTime()).not.toBeNaN();
      expect([
        picker.props.value.getFullYear(),
        picker.props.value.getMonth() + 1,
        picker.props.value.getDate(),
      ]).toEqual([2026, 7, 31]);
      // Opening/dismissing the picker without choosing a date must keep today.
      await act(async () => { picker.props.onChange({ type: "dismissed" }); });
      expect(storage.setUserProfile).not.toHaveBeenCalled();
      await act(async () => { await edit.root.findByType("Button").props.onPress(); });
      expect(storedProfile.lastPeriodStart).toBe("2026-07-31");
      expect(storedProfile.lastPeriodStart).not.toContain("NaN");
      expect(saveCycle).toHaveBeenCalledWith({
        userId: baseProfile.id,
        lastPeriodStartDate: "2026-07-31",
        averageCycleLength: 28,
        averagePeriodLength: 5,
      });
      expect(goBack).toHaveBeenCalledOnce();

      const previousReads = storage.getUserProfile.mock.calls.length;
      focusVersion++;
      await act(async () => { home.update(<Home />); });
      expect(storage.getUserProfile.mock.calls.length).toBeGreaterThan(previousReads);
      expect(text(home)).not.toContain("Set your cycle dates");
      const summary = home.root.findAll((node) => node.type === "DashboardHealthSummary")[0];
      expect(summary?.props.highlightValue).toBe("Updating your cycle estimate");
      expect(summary?.props.cells[0].detail).toBe("Cycle estimate loading");
      expect(text(home)).toContain("Cycle day unavailable");
    },
  );

  it("keeps an existing date and saves a user's replacement instead of today", async () => {
    storedProfile = { ...baseProfile, lastPeriodStart: "2026-07-12" };
    const EditProfile = loadScreen("EditProfileScreen").default;
    const edit = await mount(EditProfile);
    expect(text(edit)).toContain("July 12, 2026");
    await act(async () => { edit.root.findAllByType("Pressable")[1].props.onPress(); });
    await act(async () => {
      edit.root.findByType("DateTimePicker").props.onChange(
        { type: "set" }, new Date(2026, 6, 20, 12),
      );
    });
    await act(async () => { await edit.root.findByType("Button").props.onPress(); });
    expect(storedProfile.lastPeriodStart).toBe("2026-07-20");
  });
});
