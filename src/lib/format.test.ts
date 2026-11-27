import { describe, expect, it, vi } from 'vitest';
import type { AgeLimit } from '@shared/contract';
import { daysSince } from './freshness';

// A time zone west of UTC turns "2026-03-01" into February 28 when a date is
// parsed as UTC midnight and printed in local time. format.ts builds its
// formatters when it is imported, so the zone is set first and the module is
// imported after it.
vi.stubEnv('TZ', 'America/Los_Angeles');
const { formatAgeLimit, formatAgeRange, formatCount, formatDate, formatMonth, formatShortList, truncateAtWord } =
  await import('./format');

describe('dates', () => {
  it('runs in a time zone west of UTC', () => {
    expect(new Date(Date.UTC(2026, 2, 1)).getDate()).toBe(28);
  });

  it('prints each date at its own precision', () => {
    expect(formatDate('2028-06')).toBe('June 2028');
    expect(formatDate('2026-03-01')).toBe('March 1, 2026');
    expect(formatDate('2026-01-01')).toBe('January 1, 2026');
  });

  it('prints a month for a date with or without a day', () => {
    expect(formatMonth('2025-03')).toBe('March 2025');
    expect(formatMonth('2025-03-31')).toBe('March 2025');
  });

  it('refuses text that is not a registry date', () => {
    expect(() => formatDate('2026/03/01')).toThrow();
  });
});

describe('ages', () => {
  const years = (value: number): AgeLimit => ({ value, unit: 'YEARS' });

  it.each([
    ['NO_LIMIT', 'NO_LIMIT', 'Any age'],
    [years(18), 'NO_LIMIT', '18 years and older'],
    ['NO_LIMIT', years(17), 'Up to 17 years'],
    [years(18), years(75), '18 to 75 years'],
    [{ value: 6, unit: 'MONTHS' }, years(21), '6 months to 21 years'],
  ] satisfies [AgeLimit, AgeLimit, string][])('prints %j to %j as "%s"', (minimum, maximum, expected) => {
    expect(formatAgeRange(minimum, maximum)).toBe(expected);
  });

  it('prints a single limit, with "No age limit" for the registry answer of no limit', () => {
    expect(formatAgeLimit(years(1))).toBe('1 year');
    expect(formatAgeLimit({ value: 30, unit: 'DAYS' })).toBe('30 days');
    expect(formatAgeLimit('NO_LIMIT')).toBe('No age limit');
  });
});

describe('counts and lists', () => {
  it('uses the singular for one and groups thousands', () => {
    expect(formatCount(1, 'trial', 'trials')).toBe('1 trial');
    expect(formatCount(1276, 'site', 'sites')).toBe('1,276 sites');
  });

  it('shortens a long list with "and N more"', () => {
    expect(formatShortList(['A', 'B', 'C'], 3)).toBe('A, B, C');
    expect(formatShortList(['A', 'B', 'C', 'D', 'E'], 3)).toBe('A, B, C and 2 more');
  });

  it('cuts long text at a word boundary and marks the cut', () => {
    expect(truncateAtWord('Short text.', 155)).toBe('Short text.');
    expect(truncateAtWord('This study tests a new drug, given daily', 30)).toBe('This study tests a new drug…');
  });
});

describe('data age', () => {
  it('counts whole days from the data date to the reader date', () => {
    expect(daysSince('2026-11-27', new Date(2026, 10, 27, 23, 30))).toBe(0);
    expect(daysSince('2026-11-27', new Date(2026, 11, 28, 0, 5))).toBe(31);
  });
});
