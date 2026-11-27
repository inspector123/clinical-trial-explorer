const DAY_MS = 24 * 60 * 60 * 1000;

/** After this many days the site warns that recruitment may have changed. */
export const STALE_AFTER_DAYS = 30;

/**
 * The date part of the registry's data version, for example
 * "2026-11-27T10:00:05" gives "2026-11-27". The timestamp carries no time
 * zone, so the date is taken as written and never shifted.
 */
export function dataDate(dataTimestamp: string): string {
  return dataTimestamp.slice(0, 10);
}

/** Whole days from a "YYYY-MM-DD" date to the reader's calendar date today. */
export function daysSince(date: string, now: Date): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.floor((today - Date.UTC(year, month - 1, day)) / DAY_MS);
}
