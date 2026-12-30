import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseDateString } from "../utils/dateUtils";

describe("parseDateString", () => {
  // A fresh process ensures TZ applies even when Vitest runs tests in threads.
  it.each([
    "UTC",
    "America/Los_Angeles",
    "America/New_York",
    "Pacific/Honolulu",
    "Asia/Kolkata",
    "Pacific/Kiritimati",
  ])("preserves the local calendar date at noon in %s", (timezone) => {
    const dates = [
      "1990-03-15",
      "2024-02-29",
      "2026-03-08",
      "2026-11-01",
      "2026-12-31",
      "2027-01-01",
    ];
    const modulePath = path.resolve("client/utils/dateUtils.ts");
    const script = `
      import { createRequire } from "node:module";
      const { parseDateString } = createRequire(import.meta.url)(${JSON.stringify(modulePath)});
      const dates = ${JSON.stringify(dates)};
      console.log(JSON.stringify(dates.map(input => {
        const date = parseDateString(input);
        return [
          date.getFullYear(), date.getMonth() + 1, date.getDate(),
          date.getHours(), date.getMinutes(), date.getSeconds()
        ];
      })));
    `;
    const output = execFileSync(
      process.execPath,
      ["--import", "tsx", "--input-type=module", "-e", script],
      { env: { ...process.env, TZ: timezone }, encoding: "utf8" },
    );
    expect(JSON.parse(output)).toEqual(
      dates.map((date) => [...date.split("-").map(Number), 12, 0, 0]),
    );
  });

  it.each(["", "not-a-date", "2026-03-15T00:00:00Z"])(
    "does not silently substitute a date for %j",
    (input) => {
      expect(Number.isNaN(parseDateString(input).getTime())).toBe(true);
    },
  );

  it("returns independent mutable Dates", () => {
    const first = parseDateString("2026-03-15");
    const second = parseDateString("2026-03-15");
    first.setDate(16);
    expect(second.getDate()).toBe(15);
  });

  it("keeps the noon parsing anchor centralized", () => {
    function sourceFiles(directory: string): string[] {
      return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const file = path.join(directory, entry.name);
        if (entry.isDirectory()) {
          return entry.name === "__tests__" ? [] : sourceFiles(file);
        }
        return /\.tsx?$/.test(entry.name) ? [file] : [];
      });
    }
    const duplicates = sourceFiles("client").filter(
      (file) =>
        file !== path.join("client", "utils", "dateUtils.ts") &&
        readFileSync(file, "utf8").includes("T12:00:00"),
    );
    expect(duplicates).toEqual([]);
  });
});
