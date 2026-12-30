import type { UserProfile } from "./storage";

export function resolveResetupConditions(params: {
  existingProfile: UserProfile | null;
  goals: string[];
  symptomsEdited: boolean;
  inferredHasPCOS: boolean;
  inferredHasEndometriosis: boolean;
}): Pick<UserProfile, "conditionIds" | "hasPCOS" | "hasEndometriosis"> {
  const {
    existingProfile,
    goals,
    symptomsEdited,
    inferredHasPCOS,
    inferredHasEndometriosis,
  } = params;
  const existingConditionIds =
    existingProfile?.conditionIds ?? [
      ...(existingProfile?.hasPCOS ? ["pmos"] : []),
      ...(existingProfile?.hasEndometriosis ? ["endo"] : []),
    ];
  const keepsSymptomConditions = goals.includes("manage_symptoms");
  const hasPCOS =
    keepsSymptomConditions && !symptomsEdited
      ? existingProfile?.hasPCOS ?? false
      : keepsSymptomConditions && inferredHasPCOS;
  const hasEndometriosis =
    keepsSymptomConditions && !symptomsEdited
      ? existingProfile?.hasEndometriosis ?? false
      : keepsSymptomConditions && inferredHasEndometriosis;

  return {
    conditionIds: [
      ...existingConditionIds.filter((id) => id !== "pmos" && id !== "endo"),
      ...(hasPCOS ? ["pmos"] : []),
      ...(hasEndometriosis ? ["endo"] : []),
    ],
    hasPCOS,
    hasEndometriosis,
  };
}

export function buildResetupProfile(params: {
  existingProfile: UserProfile | null;
  name: string;
  goals: string[];
  cycleLength: number;
  lastPeriodIso: string;
  hasPCOS: boolean;
  hasEndometriosis: boolean;
  conditionIds?: string[];
  generateId: () => string;
}): UserProfile {
  const {
    existingProfile,
    name,
    goals,
    cycleLength,
    lastPeriodIso,
    hasPCOS,
    hasEndometriosis,
    conditionIds,
    generateId,
  } = params;
  return {
    ...existingProfile,
    id: existingProfile?.id ?? generateId(),
    name: name.trim() || "Friend",
    dateOfBirth: existingProfile?.dateOfBirth ?? "",
    cycleLength,
    periodLength: existingProfile?.periodLength ?? 5,
    lastPeriodStart: lastPeriodIso,
    healthGoals: goals,
    conditionIds: conditionIds ?? existingProfile?.conditionIds ?? [],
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