import type { DailyLog } from "@/lib/storage";
import type { DailyCheckIn, SymptomLog } from "@/lib/symptomSchema";

export interface SleepDay {
  date: string;
  label: string;
  hours: number | null;
}

export interface HealthEraData {
  sleep: {
    days: SleepDay[];
    average: number | null;
    goal: number;
    loggedNights: number;
  };
  pattern: {
    count: number;
    title: string;
    note: string;
    monthLabel: string;
    noteSaved: boolean;
  };
  mood: { value: string | null; detail: string };
}

export function healthDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function validDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d, 12);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

const FATIGUE = new Set(["fatigue", "fatigue-mild", "fatigue-moderate", "fatigue-extreme", "physical-fatigue"]);
const CRAVINGS = new Set(["cravings", "sugar-cravings", "salt-cravings"]);

export function buildHealthEraData({
  dailyLogs,
  symptomLogs,
  checkIns,
  now = new Date(),
}: {
  dailyLogs: DailyLog[];
  symptomLogs: SymptomLog[];
  checkIns: DailyCheckIn[];
  now?: Date;
}): HealthEraData {
  const today = healthDateKey(now);
  const monthStart = `${today.slice(0, 7)}-01`;
  const eligible = dailyLogs.filter(log => validDateKey(log.date) && log.date <= today);
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const sleepDays = Array.from({ length: 7 }, (_, index): SleepDay => {
    const day = new Date(monday);
    day.setDate(day.getDate() + index);
    const date = healthDateKey(day);
    const log = [...eligible].reverse().find(entry =>
      entry.date === date && typeof entry.sleep === "number" &&
      Number.isFinite(entry.sleep) && entry.sleep >= 0 && entry.sleep <= 24
    );
    return { date, label: ["M", "T", "W", "T", "F", "S", "S"][index], hours: log?.sleep ?? null };
  });
  const hours = sleepDays.flatMap(day => day.hours === null ? [] : [day.hours]);

  // Count distinct co-occurring dates, never duplicated records or inferred symptoms.
  const symptomsByDay = new Map<string, Set<string>>();
  const record = (date: string, symptom: string) => {
    if (!validDateKey(date) || date < monthStart || date > today) return;
    const symptoms = symptomsByDay.get(date) ?? new Set<string>();
    symptoms.add(symptom);
    symptomsByDay.set(date, symptoms);
  };
  eligible.forEach(log => (log.symptoms ?? []).forEach(id => record(log.date, id)));
  const recordSymptom = (log: SymptomLog, date = log.date) => {
    const active = log.value === true || (
      typeof log.value === "number" && Number.isFinite(log.value) && log.value > 0
    );
    if (!active || log.severity === 0) return;
    record(date, log.symptomId);
  };
  symptomLogs.forEach(log => recordSymptom(log));
  checkIns.forEach(checkIn => (checkIn.symptoms ?? []).forEach(log => recordSymptom(log, checkIn.date)));
  const count = [...symptomsByDay.values()].filter(ids =>
    [...ids].some(id => FATIGUE.has(id)) && [...ids].some(id => CRAVINGS.has(id))
  ).length;
  const monthLabel = now.toLocaleDateString("en", { month: "long", year: "numeric" });
  const note = count > 0
    ? `Health pattern — ${monthLabel}: Fatigue + cravings showed up together on ${count} logged ${count === 1 ? "day" : "days"}. worth mentioning at your next check-up.`
    : "";
  const latestMood = [
    ...eligible.filter(log => Boolean(log.mood?.trim())).map(log => ({
      date: log.date, value: log.mood!.trim().replace(/[-_]/g, " "),
    })),
    ...checkIns.filter(checkIn => validDateKey(checkIn.date) && checkIn.date <= today &&
      typeof checkIn.overallMood === "number" && checkIn.overallMood >= 1 && checkIn.overallMood <= 5
    ).map(checkIn => ({
      date: checkIn.date,
      value: ["Very low", "Low", "Okay", "Good", "Great"][Math.round(checkIn.overallMood!) - 1],
    })),
  ].sort((a, b) => b.date.localeCompare(a.date))[0];

  return {
    sleep: {
      days: sleepDays,
      average: hours.length ? hours.reduce((sum, value) => sum + value, 0) / hours.length : null,
      goal: 7.5,
      loggedNights: hours.length,
    },
    pattern: {
      count,
      title: count
        ? `Fatigue + cravings showed up ${count}x this month`
        : "Your patterns are taking shape",
      note,
      monthLabel,
      noteSaved: Boolean(note && eligible.some(log => log.notes?.includes(note))),
    },
    mood: {
      value: latestMood ? latestMood.value.charAt(0).toUpperCase() + latestMood.value.slice(1) : null,
      detail: latestMood ? `Latest log · ${latestMood.date}` : "Your next check-in starts the story.",
    },
  };
}

/** Preserve every existing field and append only once to the existing notes model. */
export function appendHealthNote(existing: DailyLog | undefined, note: string, now = new Date()): DailyLog {
  const date = healthDateKey(now);
  if (existing && existing.date !== date) throw new Error("Health notes must merge into today's log.");
  if (!note.trim()) throw new Error("A health note cannot be empty.");
  const priorNotes = existing?.notes ?? "";
  return {
    ...(existing ?? {
      id: `health-note-${date}`,
      date,
      symptoms: [],
      createdAt: now.toISOString(),
    }),
    notes: priorNotes.includes(note) ? priorNotes : [priorNotes, note].filter(Boolean).join("\n\n"),
  };
}
