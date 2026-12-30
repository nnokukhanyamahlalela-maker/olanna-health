import { describe, expect, it } from "vitest";
import { countLoggedCycles } from "../services/cycleCalculator";

describe("countLoggedCycles", () => {
  it("returns zero without flow logs", () => {
    expect(countLoggedCycles([])).toBe(0);
    expect(countLoggedCycles([
      { date: "2026-01-01" },
      { date: "2026-02-01", flow: null },
      { date: "2026-03-01", flow: "" },
    ])).toBe(0);
  });

  it("does not count spotting-only logs as cycles", () => {
    expect(countLoggedCycles([
      { date: "2026-01-01", flow: "spotting" },
      { date: "2026-02-01", flow: "spotting" },
    ])).toBe(0);
  });

  it("counts one contiguous period with light, medium and heavy flow", () => {
    expect(countLoggedCycles([
      { date: "2026-01-01", flow: "light" },
      { date: "2026-01-02", flow: "heavy" },
      { date: "2026-01-03", flow: "medium" },
      { date: "2026-01-04", flow: "light" },
    ])).toBe(1);
  });

  it.each([
    ["2026-01-16", 1, 13],
    ["2026-01-17", 2, 14],
    ["2026-01-18", 2, 15],
    ["2026-02-01", 2, 29],
  ])("counts runs starting %s as %i cycles (%i-day gap)", (secondStart, expected) => {
    expect(countLoggedCycles([
      { date: "2026-01-01", flow: "medium" },
      { date: "2026-01-03", flow: "light" },
      { date: secondStart, flow: "heavy" },
      { date: `${secondStart}T20:00:00`, flow: "light" },
    ])).toBe(expected);
  });

  it("sorts and deduplicates dates without mutating the input", () => {
    const logs = [
      { date: "2026-02-01", flow: "heavy" },
      { date: "2026-01-01T20:00:00", flow: "light" },
      { date: "2026-01-02", flow: "medium" },
      { date: "2026-01-01", flow: "medium" },
    ];
    const original = structuredClone(logs);
    expect(countLoggedCycles(logs)).toBe(2);
    expect(logs).toEqual(original);
  });

  it("spotting between periods does not bridge the flow gap", () => {
    expect(countLoggedCycles([
      { date: "2026-01-01", flow: "heavy" },
      { date: "2026-01-08", flow: "spotting" },
      { date: "2026-01-15", flow: "light" },
    ])).toBe(2);
  });

  it("applies a custom minimum gap inclusively", () => {
    const logs = [
      { date: "2026-01-01", flow: "heavy" },
      { date: "2026-01-11", flow: "light" },
    ];
    expect(countLoggedCycles(logs, 10)).toBe(2);
    expect(countLoggedCycles(logs, 11)).toBe(1);
  });
});
