import { describe, expect, it } from "vitest";
import { countLoggedDays, LOGGED_DAYS_NOTE } from "../utils/loggedDays";

describe("dashboard total days logged", () => {
  it("counts flow-only, mood-only and symptom-only dates", () => {
    expect(countLoggedDays([
      { date: "2026-10-01", flow: "medium" },
      { date: "2026-10-02", mood: "happy" },
      { date: "2026-10-03", symptoms: ["cramps"] },
    ])).toBe(3);
  });
  it("counts each date once, even with multiple entries or timestamped records", () => {
    expect(countLoggedDays([
      { date: "2026-10-01", flow: "light", mood: "calm", symptoms: ["cramps"] },
      { date: "2026-10-01", mood: "happy" },
      { date: "2026-10-01T19:30:00", symptoms: ["fatigue"] },
    ])).toBe(1);
  });
  it("does not count blank entries or unrelated energy, sleep and notes logs", () => {
    const logs = [
      { date: "2026-10-01", symptoms: [] },
      { date: "2026-10-02", flow: "", mood: "   ", symptoms: ["", " "] },
      { date: "2026-10-03", energy: 3, symptoms: [] },
      { date: "2026-10-04", sleep: 7, symptoms: [] },
      { date: "2026-10-05", notes: "A note", symptoms: [] },
    ];
    expect(countLoggedDays(logs)).toBe(0);
  });
  it("counts actual logged dates across cycles and years, not elapsed time or streaks", () => {
    expect(countLoggedDays([
      { date: "2025-12-31", flow: "heavy" },
      { date: "2026-01-01", mood: "calm" },
      { date: "2026-03-20", symptoms: ["fatigue"] },
    ])).toBe(3);
  });
  it("returns the exact total between milestones instead of rounding down to 14", () => {
    expect(countLoggedDays(Array.from({ length: 19 }, (_, index) => ({
      date: `2026-09-${String(index + 1).padStart(2, "0")}`, mood: "calm",
    })))).toBe(19);
  });
  it("handles no entries and excludes unusable date keys", () => {
    expect(countLoggedDays([])).toBe(0);
    expect(countLoggedDays([{ date: "", mood: "happy" }, { date: "bad-date", flow: "light" }])).toBe(0);
  });
  it("uses the requested explanation", () => {
    expect(LOGGED_DAYS_NOTE).toBe("Days you've logged your flow, mood or symptoms.");
  });
});
