import { describe, expect, it } from "vitest";
import { appendHealthNote, buildHealthEraData, healthDateKey } from "@/lib/healthEra";
import type { DailyLog } from "@/lib/storage";
import type { DailyCheckIn, SymptomLog } from "@/lib/symptomSchema";

const now = new Date(2026, 10, 27, 12);
const log = (date: string, fields: Partial<DailyLog> = {}): DailyLog => ({
  id: `log-${date}`, date, symptoms: [], createdAt: now.toISOString(), ...fields,
});
const symptom = (date: string, id: string, fields: Partial<SymptomLog> = {}): SymptomLog => ({
  id: `${date}-${id}`, date, symptomId: id, categoryId: "physical",
  value: true, timestamp: now.getTime(), ...fields,
});
const checkIn = (date: string, symptoms: SymptomLog[], fields: Partial<DailyCheckIn> = {}): DailyCheckIn => ({
  date, symptoms, painPoints: [], completedAt: now.getTime(), ...fields,
});
const build = (fields: Partial<Parameters<typeof buildHealthEraData>[0]> = {}) =>
  buildHealthEraData({ dailyLogs: [], symptomLogs: [], checkIns: [], now, ...fields });

describe("Health era saved-data summary", () => {
  it("keeps missing values explicit instead of inventing example health records", () => {
    const data = build();
    expect(data.sleep.average).toBeNull();
    expect(data.sleep.loggedNights).toBe(0);
    expect(data.sleep.days).toHaveLength(7);
    expect(data.sleep.days[0].date).toBe("2026-11-23");
    expect(data.sleep.days[6].date).toBe("2026-11-29");
    expect(data.sleep.days.every(day => day.hours === null)).toBe(true);
    expect(data.pattern.count).toBe(0);
    expect(data.pattern.note).toBe("");
    expect(data.pattern.noteSaved).toBe(false);
    expect(data.mood.value).toBeNull();
  });

  it("averages only saved nights this week and leaves future days empty", () => {
    const data = build({ dailyLogs: [
      log("2026-11-22", { sleep: 24 }),
      log("2026-11-23", { sleep: 6 }),
      log("2026-11-24", { sleep: 8 }),
      log("2026-11-25", { sleep: 7 }),
      log("2026-11-26", { sleep: 7 }),
      log("2026-11-27", { sleep: 7 }),
      log("2026-11-28", { sleep: 20 }),
    ] });
    expect(data.sleep.average).toBe(7);
    expect(data.sleep.loggedNights).toBe(5);
    expect(data.sleep.days.map(day => day.hours)).toEqual([6, 8, 7, 7, 7, null, null]);
    expect(data.sleep.goal).toBe(7.5);
  });

  it("distinguishes an explicitly logged zero from missing sleep", () => {
    const data = build({ dailyLogs: [
      log("2026-11-23", { sleep: 0 }),
      log("2026-11-24", { sleep: Number.NaN }),
      log("2026-11-25", { sleep: 25 }),
      log("2026-11-26", { sleep: -1 }),
    ] });
    expect(data.sleep.loggedNights).toBe(1);
    expect(data.sleep.average).toBe(0);
    expect(data.sleep.days.map(day => day.hours)).toEqual([0, null, null, null, null, null, null]);
  });

  it("counts four distinct co-occurring days across existing data sources", () => {
    const data = build({
      dailyLogs: [
        log("2026-11-03", { symptoms: ["fatigue", "cravings"] }),
        log("2026-11-04", { symptoms: ["fatigue-mild"] }),
      ],
      symptomLogs: [
        symptom("2026-11-04", "sugar-cravings"),
        symptom("2026-11-05", "fatigue-extreme"),
        symptom("2026-11-05", "salt-cravings"),
      ],
      checkIns: [checkIn("2026-11-06", [
        symptom("2026-11-06", "fatigue-moderate"),
        symptom("2026-11-06", "cravings"),
      ])],
    });
    expect(data.pattern.count).toBe(4);
    expect(data.pattern.title).toBe("Fatigue + cravings showed up 4x this month");
    expect(data.pattern.note).toContain("4 logged days");
    expect(data.pattern.note).toContain("worth mentioning at your next check-up");
  });

  it("deduplicates days and never interprets absence or future records as symptoms", () => {
    const fatigue = symptom("2026-11-03", "fatigue");
    const cravings = symptom("2026-11-03", "cravings");
    const data = build({
      dailyLogs: [
        log("2026-11-03", { symptoms: ["fatigue", "cravings"] }),
        log("2026-11-28", { symptoms: ["fatigue", "cravings"] }),
        log("2026-10-31", { symptoms: ["fatigue", "cravings"] }),
        log("2026-11-31", { symptoms: ["fatigue", "cravings"] }),
      ],
      symptomLogs: [
        fatigue, cravings, fatigue, cravings,
        symptom("2026-11-04", "fatigue", { value: false }),
        symptom("2026-11-04", "cravings"),
        symptom("2026-11-05", "fatigue"),
        symptom("2026-11-05", "cravings", { value: 0 }),
        symptom("2026-11-06", "fatigue", { value: Number.NaN }),
        symptom("2026-11-06", "cravings"),
        symptom("2026-11-07", "fatigue", { severity: 0 }),
        symptom("2026-11-07", "cravings"),
      ],
      checkIns: [checkIn("2026-11-03", [fatigue, cravings])],
    });
    expect(data.pattern.count).toBe(1);
    expect(data.pattern.note).toContain("1 logged day.");
  });

  it("does not infer co-occurrence from different dates", () => {
    expect(build({ symptomLogs: [
      symptom("2026-11-03", "fatigue"),
      symptom("2026-11-04", "cravings"),
    ] }).pattern.count).toBe(0);
  });

  it("shows the latest actual mood without leaking private notes", () => {
    const data = build({
      dailyLogs: [
        log("2026-11-20", { mood: "low-mood", notes: "Private words" }),
        log("2026-11-28", { mood: "future", notes: "Future words" }),
      ],
      checkIns: [checkIn("2026-11-26", [], { overallMood: 4 })],
    });
    expect(data.mood.value).toBe("Good");
    expect(data.mood.detail).toContain("2026-11-26");
    expect(JSON.stringify(data)).not.toContain("Private words");
    expect(JSON.stringify(data)).not.toContain("Future words");
  });

  it("detects a saved pattern note after reopening without adding it again", () => {
    const patternLog = log("2026-11-26", { symptoms: ["fatigue", "cravings"] });
    const before = build({ dailyLogs: [patternLog] });
    const saved = appendHealthNote(undefined, before.pattern.note, now);
    const reopened = build({ dailyLogs: [patternLog, saved] });
    expect(reopened.pattern.noteSaved).toBe(true);
  });
});

describe("append Health note without overwriting a daily log", () => {
  it("preserves every existing value and original notes", () => {
    const existing = log("2026-11-27", {
      flow: "heavy", symptoms: ["cramps"], mood: "calm", energy: 4,
      sleep: 7.2, notes: "Keep these private notes.", temperature: 36.8,
      weight: 62, sexualActivity: false,
    });
    const result = appendHealthNote(existing, "Pattern to discuss", now);
    expect(result).toEqual({
      ...existing,
      notes: "Keep these private notes.\n\nPattern to discuss",
    });
    expect(existing.notes).toBe("Keep these private notes.");
  });

  it("is idempotent and does not replace another day's record", () => {
    const first = appendHealthNote(undefined, "Pattern to discuss", now);
    expect(first.date).toBe(healthDateKey(now));
    expect(first.symptoms).toEqual([]);
    expect(appendHealthNote(first, "Pattern to discuss", now)).toEqual(first);
    expect(() => appendHealthNote(log("2026-11-26"), "Note", now)).toThrow();
    expect(() => appendHealthNote(undefined, "  ", now)).toThrow();
  });
});
