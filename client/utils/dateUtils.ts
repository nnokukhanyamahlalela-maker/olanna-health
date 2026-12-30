/**
 * Parse a date-only YYYY-MM-DD string at noon in the device's local timezone.
 *
 * Bare `new Date(dateString)` treats date-only strings as UTC, which can show
 * the previous day west of UTC. The local noon anchor preserves the calendar
 * date and avoids midnight daylight-saving transitions.
 *
 * Use only for date-only strings, not timestamps. Empty or unparseable input
 * returns Invalid Date; callers remain responsible for optional-date defaults.
 *
 * Audit date parsing with `rg 'new Date\(' client`; the T12:00:00 anchor belongs
 * only here so date-only parsing call sites can be found via `parseDateString`.
 */
export function parseDateString(dateString: string): Date {
  return new Date(dateString + "T12:00:00");
}
