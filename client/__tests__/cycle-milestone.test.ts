import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DailyLog } from "../lib/storage";
import { countLoggedCycles } from "../services/cycleCalculator";
import { calcMilestone } from "../utils/cycleMilestone";

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: vi.fn().mockResolvedValue(null), setItem: vi.fn() },
}));
vi.mock("../lib/notificationService", () => ({
  scheduleLocalNotification: vi.fn().mockResolvedValue("scheduled"),
  fireImmediateNotification: vi.fn(),
  cancelNotification: vi.fn(),
}));
vi.mock("../lib/notificationSettings", () => ({
  notificationSettingsStorage: { get: vi.fn().mockResolvedValue({ tipsContent: true }) },
}));

import { maybeFireMilestoneNudge, milestoneKeyFromLabel } from "../lib/notificationScheduler";
import { scheduleLocalNotification } from "../lib/notificationService";

function log(date: string, flow?: DailyLog["flow"]): DailyLog {
  return { id: date, date, flow, symptoms: [], createdAt: `${date}T12:00:00Z` };
}

function moodLogs(days: number): DailyLog[] {
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(Date.UTC(2026, 0, index + 1)).toISOString().slice(0, 10);
    return { ...log(date), mood: "calm" };
  });
}

describe("cycle milestone tiers", () => {
  it.each([
    [0, null],
    [1, { label: "1 cycle logged" }],
    [2, { label: "2 cycles logged" }],
    [3, { label: "3 cycles logged" }],
    [4, { label: "3 cycles logged" }],
  ])("returns the exact milestone for cycleCount %i", (count, expected) => {
    expect(calcMilestone([], count)).toEqual(expected);
  });

  it.each([
    [0, null], [1, "First log!"], [6, "First log!"],
    [7, "7 days tracked"], [13, "7 days tracked"],
    [14, "14 days tracked"], [27, "14 days tracked"],
    [28, "28 days tracked"], [59, "28 days tracked"],
    [60, "60 days of data"], [89, "60 days of data"],
    [90, "90 days of data"],
  ])("preserves the day milestone at %i logged days", (days, label) => {
    expect(calcMilestone(moodLogs(days), 0)).toEqual(label ? { label } : null);
  });

  it("preserves the existing priority between day and cycle tiers", () => {
    expect(calcMilestone(moodLogs(28), 1)).toEqual({ label: "1 cycle logged" });
    expect(calcMilestone(moodLogs(60), 1)).toEqual({ label: "60 days of data" });
    expect(calcMilestone(moodLogs(90), 1)).toEqual({ label: "90 days of data" });
    expect(calcMilestone(moodLogs(90), 2)).toEqual({ label: "2 cycles logged" });
    expect(calcMilestone(moodLogs(90), 3)).toEqual({ label: "3 cycles logged" });
  });
});

describe("flow logs → cycle milestone → notification", () => {
  beforeEach(() => vi.clearAllMocks());

  it("does not select a milestone without logs", () => {
    expect(calcMilestone([], countLoggedCycles([]))).toBeNull();
  });

  it("spotting can earn First log, but not a cycle milestone", () => {
    const logs = [log("2026-01-01", "spotting"), log("2026-02-01", "spotting")];
    expect(countLoggedCycles(logs)).toBe(0);
    expect(calcMilestone(logs, countLoggedCycles(logs))).toEqual({ label: "First log!" });
  });

  it.each([
    [1, "1 cycle logged", "1cycle", "First full cycle tracked"],
    [2, "2 cycles logged", "2cycles", "Two cycles logged"],
    [3, "3 cycles logged", "3cycles", "Three cycles of data"],
  ])("schedules the correct notification for %i logged periods", async (cycles, label, key, title) => {
    const logs = Array.from({ length: cycles }, (_, index) => [
      log(`2026-0${index + 1}-01`, "heavy"),
      log(`2026-0${index + 1}-02`, "light"),
    ]).flat();
    const count = countLoggedCycles(logs);
    expect(count).toBe(cycles);
    const milestone = calcMilestone(logs, count);
    expect(milestone).toEqual({ label });
    expect(milestoneKeyFromLabel(milestone!.label)).toBe(key);
    await maybeFireMilestoneNudge(key, milestone!.label);
    expect(scheduleLocalNotification).toHaveBeenCalledTimes(1);
    expect(scheduleLocalNotification).toHaveBeenCalledWith(expect.objectContaining({
      notificationId: `olanna_milestone_${key}`,
      title,
      data: { screen: "Home", milestoneKey: key },
    }));
  });
});
