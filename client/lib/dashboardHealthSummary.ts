import type { DailyLog, Screening } from "@/lib/storage";
import type { Phase } from "@/constants/phaseConfig";
import type { DailyCheckIn, SymptomLog } from "@/lib/symptomSchema";
import { localDateString } from "@/lib/quickLogHelpers";
import { parseDateString } from "@/utils/dateUtils";

export type DashboardSummaryCell = {
  label: string;
  value: string;
  detail?: string;
  accent?: string;
};

export type DashboardHealthSummary = {
  cells: DashboardSummaryCell[];
  highlightLabel: string;
  highlightValue: string;
};

type DashboardHealthSummaryInput = {
  hasCycleDate: boolean;
  cycleAvailable: boolean;
  cycleLoading: boolean;
  currentDay: number;
  phase: Phase;
  dailyLogs: DailyLog[];
  symptomLogs: SymptomLog[];
  checkIns: DailyCheckIn[];
  screenings: Screening[];
  now?: Date;
};

const MOOD_LABELS: Record<string, string> = {
  happy: "Happy",
  calm: "Calm",
  anxious: "Anxious",
  sad: "Sad",
  irritable: "Irritable",
  energetic: "Energetic",
};

const ENERGY_LABELS: Record<number, string> = {
  1: "Very low",
  2: "Low",
  3: "Medium",
  4: "High",
  5: "Very high",
};

const PHASE_LABELS: Record<Phase, string> = {
  menstrual: "Menstrual",
  follicular: "Follicular",
  ovulation: "Ovulatory",
  luteal: "Luteal",
  late: "Luteal",
};

const SCREENING_LABELS: Record<Screening["type"], string> = {
  pap_smear: "Pap smear",
  hpv_test: "HPV test",
  sti_screening: "STI screening",
  mammogram: "Mammogram",
  general_checkup: "General check-up",
};

const OMIT_SYMPTOMS = new Set(["pain-none", "flow-light", "flow-medium", "flow-heavy", "spotting"]);

function toDayKey(date: Date): string {
  return localDateString(date);
}

function dayDifference(from: string, to: string): number | null {
  const matchFrom = /^(\d{4})-(\d{2})-(\d{2})$/.exec(from);
  const matchTo = /^(\d{4})-(\d{2})-(\d{2})$/.exec(to);
  if (!matchFrom || !matchTo) return null;
  const fromTime = Date.UTC(Number(matchFrom[1]), Number(matchFrom[2]) - 1, Number(matchFrom[3]));
  const toTime = Date.UTC(Number(matchTo[1]), Number(matchTo[2]) - 1, Number(matchTo[3]));
  for (const [match, time] of [[matchFrom, fromTime], [matchTo, toTime]] as const) {
    const date = new Date(time);
    if (date.getUTCFullYear() !== Number(match[1]) ||
        date.getUTCMonth() + 1 !== Number(match[2]) ||
        date.getUTCDate() !== Number(match[3])) return null;
  }
  return Math.round((toTime - fromTime) / 86_400_000);
}

function displaySymptom(id: string): string {
  const known: Record<string, string> = {
    cramps: "Cramps",
    bloating: "Bloating",
    fatigue: "Fatigue",
    headache: "Headache",
    migraine: "Migraine",
    nausea: "Nausea",
    anxious: "Anxiety",
    irritable: "Irritability",
    "low-mood": "Low mood",
    "deep-pelvic-pain": "Pelvic pain",
    "lower-back-pain": "Lower back pain",
    "breast-tenderness": "Breast tenderness",
    "pain-bowel-movement": "Bowel pain",
    "irregular-bleeding": "Irregular bleeding",
    "cm-eggwhite": "Egg-white discharge",
  };
  return known[id] ?? id.replace(/[-_]/g, " ").replace(/\b\w/g, letter => letter.toUpperCase());
}

function mostRecentSymptoms(
  dailyLogs: DailyLog[],
  symptomLogs: SymptomLog[],
  checkIns: DailyCheckIn[],
  today: string,
): { name: string; days: number } | null {
  const start = parseDateString(today);
  start.setDate(start.getDate() - 6);
  const startKey = toDayKey(start);
  const symptomDays = new Map<string, Set<string>>();

  const add = (date: string, symptomId: string) => {
    const day = date.slice(0, 10);
    if (day < startKey || day > today || !symptomId || OMIT_SYMPTOMS.has(symptomId)) return;
    const days = symptomDays.get(symptomId) ?? new Set<string>();
    days.add(day);
    symptomDays.set(symptomId, days);
  };

  dailyLogs.forEach(log => (log.symptoms ?? []).forEach(id => add(log.date, id)));
  symptomLogs.forEach(log => {
    if (log.value !== false && log.value !== 0) add(log.date, log.symptomId);
  });
  checkIns.forEach(checkIn =>
    (checkIn.symptoms ?? []).forEach(log => {
      if (log.value !== false && log.value !== 0) add(checkIn.date, log.symptomId);
    }),
  );

  const top = [...symptomDays.entries()]
    .map(([id, days]) => ({ id, days: days.size }))
    .sort((a, b) => b.days - a.days || a.id.localeCompare(b.id))[0];
  return top ? { name: displaySymptom(top.id), days: top.days } : null;
}

function latestMoodEnergy(logs: DailyLog[], today: string): {
  value: string;
  detail: string;
} {
  const sorted = logs
    .filter(log => log.date.slice(0, 10) <= today)
    .sort((a, b) => b.date.localeCompare(a.date));
  const moodLog = sorted.find(log => Boolean(log.mood));
  const energyLog = sorted.find(log => typeof log.energy === "number" && log.energy > 0);
  if (!moodLog && !energyLog) return { value: "No logs yet", detail: "Mood or energy" };

  const mood = moodLog?.mood
    ? (MOOD_LABELS[moodLog.mood] ?? displaySymptom(moodLog.mood))
    : null;
  const energy = typeof energyLog?.energy === "number"
    ? ENERGY_LABELS[energyLog.energy]
    : null;
  const parts = [mood, energy].filter(Boolean);
  const entryDates = [moodLog?.date, energyLog?.date].filter(Boolean) as string[];
  const latestDate = entryDates.sort((a, b) => b.localeCompare(a))[0];
  const daysAgo = latestDate ? dayDifference(latestDate.slice(0, 10), today) : null;
  const differentDates = moodLog && energyLog &&
    moodLog.date.slice(0, 10) !== energyLog.date.slice(0, 10);
  return {
    value: parts.join(" · ") || "No logs yet",
    detail: differentDates
      ? "Latest entries · different days"
      : daysAgo === 0
        ? "Latest entry today"
        : daysAgo !== null && daysAgo > 0
          ? `Latest entry ${daysAgo}d ago`
          : "Latest entry",
  };
}

function screeningSummary(
  screenings: Screening[],
  today: string,
): { value: string; detail: string; dueCount: number; nextDays: number | null } {
  const upcoming = screenings
    .map(screening => ({
      screening,
      days: dayDifference(today, screening.nextDueDate),
    }))
    .filter((item): item is { screening: Screening; days: number } => item.days !== null)
    .sort((a, b) => a.days - b.days);

  if (upcoming.length === 0) {
    return screenings.length
      ? { value: `${screenings.length} saved`, detail: "Check saved due dates", dueCount: 0, nextDays: null }
      : { value: "Not added", detail: "Screening dates", dueCount: 0, nextDays: null };
  }

  const dueCount = upcoming.filter(item => item.days <= 0).length;
  const next = upcoming[0];
  const value = next.days < 0
    ? `${dueCount} due`
    : next.days === 0
      ? "Due today"
      : `In ${next.days} days`;
  const date = parseDateString(next.screening.nextDueDate).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "short",
  });
  return {
    value,
    detail: `${SCREENING_LABELS[next.screening.type] ?? "Screening"} · ${date}`,
    dueCount,
    nextDays: next.days,
  };
}

export function buildDashboardHealthSummary({
  hasCycleDate,
  cycleAvailable,
  cycleLoading,
  currentDay,
  phase,
  dailyLogs,
  symptomLogs,
  checkIns,
  screenings,
  now = new Date(),
}: DashboardHealthSummaryInput): DashboardHealthSummary {
  const today = localDateString(now);
  const recentSymptom = mostRecentSymptoms(dailyLogs, symptomLogs, checkIns, today);
  const moodEnergy = latestMoodEnergy(dailyLogs, today);
  const screening = screeningSummary(screenings, today);
  const cycleValue = !hasCycleDate
    ? "Add dates"
    : cycleAvailable
      ? `Day ${currentDay}`
      : cycleLoading
        ? "Updating"
        : "Unavailable";
  const cycleDetail = !hasCycleDate
    ? "Personalise your cycle"
    : cycleAvailable
      ? `${PHASE_LABELS[phase]} phase`
      : cycleLoading
        ? "Cycle estimate loading"
        : "Cycle estimate unavailable";

  const todayLog = dailyLogs.find(log => log.date.slice(0, 10) === today);
  const todayMood = todayLog?.mood ? MOOD_LABELS[todayLog.mood] ?? displaySymptom(todayLog.mood) : null;
  const todayEnergy = typeof todayLog?.energy === "number" ? ENERGY_LABELS[todayLog.energy] : null;

  let highlightLabel = "Today's cycle";
  let highlightValue = hasCycleDate && cycleAvailable
    ? `${PHASE_LABELS[phase]} · Day ${currentDay}`
    : hasCycleDate
      ? cycleLoading
        ? "Updating your cycle estimate"
        : "Cycle estimate unavailable"
      : "Your health at a glance";
  if (todayMood || todayEnergy) {
    highlightLabel = "Today's update";
    highlightValue = [todayMood, todayEnergy].filter(Boolean).join(" · ");
  } else if (recentSymptom) {
    highlightLabel = "Recently logged";
    highlightValue = `${recentSymptom.name} · ${recentSymptom.days} ${recentSymptom.days === 1 ? "day" : "days"}`;
  } else if (screening.dueCount > 0 || screening.nextDays === 0) {
    highlightLabel = "Screening reminder";
    highlightValue = screening.value;
  }

  return {
    cells: [
      {
        label: cycleDetail,
        value: cycleValue,
        detail: !hasCycleDate
          ? "Cycle dates not set"
          : cycleAvailable
            ? "Based on your saved dates"
            : cycleLoading
              ? "Cycle estimate loading"
              : "Cycle estimate unavailable",
        accent: "#0F6E56",
      },
      {
        label: "Mood & energy",
        value: moodEnergy.value,
        detail: moodEnergy.detail,
        accent: "#26215C",
      },
      {
        label: "Last 7 days",
        value: recentSymptom?.name ?? "No recent logs",
        detail: recentSymptom ? `${recentSymptom.days} ${recentSymptom.days === 1 ? "day logged" : "days logged"}` : "Symptoms",
        accent: "#D85A30",
      },
      {
        label: "Health screenings",
        value: screening.value,
        detail: screening.detail,
        accent: screening.dueCount > 0 ? "#D85A30" : "#26215C",
      },
    ],
    highlightLabel,
    highlightValue,
  };
}
