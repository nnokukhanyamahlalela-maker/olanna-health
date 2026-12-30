import { describe, expect, it } from "vitest";
import { buildDashboardHealthSummary } from "../lib/dashboardHealthSummary";
import type { DailyLog, Screening } from "../lib/storage";
import type { DailyCheckIn, SymptomLog } from "../lib/symptomSchema";

const NOW = new Date(2026, 10, 27, 12);
const base = {
  hasCycleDate: true,
  cycleAvailable: true,
  cycleLoading: false,
  currentDay: 14,
  phase: "ovulation" as const,
  dailyLogs: [] as DailyLog[],
  symptomLogs: [] as SymptomLog[],
  checkIns: [] as DailyCheckIn[],
  screenings: [] as Screening[],
  now: NOW,
};

describe("dashboard health summary", () => {
  it("shows all four summary areas with honest empty states", () => {
    const summary = buildDashboardHealthSummary(base);
    expect(summary.cells).toHaveLength(4);
    expect(summary.cells.map(cell => cell.value)).toEqual([
      "Day 14",
      "No logs yet",
      "No recent logs",
      "Not added",
    ]);
    expect(summary.highlightValue).toBe("Ovulatory · Day 14");
  });

  it("summarizes today's mood and energy without including notes", () => {
    const summary = buildDashboardHealthSummary({
      ...base,
      dailyLogs: [{
        id: "today",
        date: "2026-11-27",
        mood: "calm",
        energy: 4,
        symptoms: [],
        notes: "Private note should never appear",
        createdAt: "2026-11-27",
      }],
    });
    expect(summary.cells[1].value).toBe("Calm · High");
    expect(summary.highlightLabel).toBe("Today's update");
    expect(JSON.stringify(summary)).not.toContain("Private note");
  });

  it("deduplicates symptom entries by day across logs and check-ins", () => {
    const symptom: SymptomLog = {
      id: "symptom-1",
      date: "2026-11-26",
      symptomId: "cramps",
      categoryId: "core-cycle",
      value: true,
      timestamp: 0,
    };
    const summary = buildDashboardHealthSummary({
      ...base,
      dailyLogs: [
        { id: "d1", date: "2026-11-26", symptoms: ["cramps"], createdAt: "" },
        { id: "d2", date: "2026-11-25", symptoms: ["cramps"], createdAt: "" },
      ],
      symptomLogs: [symptom],
      checkIns: [{
        date: "2026-11-26",
        symptoms: [symptom],
        painPoints: [],
        completedAt: 0,
      }],
    });
    expect(summary.cells[2].value).toBe("Cramps");
    expect(summary.cells[2].detail).toBe("2 days logged");
    expect(summary.highlightValue).toBe("Cramps · 2 days");
  });

  it("labels overdue and upcoming screenings using date-only arithmetic", () => {
    const summary = buildDashboardHealthSummary({
      ...base,
      screenings: [
        { id: "past", type: "hpv_test", nextDueDate: "2026-11-20", reminderEnabled: true },
        { id: "future", type: "pap_smear", nextDueDate: "2026-12-05", reminderEnabled: true },
      ],
    });
    expect(summary.cells[3].value).toBe("1 due");
    expect(summary.cells[3].detail).toMatch(/^HPV test · /);
    expect(summary.highlightLabel).toBe("Screening reminder");
  });

  it("avoids implying a cycle phase when the user has not set cycle dates", () => {
    const summary = buildDashboardHealthSummary({
      ...base,
      hasCycleDate: false,
      cycleAvailable: false,
    });
    expect(summary.cells[0].value).toBe("Add dates");
    expect(summary.cells[0].detail).toBe("Cycle dates not set");
    expect(summary.highlightValue).toBe("Your health at a glance");
  });

  it("does not say cycle dates are missing while an existing profile is still loading", () => {
    const summary = buildDashboardHealthSummary({
      ...base,
      cycleAvailable: false,
      cycleLoading: true,
    });
    expect(summary.cells[0].value).toBe("Updating");
    expect(summary.cells[0].detail).toBe("Cycle estimate loading");
  });

  it("labels mood and energy from different days without implying both were logged today", () => {
    const summary = buildDashboardHealthSummary({
      ...base,
      dailyLogs: [
        { id: "mood", date: "2026-11-27", mood: "happy", symptoms: [], createdAt: "" },
        { id: "energy", date: "2026-11-25", energy: 2, symptoms: [], createdAt: "" },
      ],
    });
    expect(summary.cells[1].value).toBe("Happy · Low");
    expect(summary.cells[1].detail).toBe("Latest entries · different days");
    expect(summary.highlightValue).toBe("Happy");
  });

  it("excludes future logs and absent symptoms from the recent overview", () => {
    const summary = buildDashboardHealthSummary({
      ...base,
      dailyLogs: [{
        id: "future", date: "2026-11-28", symptoms: ["cramps"], mood: "sad", energy: 1, createdAt: "",
      }],
      symptomLogs: [{
        id: "absent", date: "2026-11-27", symptomId: "headache", categoryId: "core",
        value: false, timestamp: 0,
      }],
    });
    expect(summary.cells[1].value).toBe("No logs yet");
    expect(summary.cells[2].value).toBe("No recent logs");
  });

  it("does not normalize an impossible screening date into a reminder", () => {
    const summary = buildDashboardHealthSummary({
      ...base,
      screenings: [{ id: "invalid", type: "pap_smear", nextDueDate: "2026-02-31", reminderEnabled: true }],
    });
    expect(summary.cells[3].value).toBe("1 saved");
    expect(summary.cells[3].detail).toBe("Check saved due dates");
  });

  it("keeps extended cycle days unwrapped and shows a clear unavailable state", () => {
    const late = buildDashboardHealthSummary({ ...base, phase: "late", currentDay: 42 });
    expect(late.cells[0].value).toBe("Day 42");
    expect(late.cells[0].label).toBe("Luteal phase");
    const unavailable = buildDashboardHealthSummary({
      ...base, cycleAvailable: false, cycleLoading: false,
    });
    expect(unavailable.highlightValue).toBe("Cycle estimate unavailable");
  });
});
