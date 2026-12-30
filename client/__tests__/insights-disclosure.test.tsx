import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const asyncStorage = vi.hoisted(() => ({ getItem: vi.fn(), setItem: vi.fn() }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: asyncStorage }));

import { useInsightsDisclosure } from "../hooks/useInsightsDisclosure";
import { DASHBOARD_INSIGHTS_EXPANDED_KEY, readInsightsExpanded } from "../lib/insightPreferences";

let value: ReturnType<typeof useInsightsDisclosure>;
let renderer: ReactTestRenderer | undefined;
let saved: string | null;
function Harness() {
  value = useInsightsDisclosure();
  return null;
}
async function mount() {
  await act(async () => { renderer = create(<Harness />); });
}
async function unmount() {
  await act(async () => { renderer?.unmount(); });
  renderer = undefined;
}

describe("dashboard Insights view preference", () => {
  beforeEach(() => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    saved = null;
    vi.clearAllMocks();
    asyncStorage.getItem.mockImplementation(async () => saved);
    asyncStorage.setItem.mockImplementation(async (_key: string, next: string) => { saved = next; });
  });
  afterEach(unmount);

  it("defaults to collapsed and does not write over an existing preference on mount", async () => {
    await mount();
    expect(value.expanded).toBe(false);
    expect(asyncStorage.setItem).not.toHaveBeenCalled();
    expect(value.error).toBeNull();
  });
  it.each(["true", "false"])("restores a saved %s choice", async preference => {
    saved = preference;
    await mount();
    expect(value.expanded).toBe(preference === "true");
  });
  it("remembers expansion and collapse across new sessions", async () => {
    await mount();
    await act(async () => { value.toggle(); });
    expect(value.expanded).toBe(true);
    expect(asyncStorage.setItem).toHaveBeenLastCalledWith(DASHBOARD_INSIGHTS_EXPANDED_KEY, "true");
    await unmount();
    await mount();
    expect(value.expanded).toBe(true);
    await act(async () => { value.toggle(); });
    await unmount();
    await mount();
    expect(value.expanded).toBe(false);
    expect(asyncStorage.setItem).toHaveBeenLastCalledWith(DASHBOARD_INSIGHTS_EXPANDED_KEY, "false");
  });
  it("does not let a slow hydration read undo the user's first tap", async () => {
    let finishRead!: (preference: string | null) => void;
    asyncStorage.getItem.mockImplementation(() => new Promise(resolve => { finishRead = resolve; }));
    await mount();
    await act(async () => { value.toggle(); });
    expect(value.expanded).toBe(true);
    await act(async () => { finishRead("false"); });
    expect(value.expanded).toBe(true);
    expect(saved).toBe("true");
  });
  it("serializes rapid toggles so the final choice wins", async () => {
    let finishFirst!: () => void;
    const gate = new Promise<void>(resolve => { finishFirst = resolve; });
    let writes = 0;
    asyncStorage.setItem.mockImplementation(async (_key: string, next: string) => {
      if (++writes === 1) await gate;
      saved = next;
    });
    await mount();
    await act(async () => { value.toggle(); value.toggle(); value.toggle(); });
    expect(asyncStorage.setItem).toHaveBeenCalledTimes(1);
    await act(async () => { finishFirst(); });
    expect(asyncStorage.setItem.mock.calls.map(call => call[1])).toEqual(["true", "false", "true"]);
    expect(value.expanded).toBe(true);
    expect(saved).toBe("true");
  });
  it("reports a failed save instead of claiming the preference was remembered", async () => {
    asyncStorage.setItem.mockRejectedValue(new Error("Unavailable"));
    await mount();
    await act(async () => { value.toggle(); });
    expect(value.expanded).toBe(true);
    expect(value.error).toContain("couldn't be saved");
  });
  it("reports a failed load while keeping the safe collapsed default", async () => {
    asyncStorage.getItem.mockRejectedValue(new Error("Unavailable"));
    await mount();
    expect(value.expanded).toBe(false);
    expect(value.error).toContain("couldn't be loaded");
  });
  it("rejects a corrupt saved value instead of inventing an expanded choice", async () => {
    asyncStorage.getItem.mockResolvedValue("unexpected");
    await expect(readInsightsExpanded()).rejects.toThrow("Invalid saved Insights view");
  });
});
