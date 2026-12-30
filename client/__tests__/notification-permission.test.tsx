import React from "react";
import { act, create } from "react-test-renderer";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({
  os: "ios",
  data: new Map<string, string>(),
  getPermissionsAsync: vi.fn(),
  requestPermissionsAsync: vi.fn(),
}));
vi.mock("react-native", () => ({ Platform: { get OS() { return native.os; } } }));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(async (key: string) => native.data.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => { native.data.set(key, value); }),
  },
}));
vi.mock("expo-notifications", () => ({
  setNotificationHandler: vi.fn(),
  getPermissionsAsync: native.getPermissionsAsync,
  requestPermissionsAsync: native.requestPermissionsAsync,
  getExpoPushTokenAsync: vi.fn(async () => ({ data: "" })),
}));
vi.mock("../lib/query-client", () => ({ getApiUrl: () => "https://example.invalid" }));
vi.mock("../lib/deviceId", () => ({ getDeviceId: vi.fn() }));

import { maybeRequestPermission } from "../lib/notificationService";
import { notificationSettingsStorage } from "../lib/notificationSettings";
import * as resetupProfile from "../lib/resetupProfile";
import * as phaseConfig from "../constants/phaseConfig";
import * as colors from "../constants/colors";
import * as symptomSchema from "../lib/symptomSchema";
import { parseDateString } from "../utils/dateUtils";

const navigation = { navigate: vi.fn(), replace: vi.fn() };
const saveCheckIn = vi.fn(async () => undefined);
const saveCycle = vi.fn(async () => undefined);
const profile = {
  id: "test-user", name: "Test", dateOfBirth: "", cycleLength: 28,
  periodLength: 5, lastPeriodStart: "2026-11-01", healthGoals: ["track_cycle"],
  hasPCOS: false, hasEndometriosis: false, createdAt: "2026-01-01",
};
const storage = {
  getUserProfile: vi.fn(async () => profile),
  getDailyLogs: vi.fn(async () => []),
  setUserProfile: vi.fn(async () => undefined),
  setOnboardingComplete: vi.fn(async () => undefined),
  addDailyLog: vi.fn(async () => undefined),
};
const renderers: ReturnType<typeof create>[] = [];

// Run real screen event handlers and real permission/storage logic. Only native
// widgets, navigation, health-data I/O and unrelated content generation are stubbed.
function loadScreen(file: string) {
  const code = ts.transpileModule(
    readFileSync(new URL(`../screens/${file}.tsx`, import.meta.url), "utf8"),
    { compilerOptions: {
      module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React,
      esModuleInterop: true, target: ts.ScriptTarget.ES2022,
    } },
  ).outputText;
  const modules: Record<string, unknown> = {
    react: React,
    "react-native": {
      View: "View", Text: "Text", Pressable: "Pressable", TextInput: "TextInput",
      ScrollView: "ScrollView", Switch: "Switch", FlatList: "FlatList",
      ActivityIndicator: "ActivityIndicator",
      Dimensions: { get: () => ({ width: 390, height: 844 }) },
      Platform: { OS: "ios" }, Alert: { alert: vi.fn() },
      StyleSheet: { create: (styles: unknown) => styles },
    },
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
    },
    "@react-navigation/native": { useNavigation: () => navigation },
    "@react-navigation/bottom-tabs": { useBottomTabBarHeight: () => 60 },
    "@react-native-community/datetimepicker": "DateTimePicker",
    "expo-haptics": {
      notificationAsync: vi.fn(), NotificationFeedbackType: { Success: "success" },
    },
    "react-native-reanimated": {
      __esModule: true, default: { View: "AnimatedView" },
    },
    "@/lib/storage": { storage, generateId: () => "test-id", calculateCycleDataWithLogs: () => null },
    "@/lib/notificationService": { maybeRequestPermission },
    "@/lib/notificationSettings": { notificationSettingsStorage },
    "@/lib/resetupProfile": resetupProfile,
    "@/services/cycleProfileService": { saveOnboardingCycleProfile: saveCycle },
    "@/lib/analytics": { trackEvent: vi.fn() },
    "@/lib/symptomSchema": symptomSchema,
    "@/lib/symptomStorage": {
      getDailyCheckIn: async () => null, saveDailyCheckIn: saveCheckIn,
    },
    "@/lib/dailyDecode": { generateDailyDecode: () => ({}) },
    "@/constants/phaseConfig": phaseConfig,
    "@/constants/colors": colors,
    "@/utils/dateUtils": { parseDateString },
  };
  for (const name of ["LannaMascot", "SymptomCharacter", "HealthSummarySheet", "BodyMap"]) {
    modules[`@/components/${name}`] = { [name]: name };
  }
  const module = { exports: {} as { default: React.ComponentType } };
  runInNewContext(code, {
    module, exports: module.exports, Date, console, setTimeout, clearTimeout,
    require: (name: string) => {
      if (!(name in modules)) throw new Error(`Unmocked import: ${name}`);
      return modules[name];
    },
  });
  return module.exports.default;
}

async function mount(file: string) {
  const Screen = loadScreen(file);
  let renderer!: ReturnType<typeof create>;
  await act(async () => { renderer = create(<Screen />); });
  renderers.push(renderer);
  return renderer;
}

async function next(renderer: ReturnType<typeof create>, step: string, ...args: unknown[]) {
  const node = renderer.root.find((node) =>
    typeof node.type === "function" && node.type.name === step);
  await act(async () => { await node.props.onNext(...args); });
}

async function completeOnboarding() {
  const renderer = await mount("OnboardingScreen");
  for (const step of ["WelcomeStep", "ValuePropStep", "NameStep", "GoalsStep", "CycleLengthStep"]) {
    await next(renderer, step);
  }
  await next(renderer, "LastPeriodStep", "2026-11-01");
  await next(renderer, "ConsentStep");
  await next(renderer, "NotificationsStep", {
    cyclePredictions: true, checkInReminders: true, learningContent: false, tipsContent: true,
  });
}

async function saveFromCheckIn() {
  const renderer = await mount("CheckInScreen");
  const button = renderer.root.findAllByType("Pressable" as any).find((node) =>
    node.findAllByType("Text" as any).some((text) =>
      text.props.children === "Save today's check-in"));
  expect(button).toBeDefined();
  await act(async () => { await button!.props.onPress(); });
  // Permission is intentionally fire-and-forget in the screen.
  await maybeRequestPermission();
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  native.data.clear();
  native.os = "ios";
  native.getPermissionsAsync.mockResolvedValue({ granted: false, status: "undetermined" });
  native.requestPermissionsAsync.mockResolvedValue({ granted: false, status: "denied" });
  saveCheckIn.mockResolvedValue(undefined);
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(async () => {
  await act(async () => { renderers.splice(0).forEach((renderer) => renderer.unmount()); });
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete (globalThis as any).IS_REACT_ACT_ENVIRONMENT;
});

describe("one-shot automatic notification permission", () => {
  it.each([true, false])("persists a %s answer across new app sessions", async (granted) => {
    native.requestPermissionsAsync.mockResolvedValue({ granted });
    await maybeRequestPermission();
    expect(native.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(await notificationSettingsStorage.get()).toMatchObject({
      permissionRequested: true, permissionGranted: granted,
    });
    for (let open = 0; open < 3; open++) {
      // Reset module memory, not persisted storage, as on a real cold launch.
      vi.resetModules();
      const fresh = await import("../lib/notificationService");
      await fresh.maybeRequestPermission();
    }
    expect(native.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it("coalesces overlapping triggers and persists before the OS dialog resolves", async () => {
    let answer!: (value: { granted: boolean }) => void;
    native.requestPermissionsAsync.mockImplementationOnce(() =>
      new Promise((resolve) => { answer = resolve; }));
    const first = maybeRequestPermission();
    const second = maybeRequestPermission();
    expect(second).toBe(first);
    await vi.waitFor(() => expect(native.requestPermissionsAsync).toHaveBeenCalledTimes(1));
    expect((await notificationSettingsStorage.get()).permissionRequested).toBe(true);
    vi.resetModules();
    await (await import("../lib/notificationService")).maybeRequestPermission();
    expect(native.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    answer({ granted: false });
    await Promise.all([first, second]);
  });

  it("does not ask again after the native request fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    native.requestPermissionsAsync.mockRejectedValueOnce(new Error("native failure"));
    await maybeRequestPermission();
    await maybeRequestPermission();
    expect(native.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect((await notificationSettingsStorage.get()).permissionRequested).toBe(true);
  });

  it("does not open a dialog when permission is already granted by the OS", async () => {
    native.getPermissionsAsync.mockResolvedValueOnce({ granted: true });
    await maybeRequestPermission();
    expect(native.requestPermissionsAsync).not.toHaveBeenCalled();
    expect((await notificationSettingsStorage.get()).permissionGranted).toBe(true);
  });

  it("never requests native permission on web", async () => {
    native.os = "web";
    await maybeRequestPermission();
    await maybeRequestPermission();
    expect(native.getPermissionsAsync).not.toHaveBeenCalled();
    expect(native.requestPermissionsAsync).not.toHaveBeenCalled();
    expect((await notificationSettingsStorage.get()).permissionRequested).toBe(true);
  });

  it("preserves the permission flag during concurrent category saves", async () => {
    await Promise.all([
      notificationSettingsStorage.save({ permissionRequested: true }),
      notificationSettingsStorage.save({ learningContent: true }),
      notificationSettingsStorage.save({ tipsContent: false }),
    ]);
    expect(await notificationSettingsStorage.get()).toMatchObject({
      permissionRequested: true, learningContent: true, tipsContent: false,
    });
    await maybeRequestPermission();
    expect(native.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe("real permission entry points", () => {
  it("waits 1.5 seconds after onboarding and never re-prompts after repeat setup or Check-In", async () => {
    await completeOnboarding();
    expect(storage.setOnboardingComplete).toHaveBeenCalledWith(true);
    expect(navigation.replace).toHaveBeenCalledWith("Main");
    await vi.advanceTimersByTimeAsync(1499);
    expect(native.requestPermissionsAsync).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(native.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    await completeOnboarding();
    await vi.advanceTimersByTimeAsync(1500);
    await saveFromCheckIn();
    expect(native.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it("requests after the first successful Check-In save, not when opening the screen", async () => {
    await mount("CheckInScreen");
    expect(native.requestPermissionsAsync).not.toHaveBeenCalled();
    await saveFromCheckIn();
    expect(saveCheckIn).toHaveBeenCalledTimes(1);
    expect(storage.addDailyLog).toHaveBeenCalledTimes(1);
    expect(navigation.navigate).toHaveBeenCalledWith("DailyDecode", expect.anything());
    expect(native.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    await saveFromCheckIn();
    await completeOnboarding();
    await vi.advanceTimersByTimeAsync(1500);
    expect(native.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it("does not request permission if the Check-In save fails", async () => {
    saveCheckIn.mockRejectedValueOnce(new Error("save failed"));
    const renderer = await mount("CheckInScreen");
    const button = renderer.root.findAllByType("Pressable" as any).find((node) =>
      node.findAllByType("Text" as any).some((text) =>
        text.props.children === "Save today's check-in"));
    await act(async () => { await button!.props.onPress(); });
    expect(native.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it.each([true, false])("Re-do Setup preserves the flag and the %s permission answer", async (granted) => {
    await notificationSettingsStorage.save({ permissionRequested: true, permissionGranted: granted });
    const before = await notificationSettingsStorage.get();
    const renderer = await mount("ResetupOnboardingScreen");
    for (const step of ["NameStep", "GoalsStep", "CycleLengthStep"]) {
      await next(renderer, step);
    }
    await next(renderer, "LastPeriodStep", "2026-11-02");
    expect(storage.setUserProfile).toHaveBeenCalled();
    expect(saveCycle).toHaveBeenCalled();
    expect(navigation.replace).toHaveBeenCalledWith("Main");
    expect(await notificationSettingsStorage.get()).toEqual(before);
    await saveFromCheckIn();
    await vi.advanceTimersByTimeAsync(1500);
    expect(native.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});
