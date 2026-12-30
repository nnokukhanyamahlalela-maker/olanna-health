import type { CyclePhase, CyclePrediction } from "@/types/cycle";
import { parseDateString } from "./dateUtils";

type MainPhase = "menstrual" | "follicular" | "ovulation" | "luteal";

export const CYCLE_PHASE_CONTENT: Record<MainPhase, { phaseName: string; explanation: string }> = {
  menstrual: {
    phaseName: "Menstrual",
    explanation: "This is the period phase, when the lining of your womb leaves your body as bleeding. You may notice cramps or feel more tired, so take things at your own pace.",
  },
  follicular: {
    phaseName: "Follicular",
    explanation: "Your body is getting an egg ready to be released, and the lining of your womb starts to build up again. You may notice your energy picking up.",
  },
  ovulation: {
    phaseName: "Ovulation",
    explanation: "This is the phase when an egg may be released from an ovary. Some people notice more slippery discharge or a small twinge, while others notice no change.",
  },
  luteal: {
    phaseName: "Luteal",
    explanation: "After ovulation, your body gets ready for a possible pregnancy or your next period. You may feel more tired or notice bloating and mood changes.",
  },
};

const PHASE_KEYS: Record<CyclePhase, MainPhase> = {
  Menstrual: "menstrual",
  Follicular: "follicular",
  Ovulatory: "ovulation",
  Luteal: "luteal",
  "Late Luteal": "luteal",
};

/** Map local calendar dates to whole days, without elapsed-time or DST rounding. */
function calendarDay(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

export function getCyclePhaseDetails(prediction: CyclePrediction | null, today = new Date()) {
  if (!prediction || !prediction.phaseRanges.length) return null;
  const phase = PHASE_KEYS[prediction.currentPhase];
  const days = calendarDay(parseDateString(prediction.nextPeriodStartDate)) - calendarDay(today);
  const next = prediction.isLate || days < 0
    ? "Your estimated period date has passed. Timing can vary; keep logging to update your estimates."
    : !Number.isFinite(days)
      ? "Your next period estimate is not available yet."
      : days === 0
        ? "Your next period is estimated around today."
        : `Your next period is estimated in about ${days} day${days === 1 ? "" : "s"}.`;
  return {
    day: prediction.isLate ? prediction.rawCycleDay : prediction.currentCycleDay,
    phase,
    ...CYCLE_PHASE_CONTENT[phase],
    next,
  };
}
