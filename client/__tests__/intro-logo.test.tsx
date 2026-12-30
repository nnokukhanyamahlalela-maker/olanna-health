/**
 * Render the real IntroLogo/NativeIntro with a controllable native player.
 * Transpiling in memory lets us stub its native-only CommonJS requires and
 * bundled MP4 without loading Expo's native runtime in Node.
 * These tests simulate decoder events, not an actual iOS/Android decoder.
 */
import React from "react";
import { act, create } from "react-test-renderer";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type StatusEvent = { status?: string; error?: { message: string } };
type Listener = (event?: StatusEvent) => void;

const listeners = new Map<string, Set<Listener>>();
const replace = vi.fn();
const storage = {
  isOnboardingComplete: vi.fn(),
  getUserProfile: vi.fn(),
};
const player = {
  loop: false,
  muted: true,
  play: vi.fn(),
  addListener: vi.fn((name: string, callback: Listener) => {
    const callbacks = listeners.get(name) ?? new Set<Listener>();
    callbacks.add(callback);
    listeners.set(name, callbacks);
    return { remove: () => callbacks.delete(callback) };
  }),
};
const useVideoPlayer = vi.fn((_source, setup) => {
  setup(player);
  return player;
});
const native = {
  View: "View",
  Text: "Text",
  StatusBar: "StatusBar",
  ImageBackground: "ImageBackground",
  Platform: { OS: "ios" },
  Dimensions: { get: () => ({ width: 390, height: 844 }) },
  StyleSheet: { create: (styles: unknown) => styles },
};

function loadIntro() {
  const filename = new URL("../screens/IntroLogo.tsx", import.meta.url);
  const code = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.React,
      esModuleInterop: true,
      target: ts.ScriptTarget.ES2020,
    },
    fileName: "IntroLogo.tsx",
  }).outputText;
  const module = { exports: {} as { default: React.ComponentType } };
  const modules: Record<string, unknown> = {
    react: React,
    "react-native": native,
    "@react-navigation/native": { useNavigation: () => ({ replace }) },
    "react-native-reanimated": {},
    "react-native-svg": {},
    "@/lib/storage": { storage },
    "@/assets/videos/olanna-intro.mp4": 123,
    "expo-video": { useVideoPlayer, VideoView: "VideoView" },
  };
  runInNewContext(code, {
    module,
    exports: module.exports,
    require: (name: string) => {
      if (!(name in modules)) throw new Error(`Unexpected intro dependency: ${name}`);
      return modules[name];
    },
    // Delegate to Vitest's fake clock rather than the VM's own timer globals.
    setTimeout: (...args: Parameters<typeof setTimeout>) => setTimeout(...args),
    clearTimeout: (timer: ReturnType<typeof setTimeout>) => clearTimeout(timer),
  });
  return module.exports.default;
}

const IntroLogo = loadIntro();
let renderer: ReturnType<typeof create> | undefined;

async function mount() {
  await act(async () => {
    renderer = create(<IntroLogo />);
  });
}

async function emit(name: string, event?: StatusEvent) {
  await act(async () => {
    for (const callback of listeners.get(name) ?? []) callback(event);
  });
}

describe("NativeIntro navigation", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    listeners.clear();
    native.Platform.OS = "ios";
    storage.isOnboardingComplete.mockResolvedValue(false);
    storage.getUserProfile.mockResolvedValue(null);
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  });

  afterEach(async () => {
    if (renderer) await act(async () => renderer!.unmount());
    renderer = undefined;
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  for (const platform of ["ios", "android"]) {
    for (const returning of [false, true]) {
      for (const [failure, event] of [
        ["missing file", { status: "error" }],
        ["corrupt file", { status: "error", error: { message: "Decoder failed" } }],
      ] as const) {
        it(`${platform}: ${failure} immediately opens ${returning ? "Main" : "Onboarding"}`, async () => {
          native.Platform.OS = platform;
          storage.isOnboardingComplete.mockResolvedValue(returning);
          storage.getUserProfile.mockResolvedValue(returning ? { id: "test-profile" } : null);
          await mount();
          await vi.advanceTimersByTimeAsync(250);
          expect(replace).not.toHaveBeenCalled();
          const failedAt = Date.now();
          await emit("statusChange", event);
          // No clock advancement is needed: the error path doesn't wait for
          // either the current 5 s deadline or the former 15 s safety timer.
          expect(Date.now() - failedAt).toBeLessThan(1_000);
          expect(replace).toHaveBeenCalledExactlyOnceWith(returning ? "Main" : "Onboarding");
          await emit("statusChange", event);
          await emit("playToEnd");
          await vi.advanceTimersByTimeAsync(15_000);
          expect(replace).toHaveBeenCalledTimes(1);
        });
      }
    }
  }

  it("also exits when an error payload arrives without status=error", async () => {
    await mount();
    await emit("statusChange", { status: "loading", error: { message: "Cannot read file" } });
    expect(replace).toHaveBeenCalledExactlyOnceWith("Onboarding");
  });

  it("ignores healthy statuses and exits at exactly the five-second fallback", async () => {
    await mount();
    for (const status of ["idle", "loading", "readyToPlay"]) {
      await emit("statusChange", { status });
    }
    await emit("statusChange");
    await vi.advanceTimersByTimeAsync(4_999);
    expect(replace).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(replace).toHaveBeenCalledExactlyOnceWith("Onboarding");
  });

  it("keeps looping through playToEnd and opens Main only at five seconds", async () => {
    storage.isOnboardingComplete.mockResolvedValue(true);
    storage.getUserProfile.mockResolvedValue({ id: "test-profile" });
    await mount();
    expect(useVideoPlayer).toHaveBeenCalledWith(123, expect.any(Function));
    expect(player.loop).toBe(true);
    expect(player.muted).toBe(false);
    expect(player.play).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(2_000);
    await emit("playToEnd");
    await vi.advanceTimersByTimeAsync(2_999);
    expect(replace).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(replace).toHaveBeenCalledExactlyOnceWith("Main");
  });

  it("opens Onboarding if completion is set but the profile is missing", async () => {
    storage.isOnboardingComplete.mockResolvedValue(true);
    await mount();
    await emit("statusChange", { status: "error" });
    expect(replace).toHaveBeenCalledExactlyOnceWith("Onboarding");
  });

  it("opens Onboarding if storage fails during error navigation", async () => {
    storage.getUserProfile.mockRejectedValue(new Error("Storage unavailable"));
    await mount();
    await emit("statusChange", { status: "error" });
    expect(replace).toHaveBeenCalledExactlyOnceWith("Onboarding");
  });

  it("removes the status listener and cancels the deadline on unmount", async () => {
    await mount();
    expect(listeners.get("statusChange")?.size).toBe(1);
    expect(vi.getTimerCount()).toBe(1);
    await act(async () => renderer!.unmount());
    renderer = undefined;
    expect(listeners.get("statusChange")?.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    await emit("statusChange", { status: "error" });
    await vi.advanceTimersByTimeAsync(15_000);
    expect(replace).not.toHaveBeenCalled();
  });
});
