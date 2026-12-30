/** Each of the seven cells has two half-gap margins, including the outer cells. */
export function getCalendarCellSize(
  screenWidth: number,
  horizontalPadding: number,
  gap: number,
): number {
  return Math.floor((screenWidth - horizontalPadding * 2 - gap * 7) / 7);
}

/** Sunday-first grid, matching getDay(): Sunday = 0, Saturday = 6. */
export function buildCalendarCells(year: number, month: number): (number | null)[] {
  // Numeric local constructors avoid parsing YYYY-MM-DD as UTC.
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return [
    ...Array<null>(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
}
