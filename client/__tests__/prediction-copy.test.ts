import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { generateCyclePrediction } from "../services/cycleCalculator";
import { estimatedCountdown, fertileWindowDisplay, formatPredictionRange, nextEstimatedEventLine, PREDICTION_NOTE } from "../utils/predictionCopy";

const profile = {
  userId: "prediction-test", lastPeriodStartDate: "2026-10-04",
  averageCycleLength: 28, averagePeriodLength: 5, updatedAt: "2026-10-04",
};
const prediction = generateCyclePrediction({
  profile, effectiveLastPeriodStartDate: profile.lastPeriodStartDate, today: new Date(2026, 9, 5, 12),
});

describe("prediction copy", () => {
  it("uses the exact requested safety note", () => {
    expect(PREDICTION_NOTE).toBe("Predictions are estimates based on your logged data and improve the more you track. They should not be used as a form of contraception.");
  });
  it("qualifies countdowns, including today and an expired date", () => {
    expect(estimatedCountdown(9)).toBe("May start in about 9 days");
    expect(estimatedCountdown(1)).toBe("May start in about 1 day");
    expect(estimatedCountdown(0)).toBe("May start around today");
    expect(estimatedCountdown(-1)).toContain("estimated date has passed");
  });
  it("uses available fertile window data rather than computing a new formula", () => {
    const display = fertileWindowDisplay(prediction, 28, new Date(2026, 9, 5, 12));
    expect(display.range).toBe(formatPredictionRange(prediction.fertileWindowStart, prediction.fertileWindowEnd));
    expect(display.timing).toMatch(/^May start in about/);
  });
  it("does not assert that an estimated fertile window is open", () => {
    const display = fertileWindowDisplay(prediction, 28, new Date(2026, 9, 13, 12));
    expect(display.active).toBe(true);
    expect(display.timing).toBe("May be active now");
  });
  it("shows the next estimated range after the current one has passed", () => {
    expect(fertileWindowDisplay(prediction, 28, new Date(2026, 9, 20, 12)).range)
      .toBe("9 Nov – 14 Nov");
  });
  it("does not give a fabricated estimate when no data exists or a cycle is late", () => {
    expect(fertileWindowDisplay(null, 28).range).toBe("Not estimated");
    expect(fertileWindowDisplay({ ...prediction, phaseRanges: [] }, 28).range).toBe("Not estimated");
    expect(fertileWindowDisplay({ ...prediction, isLate: true }, 28).range).toBe("Timing may vary");
  });
  it("qualifies a single date and retains cross-month/year ranges", () => {
    expect(formatPredictionRange("2026-10-14")).toBe("Around 14 Oct");
    expect(formatPredictionRange("2026-10-29", "2026-11-03")).toBe("29 Oct – 3 Nov");
    expect(formatPredictionRange("2026-12-29", "2027-01-03")).toBe("29 Dec 2026 – 3 Jan 2027");
  });
  it.each(["America/Los_Angeles", "Pacific/Kiritimati", "Africa/Johannesburg"])(
    "preserves local estimate dates in %s", (timezone) => {
      const modulePath = path.resolve("client/utils/predictionCopy.ts");
      const script = `
        import { createRequire } from "node:module";
        const { formatPredictionRange } = createRequire(import.meta.url)(${JSON.stringify(modulePath)});
        console.log(formatPredictionRange("2026-03-07", "2026-03-09"));
      `;
      const output = execFileSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", script], {
        env: { ...process.env, TZ: timezone }, encoding: "utf8",
      });
      expect(output.trim()).toBe("7 Mar – 9 Mar");
    },
  );
});

describe("single dashboard prediction line", () => {
  it("shows the upcoming estimated fertile range", () => {
    expect(nextEstimatedEventLine(prediction, 28, new Date(2026, 9, 5, 12)))
      .toBe("Estimated fertile window: 12 Oct – 17 Oct");
  });
  it("keeps an active window qualified as an estimate", () => {
    expect(nextEstimatedEventLine(prediction, 28, new Date(2026, 9, 13, 12)))
      .toBe("Estimated fertile window: 12 Oct – 17 Oct");
  });
  it("shows the estimated next-period range once the fertile window has passed", () => {
    expect(nextEstimatedEventLine(prediction, 28, new Date(2026, 9, 20, 12)))
      .toBe("Estimated next period: 1 Nov – 5 Nov");
  });
  it("uses around for a single date instead of making up a range", () => {
    expect(nextEstimatedEventLine({ ...prediction, periodDates: [] }, 28, new Date(2026, 9, 20, 12)))
      .toBe("Estimated next period: Around 1 Nov");
  });
  it("does not give a precise date when the cycle is late", () => {
    expect(nextEstimatedEventLine({ ...prediction, isLate: true }, 28))
      .toBe("Estimated period timing may vary");
  });
  it("handles missing cycle dates without fabricating a prediction", () => {
    expect(nextEstimatedEventLine(null, 28)).toBe("Add cycle dates for estimates");
    expect(nextEstimatedEventLine({ ...prediction, phaseRanges: [] }, 28)).toBe("Add cycle dates for estimates");
  });
});
