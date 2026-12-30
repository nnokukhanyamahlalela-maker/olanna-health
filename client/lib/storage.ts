import AsyncStorage from "@react-native-async-storage/async-storage";
import { secureStorage } from "./secureStorage";
import { clearAllNudgeState } from "./lannaNudgeStorage";
import { getPhaseForDay } from "@/constants/phaseConfig";
import { generateCyclePrediction } from "@/services/cycleCalculator";
import { invalidateCycleProfileCache } from "@/services/cycleProfileService";
import {
  getEffectiveLastPeriodStart,
} from "@/utils/cycleUtils";
import type { CyclePrediction, CycleProfile } from "@/types/cycle";
import { toInternalPhase } from "@/types/cycle";
import { parseDateString } from "@/utils/dateUtils";
import { DASHBOARD_INSIGHTS_EXPANDED_KEY } from "./insightPreferences";

const STORAGE_KEYS = {
  USER_PROFILE: "@olanna_user_profile",
  CYCLE_DATA: "@olanna_cycle_data",
  DAILY_LOGS: "@olanna_daily_logs",
  HEALTH_GOALS: "@olanna_health_goals",
  SCREENINGS: "@olanna_screenings",
  ONBOARDING_COMPLETE: "@olanna_onboarding_complete",
  PREFERENCES: "@olanna_preferences",
  DASHBOARD_INSIGHTS: DASHBOARD_INSIGHTS_EXPANDED_KEY,
};

export interface UserProfile {
  id: string;
  name: string;
  dateOfBirth: string;
  cycleLength: number;
  periodLength: number;
  lastPeriodStart: string;
  healthGoals: string[];
  conditionIds?: string[];
  hasPCOS: boolean;
  hasEndometriosis: boolean;
  birthControl?: string; // e.g. "none" | "pill" | "iud-hormonal" | "iud-copper" | "implant" | "injection" | "ring" | "patch" | "condom" | "other"
  createdAt: string;
}

export interface DailyLog {
  id: string;
  date: string;
  flow?: "spotting" | "light" | "medium" | "heavy";
  symptoms: string[];
  mood?: string;
  energy?: number;
  sleep?: number;
  notes?: string;
  temperature?: number;
  weight?: number;
  sexualActivity?: boolean;
  createdAt: string;
}

export interface CycleData {
  currentDay: number;
  cycleLength: number;
  periodLength: number;
  lastPeriodStart: string;
  nextPeriodStart: string;
  ovulationDate: string;
  fertileWindowStart: string;
  fertileWindowEnd: string;
  phase: "menstrual" | "follicular" | "ovulation" | "luteal" | "late";
  cycles: {
    startDate: string;
    endDate: string;
    length: number;
  }[];
}

export interface Screening {
  id: string;
  type: "pap_smear" | "hpv_test" | "sti_screening" | "mammogram" | "general_checkup";
  lastDate?: string;
  nextDueDate: string;
  reminderEnabled: boolean;
  notes?: string;
}

export const storage = {
  async getUserProfile(): Promise<UserProfile | null> {
    return secureStorage.getUserProfile();
  },

  async setUserProfile(profile: UserProfile): Promise<void> {
    await secureStorage.setUserProfile(profile);
    // Invalidate the cycle profile cache so the next getCycleProfile() call
    // re-hydrates from storage with the updated profile data
    invalidateCycleProfileCache();
  },

  async getCycleData(): Promise<CycleData | null> {
    return secureStorage.getCycleData();
  },

  async setCycleData(cycleData: CycleData): Promise<void> {
    await secureStorage.setCycleData(cycleData);
    try {
      const { pushCycleSnapshot } = require("./partnerSync");
      pushCycleSnapshot();
    } catch {}
  },

  async getDailyLogs(): Promise<DailyLog[]> {
    return secureStorage.getDailyLogs();
  },

  async addDailyLog(log: DailyLog): Promise<void> {
    await secureStorage.addDailyLog(log);
    // Invalidate cache so hooks re-read fresh data including new logs,
    // which may change the effective period start date
    invalidateCycleProfileCache();
  },

  async removeDailyLog(date: string): Promise<void> {
    await secureStorage.removeDailyLog(date);
    // Invalidate cache so hooks recalculate with updated log set
    invalidateCycleProfileCache();
  },

  async getScreenings(): Promise<Screening[]> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.SCREENINGS);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  },

  async setScreenings(screenings: Screening[]): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.SCREENINGS, JSON.stringify(screenings));
  },

  async isOnboardingComplete(): Promise<boolean> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING_COMPLETE);
      return data === "true";
    } catch {
      return false;
    }
  },

  async setOnboardingComplete(complete: boolean): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING_COMPLETE, complete ? "true" : "false");
  },

  async clearAllData(): Promise<void> {
    await secureStorage.clearAllSecureData();
    await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS));
    await clearAllNudgeState();
    invalidateCycleProfileCache();
  },

  async getPreference(key: string): Promise<string | null> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.PREFERENCES);
      const prefs = data ? JSON.parse(data) : {};
      return prefs[key] ?? null;
    } catch {
      return null;
    }
  },

  async setPreference(key: string, value: string): Promise<void> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.PREFERENCES);
      const prefs = data ? JSON.parse(data) : {};
      prefs[key] = value;
      await AsyncStorage.setItem(STORAGE_KEYS.PREFERENCES, JSON.stringify(prefs));
    } catch {
      console.error("Failed to save preference");
    }
  },
};

export function calculateCycleData(profile: UserProfile): CycleData {
  const lastPeriodStart = parseDateString(profile.lastPeriodStart);
  const today = new Date();
  const daysSinceLastPeriod = Math.floor(
    (today.getTime() - lastPeriodStart.getTime()) / (1000 * 60 * 60 * 24)
  );
  const currentDay = (daysSinceLastPeriod % profile.cycleLength) + 1;

  const nextPeriodStart = new Date(lastPeriodStart);
  nextPeriodStart.setDate(nextPeriodStart.getDate() + profile.cycleLength);
  while (nextPeriodStart < today) {
    nextPeriodStart.setDate(nextPeriodStart.getDate() + profile.cycleLength);
  }

  const ovulationDate = new Date(nextPeriodStart);
  ovulationDate.setDate(ovulationDate.getDate() - 14);

  const fertileWindowStart = new Date(ovulationDate);
  fertileWindowStart.setDate(fertileWindowStart.getDate() - 5);

  const fertileWindowEnd = new Date(ovulationDate);
  fertileWindowEnd.setDate(fertileWindowEnd.getDate() + 1);

  const phase = getPhaseForDay(currentDay, profile.cycleLength, profile.periodLength) as CycleData["phase"];

  return {
    currentDay,
    cycleLength: profile.cycleLength,
    periodLength: profile.periodLength,
    lastPeriodStart: profile.lastPeriodStart,
    nextPeriodStart: `${nextPeriodStart.getFullYear()}-${String(nextPeriodStart.getMonth() + 1).padStart(2, "0")}-${String(nextPeriodStart.getDate()).padStart(2, "0")}`,
    ovulationDate: `${ovulationDate.getFullYear()}-${String(ovulationDate.getMonth() + 1).padStart(2, "0")}-${String(ovulationDate.getDate()).padStart(2, "0")}`,
    fertileWindowStart: `${fertileWindowStart.getFullYear()}-${String(fertileWindowStart.getMonth() + 1).padStart(2, "0")}-${String(fertileWindowStart.getDate()).padStart(2, "0")}`,
    fertileWindowEnd: `${fertileWindowEnd.getFullYear()}-${String(fertileWindowEnd.getMonth() + 1).padStart(2, "0")}-${String(fertileWindowEnd.getDate()).padStart(2, "0")}`,
    phase,
    cycles: [],
  };
}

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

/**
 * Compute full cycle data from profile + daily logs.
 * Delegates to the cycle service for all calculations.
 */
function userProfileToCycleProfile(p: UserProfile): CycleProfile {
  return {
    userId: p.id,
    lastPeriodStartDate: p.lastPeriodStart,
    averageCycleLength: p.cycleLength,
    averagePeriodLength: p.periodLength,
    updatedAt: p.createdAt,
  };
}

export function calculateCycleDataWithLogs(
  profile: UserProfile,
  dailyLogs: DailyLog[]
): CycleData {
  const cp = userProfileToCycleProfile(profile);
  const effectiveStart = getEffectiveLastPeriodStart(cp, dailyLogs);
  const prediction = generateCyclePrediction({
    profile: cp,
    effectiveLastPeriodStartDate: effectiveStart,
  });
  return cyclePredictionToCycleData(prediction, profile, effectiveStart);
}

function cyclePredictionToCycleData(
  p: CyclePrediction,
  profile: UserProfile,
  effectiveStart: string,
): CycleData {
  const internalPhase = p.isLate
    ? ("late" as const)
    : toInternalPhase(p.currentPhase);
  return {
    currentDay: p.isLate ? p.rawCycleDay : p.currentCycleDay,
    cycleLength: profile.cycleLength,
    periodLength: profile.periodLength,
    lastPeriodStart: effectiveStart,
    nextPeriodStart: p.nextPeriodStartDate,
    ovulationDate: p.ovulationDate,
    fertileWindowStart: p.fertileWindowStart,
    fertileWindowEnd: p.fertileWindowEnd,
    phase: internalPhase,
    cycles: [],
  };
}

export function detectPeriodStart(
  dateKey: string,
  dailyLogs: DailyLog[],
  currentLastPeriodStart?: string
): boolean {
  const current = dailyLogs.find((l) => l.date === dateKey);
  if (!current || !current.flow) return false;

  const logsWithFlow = dailyLogs
    .filter((l) => l.flow && l.date < dateKey)
    .sort((a, b) => b.date.localeCompare(a.date));

  if (logsWithFlow.length === 0) return true;

  const mostRecentFlowDate = logsWithFlow[0].date;
  const recent = parseDateString(mostRecentFlowDate);
  const current_ = parseDateString(dateKey);
  const gapDays = Math.round(
    (current_.getTime() - recent.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (gapDays <= 1) return false;

  if (currentLastPeriodStart && dateKey <= currentLastPeriodStart) return false;

  return true;
}
