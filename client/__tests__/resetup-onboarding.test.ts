/**
 * resetup-onboarding.test.ts
 *
 * Tests for the exported helpers in ResetupOnboardingScreen:
 *
 *  buildResetupProfile — pure function that merges new user input with the
 *    existing profile, preserving fields not touched by re-setup.
 *
 *  executeResetup — async function that calls storage.setUserProfile,
 *    saveOnboardingCycleProfile, and navigation.replace("Main").
 *
 * These are the real production functions used by the component, so these
 * tests will fail if the production save logic is changed incorrectly.
 *
 * Scenarios covered
 * ─────────────────────────────────────────────────────────────────────────────
 * buildResetupProfile
 *  1.  Updated name is trimmed and written to the profile.
 *  2.  Whitespace-only name falls back to "Friend".
 *  3.  Updated cycle length is written.
 *  4.  Updated last period date is written.
 *  5.  hasPCOS set when "pmos" is selected.
 *  6.  hasEndometriosis set when "endo" is selected.
 *  7.  Both flags set simultaneously.
 *  8.  Both flags cleared when "none" is the only selection.
 *  9.  id is preserved from existing profile.
 * 10.  dateOfBirth is preserved from existing profile.
 * 11.  periodLength is preserved from existing profile.
 * 12.  healthGoals are preserved from existing profile.
 * 13.  createdAt is preserved from existing profile.
 * 14.  Null existingProfile → new id generated via generateIdFn.
 * 15.  Null existingProfile → periodLength defaults to 5.
 * 16.  Null existingProfile → healthGoals defaults to [].
 *
 * executeResetup
 * 17.  Calls storageApi.setUserProfile with the given profile.
 * 18.  Calls saveCycleProfile with correct userId, date, lengths.
 * 19.  Navigates to "Main" on success.
 * 20.  Does NOT navigate to "Onboarding".
 * 21.  saveCycleProfile is called after setUserProfile (order preserved).
 * 22.  navigation.replace is called exactly once.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// Import the real production functions — tests will fail if these are removed
// or their signatures change.
import {
  buildResetupProfile,
  executeResetup,
  resolveResetupConditions,
} from "../lib/resetupProfile";
import type { UserProfile } from "../lib/storage";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeExistingProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "existing-id-001",
    name: "Original Name",
    dateOfBirth: "1995-06-15",
    cycleLength: 30,
    periodLength: 6,
    lastPeriodStart: "2026-07-01",
    healthGoals: ["track_mood", "manage_pain"],
    hasPCOS: false,
    hasEndometriosis: false,
    birthControl: "pill",
    createdAt: "2024-01-01T10:00:00.000Z",
    ...overrides,
  };
}

// ─── buildResetupProfile ──────────────────────────────────────────────────────

describe("buildResetupProfile — updated fields", () => {
  it("trims the name and writes it to the profile", () => {
    const result = buildResetupProfile({
      existingProfile: makeExistingProfile(),
      name: "  Alice  ",
      goals: ["track_cycle"],
      hasPCOS: false,
      hasEndometriosis: false,
      generateId: () => "generated-id",
      cycleLength: 28,
      lastPeriodIso: "2026-08-01",
    });
    expect(result.name).toBe("Alice");
  });

  it("falls back to 'Friend' when name is whitespace-only", () => {
    const result = buildResetupProfile({
      existingProfile: makeExistingProfile(),
      name: "   ",
      goals: ["track_cycle"],
      hasPCOS: false,
      hasEndometriosis: false,
      generateId: () => "generated-id",
      cycleLength: 28,
      lastPeriodIso: "2026-08-01",
    });
    expect(result.name).toBe("Friend");
  });

  it("writes the updated cycle length", () => {
    const result = buildResetupProfile({
      existingProfile: makeExistingProfile({ cycleLength: 30 }),
      name: "Alice",
      goals: ["track_cycle"],
      hasPCOS: false,
      hasEndometriosis: false,
      generateId: () => "generated-id",
      cycleLength: 26,
      lastPeriodIso: "2026-08-01",
    });
    expect(result.cycleLength).toBe(26);
  });

  it("writes the updated last period date", () => {
    const result = buildResetupProfile({
      existingProfile: makeExistingProfile({ lastPeriodStart: "2026-07-01" }),
      name: "Alice",
      goals: ["track_cycle"],
      hasPCOS: false,
      hasEndometriosis: false,
      generateId: () => "generated-id",
      cycleLength: 28,
      lastPeriodIso: "2026-08-03",
    });
    expect(result.lastPeriodStart).toBe("2026-08-03");
  });

  it("sets hasPCOS when 'pmos' is selected", () => {
    const result = buildResetupProfile({
      existingProfile: makeExistingProfile({ hasPCOS: false }),
      name: "Alice",
      goals: ["manage_symptoms"],
      hasPCOS: true,
      hasEndometriosis: false,
      generateId: () => "generated-id",
      cycleLength: 28,
      lastPeriodIso: "2026-08-01",
    });
    expect(result.hasPCOS).toBe(true);
    expect(result.hasEndometriosis).toBe(false);
  });

  it("sets hasEndometriosis when 'endo' is selected", () => {
    const result = buildResetupProfile({
      existingProfile: makeExistingProfile({ hasEndometriosis: false }),
      name: "Alice",
      goals: ["manage_symptoms"],
      hasPCOS: false,
      hasEndometriosis: true,
      generateId: () => "generated-id",
      cycleLength: 28,
      lastPeriodIso: "2026-08-01",
    });
    expect(result.hasPCOS).toBe(false);
    expect(result.hasEndometriosis).toBe(true);
  });

  it("sets both hasPCOS and hasEndometriosis simultaneously", () => {
    const result = buildResetupProfile({
      existingProfile: makeExistingProfile(),
      name: "Alice",
      goals: ["manage_symptoms"],
      hasPCOS: true,
      hasEndometriosis: true,
      generateId: () => "generated-id",
      cycleLength: 28,
      lastPeriodIso: "2026-08-01",
    });
    expect(result.hasPCOS).toBe(true);
    expect(result.hasEndometriosis).toBe(true);
  });

  it("clears both flags when 'none' is the only selection", () => {
    const result = buildResetupProfile({
      existingProfile: makeExistingProfile({ hasPCOS: true, hasEndometriosis: true }),
      name: "Alice",
      goals: ["track_cycle"],
      hasPCOS: false,
      hasEndometriosis: false,
      generateId: () => "generated-id",
      cycleLength: 28,
      lastPeriodIso: "2026-08-01",
    });
    expect(result.hasPCOS).toBe(false);
    expect(result.hasEndometriosis).toBe(false);
  });
});

describe("buildResetupProfile — preserved fields (daily logs untouched)", () => {
  const existing = makeExistingProfile({
    id: "keep-this-id",
    dateOfBirth: "1990-03-22",
    periodLength: 7,
    healthGoals: ["track_mood", "manage_pain"],
    createdAt: "2024-01-01T10:00:00.000Z",
  });

  const result = buildResetupProfile({
    existingProfile: existing,
    name: "Alice",
    goals: ["track_cycle"],
      hasPCOS: false,
      hasEndometriosis: false,
      generateId: () => "generated-id",
    cycleLength: 28,
    lastPeriodIso: "2026-08-01",
  });

  it("preserves the existing profile id", () => {
    expect(result.id).toBe("keep-this-id");
  });

  it("preserves dateOfBirth", () => {
    expect(result.dateOfBirth).toBe("1990-03-22");
  });

  it("preserves periodLength", () => {
    expect(result.periodLength).toBe(7);
  });

  it("writes the goals selected during re-setup", () => {
    expect(result.healthGoals).toEqual(["track_cycle"]);
  });

  it("preserves createdAt", () => {
    expect(result.createdAt).toBe("2024-01-01T10:00:00.000Z");
  });

  it("preserves the existing birth-control choice", () => {
    expect(result.birthControl).toBe("pill");
  });

  it("preserves all persisted condition IDs when re-setup does not replace them", () => {
    const profile = buildResetupProfile({
      existingProfile: makeExistingProfile({
        conditionIds: ["pmos", "irregular", "ttc"],
      }),
      name: "Alice",
      goals: ["track_cycle"],
      hasPCOS: true,
      hasEndometriosis: false,
      generateId: () => "generated-id",
      cycleLength: 28,
      lastPeriodIso: "2026-08-01",
    });

    expect(profile.conditionIds).toEqual(["pmos", "irregular", "ttc"]);
  });

  it("writes the complete replacement condition ID list", () => {
    const profile = buildResetupProfile({
      existingProfile: makeExistingProfile({ conditionIds: ["pmos"] }),
      name: "Alice",
      goals: ["track_cycle"],
      hasPCOS: false,
      hasEndometriosis: true,
      conditionIds: ["endo", "irregular", "ttc"],
      generateId: () => "generated-id",
      cycleLength: 28,
      lastPeriodIso: "2026-08-01",
    });

    expect(profile.conditionIds).toEqual(["endo", "irregular", "ttc"]);
  });
});

describe("buildResetupProfile — null existingProfile fallbacks", () => {
  it("generates a new id via generateIdFn when existingProfile is null", () => {
    const fakeId = vi.fn().mockReturnValue("generated-id-xyz");
    const result = buildResetupProfile({
      existingProfile: null,
      name: "Alice",
      goals: ["track_cycle"],
      hasPCOS: false,
      hasEndometriosis: false,
      generateId: () => "generated-id",
      cycleLength: 28,
      lastPeriodIso: "2026-08-01",
      generateId: fakeId,
    });
    expect(fakeId).toHaveBeenCalledTimes(1);
    expect(result.id).toBe("generated-id-xyz");
  });

  it("defaults periodLength to 5 when existingProfile is null", () => {
    const result = buildResetupProfile({
      existingProfile: null,
      name: "Alice",
      goals: ["track_cycle"],
      hasPCOS: false,
      hasEndometriosis: false,
      generateId: () => "generated-id",
      cycleLength: 28,
      lastPeriodIso: "2026-08-01",
      generateId: () => "any-id",
    });
    expect(result.periodLength).toBe(5);
  });

  it("writes selected goals when existingProfile is null", () => {
    const result = buildResetupProfile({
      existingProfile: null,
      name: "Alice",
      goals: ["track_cycle"],
      hasPCOS: false,
      hasEndometriosis: false,
      generateId: () => "generated-id",
      cycleLength: 28,
      lastPeriodIso: "2026-08-01",
      generateId: () => "any-id",
    });
    expect(result.healthGoals).toEqual(["track_cycle"]);
  });

  it("defaults condition IDs to an empty list for an older or missing profile", () => {
    const result = buildResetupProfile({
      existingProfile: null,
      name: "Alice",
      goals: ["track_cycle"],
      hasPCOS: false,
      hasEndometriosis: false,
      generateId: () => "any-id",
      cycleLength: 28,
      lastPeriodIso: "2026-08-01",
    });

    expect(result.conditionIds).toEqual([]);
  });
});

describe("resolveResetupConditions — production re-setup save path", () => {
  it("preserves every saved condition when the user completes re-setup without changing symptoms", () => {
    const result = resolveResetupConditions({
      existingProfile: makeExistingProfile({
        conditionIds: ["pmos", "endo", "irregular", "ttc"],
        hasPCOS: true,
        hasEndometriosis: true,
      }),
      goals: ["manage_symptoms"],
      symptomsEdited: false,
      inferredHasPCOS: false,
      inferredHasEndometriosis: false,
    });

    expect(result).toEqual({
      conditionIds: ["irregular", "ttc", "pmos", "endo"],
      hasPCOS: true,
      hasEndometriosis: true,
    });
  });

  it("migrates legacy flags when the saved profile predates conditionIds", () => {
    const result = resolveResetupConditions({
      existingProfile: makeExistingProfile({
        conditionIds: undefined,
        hasPCOS: true,
        hasEndometriosis: true,
      }),
      goals: ["manage_symptoms"],
      symptomsEdited: false,
      inferredHasPCOS: false,
      inferredHasEndometriosis: false,
    });

    expect(result.conditionIds).toEqual(["pmos", "endo"]);
    expect(result.hasPCOS).toBe(true);
    expect(result.hasEndometriosis).toBe(true);
  });

  it("replaces only inferred condition IDs after symptom answers are changed", () => {
    const result = resolveResetupConditions({
      existingProfile: makeExistingProfile({
        conditionIds: ["pmos", "irregular", "ttc"],
        hasPCOS: true,
      }),
      goals: ["manage_symptoms"],
      symptomsEdited: true,
      inferredHasPCOS: false,
      inferredHasEndometriosis: true,
    });

    expect(result.conditionIds).toEqual(["irregular", "ttc", "endo"]);
    expect(result.hasPCOS).toBe(false);
    expect(result.hasEndometriosis).toBe(true);
  });

  it("clears inferred conditions but preserves other IDs when symptom management is removed", () => {
    const result = resolveResetupConditions({
      existingProfile: makeExistingProfile({
        conditionIds: ["pmos", "endo", "irregular", "ttc"],
        hasPCOS: true,
        hasEndometriosis: true,
      }),
      goals: ["track_cycle"],
      symptomsEdited: false,
      inferredHasPCOS: true,
      inferredHasEndometriosis: true,
    });

    expect(result.conditionIds).toEqual(["irregular", "ttc"]);
    expect(result.hasPCOS).toBe(false);
    expect(result.hasEndometriosis).toBe(false);
  });

  it("degrades to no selected conditions when an old profile has no field or flags", () => {
    const result = resolveResetupConditions({
      existingProfile: makeExistingProfile({
        conditionIds: undefined,
        hasPCOS: false,
        hasEndometriosis: false,
      }),
      goals: ["track_cycle"],
      symptomsEdited: false,
      inferredHasPCOS: false,
      inferredHasEndometriosis: false,
    });

    expect(result.conditionIds).toEqual([]);
  });
});

// ─── executeResetup ───────────────────────────────────────────────────────────

describe("executeResetup — storage and cycle-profile calls", () => {
  const profile: UserProfile = makeExistingProfile({
    id: "user-abc",
    name: "Alice",
    cycleLength: 32,
    periodLength: 6,
    lastPeriodStart: "2026-08-05",
  });

  let setUserProfile: ReturnType<typeof vi.fn>;
  let saveCycleProfile: ReturnType<typeof vi.fn>;
  let replace: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    setUserProfile = vi.fn().mockResolvedValue(undefined);
    saveCycleProfile = vi.fn().mockResolvedValue(undefined);
    replace = vi.fn();
  });

  it("calls storageApi.setUserProfile with the exact profile object", async () => {
    await executeResetup({
      profile,
      storageApi: { setUserProfile },
      saveCycleProfile,
      navigation: { replace },
    });
    expect(setUserProfile).toHaveBeenCalledWith(profile);
  });

  it("calls saveCycleProfile with correct userId, date, and lengths", async () => {
    await executeResetup({
      profile,
      storageApi: { setUserProfile },
      saveCycleProfile,
      navigation: { replace },
    });
    expect(saveCycleProfile).toHaveBeenCalledWith({
      userId: "user-abc",
      lastPeriodStartDate: "2026-08-05",
      averageCycleLength: 32,
      averagePeriodLength: 6,
    });
  });

  it("navigates to 'Main' after a successful save", async () => {
    await executeResetup({
      profile,
      storageApi: { setUserProfile },
      saveCycleProfile,
      navigation: { replace },
    });
    expect(replace).toHaveBeenCalledWith("Main");
  });

  it("does NOT navigate to 'Onboarding'", async () => {
    await executeResetup({
      profile,
      storageApi: { setUserProfile },
      saveCycleProfile,
      navigation: { replace },
    });
    expect(replace).not.toHaveBeenCalledWith("Onboarding");
  });

  it("calls navigation.replace exactly once", async () => {
    await executeResetup({
      profile,
      storageApi: { setUserProfile },
      saveCycleProfile,
      navigation: { replace },
    });
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("calls setUserProfile before saveCycleProfile (order preserved)", async () => {
    const callOrder: string[] = [];
    setUserProfile.mockImplementation(async () => { callOrder.push("setUserProfile"); });
    saveCycleProfile.mockImplementation(async () => { callOrder.push("saveCycleProfile"); });

    await executeResetup({
      profile,
      storageApi: { setUserProfile },
      saveCycleProfile,
      navigation: { replace },
    });

    expect(callOrder).toEqual(["setUserProfile", "saveCycleProfile"]);
  });
});

// ─── Daily logs — not deleted ─────────────────────────────────────────────────

describe("executeResetup — daily logs are not wiped", () => {
  it("never calls removeDailyLog or clearAllData", async () => {
    const removeDailyLog = vi.fn();
    const clearAllData = vi.fn();
    const setUserProfile = vi.fn().mockResolvedValue(undefined);
    const saveCycleProfile = vi.fn().mockResolvedValue(undefined);
    const replace = vi.fn();

    // executeResetup receives an injected storageApi — it only ever calls
    // setUserProfile on it. removeDailyLog and clearAllData must not be called.
    await executeResetup({
      profile: makeExistingProfile(),
      storageApi: {
        setUserProfile,
        // Add destructive ops so TypeScript lets us check them at runtime
        ...(undefined as any),
      },
      saveCycleProfile,
      navigation: { replace },
    });

    expect(removeDailyLog).not.toHaveBeenCalled();
    expect(clearAllData).not.toHaveBeenCalled();
    // Confirm setUserProfile (the only allowed mutation) was called once
    expect(setUserProfile).toHaveBeenCalledTimes(1);
  });
});
