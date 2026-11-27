import { describe, expect, it } from 'vitest';
import { brokenRule } from '../test-fixtures/broken-rule';
import { toAgeLimit } from './ages';

describe('toAgeLimit', () => {
  it('reads a number and a unit', () => {
    expect(toAgeLimit('18 Years')).toEqual({ value: 18, unit: 'YEARS' });
    expect(toAgeLimit('6 Months')).toEqual({ value: 6, unit: 'MONTHS' });
    expect(toAgeLimit('2 Weeks')).toEqual({ value: 2, unit: 'WEEKS' });
    expect(toAgeLimit('30 Days')).toEqual({ value: 30, unit: 'DAYS' });
  });

  it('reads the singular unit the registry writes for 1', () => {
    expect(toAgeLimit('1 Year')).toEqual({ value: 1, unit: 'YEARS' });
  });

  it('treats an absent limit as the registry answer "no limit"', () => {
    expect(toAgeLimit(undefined)).toBe('NO_LIMIT');
  });

  it('rejects a malformed limit under rule R3', () => {
    expect(brokenRule(() => toAgeLimit('18'))).toBe('R3');
    expect(brokenRule(() => toAgeLimit('eighteen Years'))).toBe('R3');
    expect(brokenRule(() => toAgeLimit('1.5 Years'))).toBe('R3');
    expect(brokenRule(() => toAgeLimit('18 Decades'))).toBe('R3');
  });
});
