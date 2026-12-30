interface LoggedDayEntry {
  date: string;
  flow?: string | null;
  mood?: string | null;
  symptoms?: readonly string[] | null;
}

const hasValue = (value: unknown): boolean =>
  typeof value === "string" && value.trim().length > 0;

/** Count calendar dates with at least one flow, mood or symptom entry, once each. */
export function countLoggedDays(logs: readonly LoggedDayEntry[]): number {
  const dates = new Set<string>();
  for (const log of logs) {
    const hasEntry = hasValue(log.flow) || hasValue(log.mood) ||
      (Array.isArray(log.symptoms) && log.symptoms.some(hasValue));
    if (!hasEntry || typeof log.date !== "string") continue;
    const date = log.date.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) dates.add(date);
  }
  return dates.size;
}

export const LOGGED_DAYS_NOTE = "Days you've logged your flow, mood or symptoms.";
