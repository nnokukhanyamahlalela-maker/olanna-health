import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildCalendarCells, getCalendarCellSize } from "../utils/calendarGrid";
import { generateCalendarMarkers } from "../utils/cycleUtils";

describe("Sunday-first calendar grid", () => {
  it.each([320, 360, 375, 390, 402, 414, 430, 768])(
    "fits all seven columns at screen width %i",
    (width) => {
      const cellSize = getCalendarCellSize(width, 20, 4);
      expect((cellSize + 4) * 7).toBeLessThanOrEqual(width - 40);
      // Seven fit, but an eighth cannot wrap into the same week.
      expect((cellSize + 4) * 8).toBeGreaterThan(width - 40);
    },
  );

  it.each([
    [2026, 1, 0, 28], // February starts Sunday
    [2026, 7, 6, 31], // August starts Saturday
    [2026, 5, 1, 30], // June starts Monday
    [2024, 1, 4, 29], // Leap-year February
    [2026, 11, 2, 31],
    [2027, 0, 5, 31],
  ])("maps every day of %i/%i to its weekday", (year, month, offset, length) => {
    const cells = buildCalendarCells(year, month);
    expect(cells.slice(0, offset)).toEqual(Array(offset).fill(null));
    expect(cells.length).toBe(offset + length);
    cells.forEach((day, index) => {
      if (day !== null) {
        expect(index % 7).toBe(new Date(year, month, day).getDay());
      }
    });
  });

  it.each([
    "UTC", "Africa/Johannesburg", "America/Los_Angeles",
    "America/New_York", "Pacific/Honolulu", "Pacific/Kiritimati",
  ])("keeps month offsets stable in %s", (timezone) => {
    const modulePath = path.resolve("client/utils/calendarGrid.ts");
    const script = `
      import { createRequire } from "node:module";
      const { buildCalendarCells } = createRequire(import.meta.url)(${JSON.stringify(modulePath)});
      console.log(JSON.stringify([1, 2, 7, 10].map(month =>
        buildCalendarCells(2026, month).indexOf(1)
      )));
    `;
    const output = execFileSync(
      process.execPath,
      ["--import", "tsx", "--input-type=module", "-e", script],
      { env: { ...process.env, TZ: timezone }, encoding: "utf8" },
    );
    expect(JSON.parse(output)).toEqual([0, 0, 6, 0]);
  });

  it("retains period and symptom logs on their exact Saturday and Sunday dates", () => {
    const logs = [
      { date: "2026-08-01", flow: "heavy" as const, symptoms: ["cramps"] },
      { date: "2026-08-02", symptoms: ["fatigue"] },
    ];
    const markers = generateCalendarMarkers(2026, 7, {
      userId: "test",
      lastPeriodStartDate: "2026-07-15",
      averageCycleLength: 28,
      averagePeriodLength: 5,
      updatedAt: "2026-07-15",
    }, logs);
    const cells = buildCalendarCells(2026, 7);
    for (const log of logs) {
      const marker = markers.find((item) => item.dateKey === log.date)!;
      expect(marker).toBeDefined();
      expect(cells.indexOf(marker.day) % 7).toBe(marker.day === 1 ? 6 : 0);
      expect(logs.find((item) => item.date === marker.dateKey)?.symptoms)
        .toEqual(log.symptoms);
      expect(marker.hasFlowLog).toBe(Boolean("flow" in log));
    }
  });
});
