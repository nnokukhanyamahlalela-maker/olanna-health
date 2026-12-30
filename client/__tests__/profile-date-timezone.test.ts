import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// Execute the actual production callbacks without importing native UI modules.
// AST extraction includes each whole function body, so a parsing regression at
// either call site (not just in the shared utility) is exercised by these tests.
function productionFunction(file: string, name: string): string {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  let expression: string | undefined;
  function visit(node: ts.Node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === name) {
      expression = node.initializer?.getText(source);
    } else if (ts.isFunctionDeclaration(node) && node.name?.text === name) {
      expression = node.getText(source).replace(/^export\s+/, "");
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  if (!expression)
    throw new Error(`Missing production function: ${file}:${name}`);
  return ts.transpileModule(`const extracted = ${expression};`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
}

const screen = "client/screens/EditProfileScreen.tsx";
const functions = {
  loadProfile: productionFunction(screen, "loadProfile"),
  handleSave: productionFunction(screen, "handleSave"),
  formatDate: productionFunction(screen, "formatDate"),
  calculateCycleData: productionFunction(
    "client/lib/storage.ts",
    "calculateCycleData",
  ),
};

function runInUtcMinusFive(assertions: string, mutations: string = "") {
  const script = `
    const assert = require("node:assert/strict");
    const vm = require("node:vm");
    const { parseDateString } = require(${JSON.stringify(path.resolve("client/utils/dateUtils.ts"))});
    // Fixed UTC-5, with no DST ambiguity, applied before the process starts.
    assert.equal(new Date(1990, 2, 15, 12).getTimezoneOffset(), 300);
    assert.equal(new Date("1990-03-15").getDate(), 14);
    let profile = {
      id: "timezone-test", name: "Before edit", dateOfBirth: "1990-03-15",
      cycleLength: 28, periodLength: 5, lastPeriodStart: "2026-03-15",
      healthGoals: ["track_period"], hasPCOS: false, hasEndometriosis: false,
      createdAt: "2026-03-15T17:00:00Z"
    };
    const state = {};
    let savedCycleProfile;
    let wentBack = false;
    const context = {
      parseDateString,
      storage: {
        getUserProfile: async () => profile,
        setUserProfile: async updated => { profile = updated; }
      },
      setOriginalProfile: value => { context.originalProfile = value; },
      setName: value => { context.name = value; },
      setDateOfBirth: value => { state.dateOfBirth = value; context.dateOfBirth = value; },
      setCycleLength: value => { context.cycleLength = value; },
      setPeriodLength: value => { context.periodLength = value; },
      setLastPeriodStart: value => { state.lastPeriodStart = value; context.lastPeriodStart = value; },
      setSelectedGoals: value => { context.selectedGoals = value; },
      setIsSaving: () => {},
      saveOnboardingCycleProfile: async value => { savedCycleProfile = value; },
      Haptics: { notificationAsync: () => {}, NotificationFeedbackType: { Success: "success", Error: "error" } },
      navigation: { goBack: () => { wentBack = true; } },
      // Freeze only today; parsing and date arithmetic use the real Date.
      Date: class extends Date {
        constructor(...args) {
          if (args.length === 0) super(2026, 2, 16, 12);
          else super(...args);
        }
      },
      getPhaseForDay: () => "menstrual",
      console: { error: error => { throw new Error(String(error)); } }
    };
    const sources = ${JSON.stringify(functions)};
    ${mutations}
    function load(name) {
      return vm.runInNewContext(
        "(function () { " + sources[name] + "\\nreturn extracted; })()", context
      );
    }
    const loadProfile = load("loadProfile");
    const handleSave = load("handleSave");
    const formatDate = load("formatDate");
    const calculateCycleData = load("calculateCycleData");
    (async () => {
      ${assertions}
    })().catch(error => { console.error(error); process.exitCode = 1; });
  `;
  execFileSync(process.execPath, ["--import", "tsx", "-e", script], {
    env: { ...process.env, TZ: "Etc/GMT+5" },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

describe("profile dates on a UTC-5 device", () => {
  const displayAssertions = `
    await loadProfile();
    assert.equal(formatDate(state.dateOfBirth), "March 15, 1990");
    assert.equal(formatDate(state.lastPeriodStart), "March 15, 2026");
    assert.equal(state.dateOfBirth.getHours(), 12);
    assert.equal(state.lastPeriodStart.getHours(), 12);
  `;
  const cycleAssertions = `
    const cycle = calculateCycleData(profile);
    assert.equal(cycle.lastPeriodStart, "2026-03-15");
    assert.equal(cycle.currentDay, 2);
    assert.equal(cycle.nextPeriodStart, "2026-04-12");
    assert.equal(cycle.ovulationDate, "2026-03-29");
    assert.equal(cycle.fertileWindowStart, "2026-03-24");
    assert.equal(cycle.fertileWindowEnd, "2026-03-30");
  `;

  it("loads birth date and period start on their stored calendar day at noon", () => {
    runInUtcMinusFive(displayAssertions);
  });

  it("keeps both dates unchanged after editing, saving, and reopening the profile", () => {
    runInUtcMinusFive(`
      ${displayAssertions}
      context.name = "After edit";
      await handleSave();
      assert.equal(wentBack, true);
      assert.equal(profile.name, "After edit");
      assert.equal(profile.dateOfBirth, "1990-03-15");
      assert.equal(profile.lastPeriodStart, "2026-03-15");
      assert.equal(savedCycleProfile.lastPeriodStartDate, "2026-03-15");
      ${displayAssertions}
      ${cycleAssertions}
    `);
  });

  it("calculates cycle dates from the local period start, not the previous day", () => {
    runInUtcMinusFive(cycleAssertions);
  });

  it.each(["dateOfBirth", "lastPeriodStart"])(
    "rejects bare UTC parsing in the profile %s path",
    (field) => {
      expect(() =>
        runInUtcMinusFive(
          displayAssertions,
          `sources.loadProfile = sources.loadProfile.replace(
            "parseDateString(profile.${field})", "new Date(profile.${field})"
          );`,
        ),
      ).toThrow(/AssertionError/);
    },
  );

  it("rejects bare UTC parsing in calculateCycleData", () => {
    expect(() =>
      runInUtcMinusFive(
        cycleAssertions,
        `sources.calculateCycleData = sources.calculateCycleData.replace(
          "parseDateString(profile.lastPeriodStart)", "new Date(profile.lastPeriodStart)"
        );`,
      ),
    ).toThrow(/AssertionError/);
  });

  it("rejects a shared parser regression to bare UTC parsing", () => {
    expect(() =>
      runInUtcMinusFive(
        displayAssertions,
        `context.parseDateString = value => new Date(value);`,
      ),
    ).toThrow(/AssertionError/);
  });
});
