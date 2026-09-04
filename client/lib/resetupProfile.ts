import type { UserProfile } from "./storage";

export function buildResetupProfile(params: {
  existingProfile: UserProfile | null;
  name: string;
  goals: string[];
  cycleLength: number;
  lastPeriodIso: string;
  hasPCOS: boolean;
  hasEndometriosis: boolean;
  generateId: () => string;
}): UserProfile {
  const { existingProfile, name, goals, cycleLength, lastPeriodIso, hasPCOS, hasEndometriosis, generateId } = params;
  return {
    ...existingProfile,
    id: existingProfile?.id ?? generateId(),
    name: name.trim() || "Friend",
    dateOfBirth: existingProfile?.dateOfBirth ?? "",
    cycleLength,
    periodLength: existingProfile?.periodLength ?? 5,
    lastPeriodStart: lastPeriodIso,
    healthGoals: goals,
    hasPCOS,
    hasEndometriosis,
    createdAt: existingProfile?.createdAt ?? new Date().toISOString(),
  };
}

export async function executeResetup(params: {
  profile: UserProfile;
  storageApi: { setUserProfile: (profile: UserProfile) => Promise<void> };
  saveCycleProfile: (profile: {
    userId: string;
    lastPeriodStartDate: string;
    averageCycleLength: number;
    averagePeriodLength: number;
  }) => Promise<unknown>;
  navigation: { replace: (screen: string) => void };
}): Promise<void> {
  const { profile, storageApi, saveCycleProfile, navigation } = params;
  await storageApi.setUserProfile(profile);
  await saveCycleProfile({
    userId: profile.id,
    lastPeriodStartDate: profile.lastPeriodStart,
    averageCycleLength: profile.cycleLength,
    averagePeriodLength: profile.periodLength,
  });
  navigation.replace("Main");
}