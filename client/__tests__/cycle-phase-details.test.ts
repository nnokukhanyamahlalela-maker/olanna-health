import { describe, expect, it } from "vitest";
import { generateCyclePrediction } from "../services/cycleCalculator";
import { CYCLE_PHASE_CONTENT, getCyclePhaseDetails } from "../utils/cyclePhaseDetails";
import type { CyclePhase } from "../types/cycle";

const profile = {
  userId: "phase-details-test", lastPeriodStartDate: "2026-10-04",
  averageCycleLength: 28, averagePeriodLength: 5, updatedAt: "2026-10-04",
};
const prediction = generateCyclePrediction({
  profile, effectiveLastPeriodStartDate: profile.lastPeriodStartDate,
  today: new Date(2026, 9, 5, 12),
});

describe("cycle visual explanations", () => {
  it.each([
    ["Menstrual", "menstrual", "Menstrual"],
    ["Follicular", "follicular", "Follicular"],
    ["Ovulatory", "ovulation", "Ovulation"],
    ["Luteal", "luteal", "Luteal"],
  ] as const)("provides the current %s phase's friendly explanation", (currentPhase, key, label) => {
    const details = getCyclePhaseDetails({ ...prediction, currentPhase: currentPhase as CyclePhase }, new Date(2026, 9, 5));
    expect(details?.phase).toBe(key);
    expect(details?.phaseName).toBe(label);
    expect(details?.explanation).toBe(CYCLE_PHASE_CONTENT[key].explanation);
    expect(details?.explanation.split(".").filter(part => part.trim())).toHaveLength(2);
    expect(details?.day).toBe(2);
  });
  it("shows the estimated next period in about 16 days", () => {
    expect(getCyclePhaseDetails(prediction, new Date(2026, 9, 16, 23, 59))?.next)
      .toBe("Your next period is estimated in about 16 days.");
  });
  it("uses calendar dates rather than rounding elapsed hours", () => {
    expect(getCyclePhaseDetails(prediction, new Date(2026, 9, 31, 23, 59))?.next)
      .toBe("Your next period is estimated in about 1 day.");
  });
  it("qualifies an estimated date due today", () => {
    expect(getCyclePhaseDetails(prediction, new Date(2026, 10, 1, 2))?.next)
      .toBe("Your next period is estimated around today.");
  });
  it("handles a late cycle as luteal without wrapping or claiming a future period date", () => {
    const details = getCyclePhaseDetails({
      ...prediction, currentPhase: "Late Luteal", isLate: true, currentCycleDay: 7, rawCycleDay: 35,
    });
    expect(details?.day).toBe(35);
    expect(details?.phaseName).toBe("Luteal");
    expect(details?.next).toContain("estimated period date has passed");
    expect(details?.next).not.toMatch(/in about -/);
  });
  it("does not invent a phase or cycle day without data", () => {
    expect(getCyclePhaseDetails(null)).toBeNull();
    expect(getCyclePhaseDetails({ ...prediction, phaseRanges: [] })).toBeNull();
  });
  it("does not show a negative countdown if an estimate has passed", () => {
    expect(getCyclePhaseDetails(prediction, new Date(2026, 10, 3))?.next)
      .toContain("estimated period date has passed");
  });
});
