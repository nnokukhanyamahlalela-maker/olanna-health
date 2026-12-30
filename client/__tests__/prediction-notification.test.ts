import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { generateCyclePrediction } from "../services/cycleCalculator";
import { formatPredictionRange, PREDICTION_NOTE } from "../utils/predictionCopy";

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: vi.fn().mockResolvedValue(null), setItem: vi.fn() },
}));
vi.mock("../lib/notificationService", () => ({
  scheduleLocalNotification: vi.fn().mockResolvedValue("olanna_fertile_window"),
  fireImmediateNotification: vi.fn(),
  cancelNotification: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../lib/notificationSettings", () => ({
  notificationSettingsStorage: { get: vi.fn().mockResolvedValue({ cyclePredictions: true }) },
}));

import { maybeScheduleFertileWindowAlert } from "../lib/notificationScheduler";
import { scheduleLocalNotification, cancelNotification } from "../lib/notificationService";
import { notificationSettingsStorage } from "../lib/notificationSettings";

describe("estimated fertile-window notifications", () => {
  const profile = { cycleLength: 28, lastPeriodStart: "2026-10-04" };
  const prediction = generateCyclePrediction({
    profile: { userId: "test", lastPeriodStartDate: profile.lastPeriodStart, averageCycleLength: 28, averagePeriodLength: 5, updatedAt: "2026-10-04" },
    effectiveLastPeriodStartDate: profile.lastPeriodStart,
    today: new Date(2026, 9, 5, 12),
  });
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 5, 12));
    vi.mocked(notificationSettingsStorage.get).mockResolvedValue({ cyclePredictions: true } as any);
  });
  afterEach(() => vi.useRealTimers());
  it("includes estimate language, the engine's date range, and the full safety note", async () => {
    await maybeScheduleFertileWindowAlert(profile, prediction);
    const options = vi.mocked(scheduleLocalNotification).mock.calls[0][0];
    expect(options.title).toBe("Estimated fertile window");
    expect(options.body).toContain("may be around");
    expect(options.body).toContain(formatPredictionRange(prediction.fertileWindowStart, prediction.fertileWindowEnd));
    expect(options.body).toContain(PREDICTION_NOTE);
    expect(options.fireAt.getDate()).toBe(12);
    expect(options.fireAt.getHours()).toBe(9);
  });
  it.each(["disabled", "late", "no-data", "passed"])( "cancels stale copy when %s", async (state) => {
    if (state === "disabled") vi.mocked(notificationSettingsStorage.get).mockResolvedValue({ cyclePredictions: false } as any);
    if (state === "passed") vi.setSystemTime(new Date(2026, 9, 20, 12));
    await maybeScheduleFertileWindowAlert(profile, state === "no-data" ? null : { ...prediction, isLate: state === "late" });
    expect(cancelNotification).toHaveBeenCalledWith("olanna_fertile_window");
    expect(scheduleLocalNotification).not.toHaveBeenCalled();
  });
});
