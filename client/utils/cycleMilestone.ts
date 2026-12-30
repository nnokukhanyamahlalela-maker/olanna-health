import type { DailyLog } from "../lib/storage";
import { countLoggedDays } from "./loggedDays";

/** Select the dashboard's notification milestone, preserving tier priority. */
export function calcMilestone(
  logs: DailyLog[],
  cycleCount: number,
): { label: string } | null {
  const uniqueDays = countLoggedDays(logs);
  if (cycleCount >= 3)  return { label: "3 cycles logged" };
  if (cycleCount >= 2)  return { label: "2 cycles logged" };
  if (uniqueDays >= 90) return { label: "90 days of data" };
  if (uniqueDays >= 60) return { label: "60 days of data" };
  if (cycleCount >= 1)  return { label: "1 cycle logged" };
  if (uniqueDays >= 28) return { label: "28 days tracked" };
  if (uniqueDays >= 14) return { label: "14 days tracked" };
  if (uniqueDays >= 7)  return { label: "7 days tracked" };
  if (uniqueDays >= 1)  return { label: "First log!" };
  return null;
}
