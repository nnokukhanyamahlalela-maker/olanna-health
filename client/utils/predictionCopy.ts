import { parseDateString } from "./dateUtils";
import type { CyclePrediction } from "@/types/cycle";

export const PREDICTION_NOTE =
  "Predictions are estimates based on your logged data and improve the more you track. They should not be used as a form of contraception.";

/** Keep date-only estimates on their local calendar dates, including across years. */
export function formatPredictionRange(from: string, to: string = from): string {
  const start = parseDateString(from);
  const end = parseDateString(to);
  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    ...(start.getFullYear() !== end.getFullYear() ? { year: "numeric" as const } : {}),
  };
  const first = start.toLocaleDateString("en-GB", options);
  return from === to ? `Around ${first}` : `${first} – ${end.toLocaleDateString("en-GB", options)}`;
}

export function estimatedCountdown(days: number): string {
  if (days < 0) return "The estimated date has passed";
  if (days === 0) return "May start around today";
  return `May start in about ${days} day${days === 1 ? "" : "s"}`;
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function calendarDay(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

/** Display the engine's fertile range; do not invent confidence bounds. */
export function fertileWindowDisplay(
  prediction: CyclePrediction | null,
  cycleLength: number,
  today = new Date(),
): { range: string; timing: string; active: boolean; passed: boolean } {
  if (!prediction || prediction.phaseRanges.length === 0) {
    return { range: "Not estimated", timing: "Add cycle details to estimate", active: false, passed: false };
  }
  if (prediction.isLate) {
    return { range: "Timing may vary", timing: "Keep logging to update estimates", active: false, passed: true };
  }
  const start = parseDateString(prediction.fertileWindowStart);
  const end = parseDateString(prediction.fertileWindowEnd);
  const passed = calendarDay(today) > calendarDay(end);
  if (passed) {
    start.setDate(start.getDate() + cycleLength);
    end.setDate(end.getDate() + cycleLength);
  }
  const active = calendarDay(today) >= calendarDay(start) && calendarDay(today) <= calendarDay(end);
  return {
    range: formatPredictionRange(dateKey(start), dateKey(end)),
    timing: active ? "May be active now" : estimatedCountdown(calendarDay(start) - calendarDay(today)),
    active,
    passed,
  };
}

/** A single dashboard line using existing estimates, never invented ranges. */
export function nextEstimatedEventLine(
  prediction: CyclePrediction | null,
  cycleLength: number,
  today = new Date(),
): string {
  if (!prediction || prediction.phaseRanges.length === 0) {
    return "Add cycle dates for estimates";
  }
  if (prediction.isLate) return "Estimated period timing may vary";
  const fertile = fertileWindowDisplay(prediction, cycleLength, today);
  if (!fertile.passed) return `Estimated fertile window: ${fertile.range}`;
  const dates = prediction.periodDates;
  return `Estimated next period: ${formatPredictionRange(
    dates[0] ?? prediction.nextPeriodStartDate,
    dates[dates.length - 1] ?? prediction.nextPeriodStartDate,
  )}`;
}
