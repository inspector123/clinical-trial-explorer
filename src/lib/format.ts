import type { AgeLimit } from '@shared/contract';

// Every date is parsed and formatted in UTC. A registry date names a calendar
// day, so the reader's time zone must never move it to the day before.
const MONTH_YEAR = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const FULL_DATE = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const INTEGER = new Intl.NumberFormat('en-US');

/**
 * Formats a registry date at its own precision: "2028-06" prints "June 2028"
 * and "2026-03-01" prints "March 1, 2026". A day is never invented.
 */
export function formatDate(value: string): string {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value);
  if (!match) throw new Error(`Not a registry date: ${value}`);
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, day ? Number(day) : 1));
  return day ? FULL_DATE.format(date) : MONTH_YEAR.format(date);
}

/** "March 2025" for either "2025-03" or "2025-03-14". */
export function formatMonth(value: string): string {
  return formatDate(value.slice(0, 7));
}

/** "1 trial", "1,276 sites". */
export function formatCount(count: number, singular: string, plural: string): string {
  return `${INTEGER.format(count)} ${count === 1 ? singular : plural}`;
}

const UNIT_NAMES: Record<Exclude<AgeLimit, 'NO_LIMIT'>['unit'], [string, string]> = {
  YEARS: ['year', 'years'],
  MONTHS: ['month', 'months'],
  WEEKS: ['week', 'weeks'],
  DAYS: ['day', 'days'],
  HOURS: ['hour', 'hours'],
  MINUTES: ['minute', 'minutes'],
};

/** "18 years", "1 month", or "No age limit". */
export function formatAgeLimit(limit: AgeLimit): string {
  if (limit === 'NO_LIMIT') return 'No age limit';
  const [singular, plural] = UNIT_NAMES[limit.unit];
  return formatCount(limit.value, singular, plural);
}

/**
 * The ages a study accepts, in one phrase: "18 years and older",
 * "Up to 17 years", "18 to 75 years", "6 months to 21 years" or "Any age".
 * 'NO_LIMIT' is the registry's answer "no limit", not a missing value.
 */
export function formatAgeRange(minimum: AgeLimit, maximum: AgeLimit): string {
  if (minimum === 'NO_LIMIT') return maximum === 'NO_LIMIT' ? 'Any age' : `Up to ${formatAgeLimit(maximum)}`;
  if (maximum === 'NO_LIMIT') return `${formatAgeLimit(minimum)} and older`;
  if (minimum.unit === maximum.unit) return `${INTEGER.format(minimum.value)} to ${formatAgeLimit(maximum)}`;
  return `${formatAgeLimit(minimum)} to ${formatAgeLimit(maximum)}`;
}

/** "A, B and 3 more" for the first `shown` items of a list. */
export function formatShortList(items: readonly string[], shown: number): string {
  if (items.length <= shown) return items.join(', ');
  return `${items.slice(0, shown).join(', ')} and ${INTEGER.format(items.length - shown)} more`;
}

/** Cuts text to at most `max` characters at a word boundary and ends it with "…" when it cuts. */
export function truncateAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.…]+$/, '')}…`;
}
