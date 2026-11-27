import type { RegistryDate } from '@shared/contract';
import { describe, expect, it } from 'vitest';
import { brokenRule } from '../test-fixtures/broken-rule';
import { checkDay, estimatePassed, toRegistryDate, verificationOverdue } from './dates';

const SNAPSHOT_DATE = '2026-11-27';

function estimated(value: string): RegistryDate {
  return { value, precision: value.length === 7 ? 'month' : 'day', type: 'ESTIMATED' };
}

describe('toRegistryDate', () => {
  it('keeps a month-only date month-only', () => {
    expect(toRegistryDate({ date: '2027-03', type: 'ESTIMATED' })).toEqual({
      value: '2027-03',
      precision: 'month',
      type: 'ESTIMATED',
    });
  });

  it('keeps a full date with day precision', () => {
    expect(toRegistryDate({ date: '2024-02-29', type: 'ACTUAL' })).toEqual({
      value: '2024-02-29',
      precision: 'day',
      type: 'ACTUAL',
    });
  });

  it('gives type null when the record does not say actual or estimated', () => {
    expect(toRegistryDate({ date: '2014-05' })).toEqual({ value: '2014-05', precision: 'month', type: null });
  });

  it('gives null for a missing date', () => {
    expect(toRegistryDate(undefined)).toBeNull();
  });

  it('rejects anything that is not a real calendar date under rule R3', () => {
    expect(brokenRule(() => toRegistryDate({ date: '2024-13' }))).toBe('R3');
    expect(brokenRule(() => toRegistryDate({ date: '2023-02-29' }))).toBe('R3');
    expect(brokenRule(() => toRegistryDate({ date: '2024-1-05' }))).toBe('R3');
    expect(brokenRule(() => toRegistryDate({ date: 'March 2024' }))).toBe('R3');
  });

  it('requires a day where the contract promises one', () => {
    expect(checkDay('2026-08-10')).toBe('2026-08-10');
    expect(brokenRule(() => checkDay('2026-08'))).toBe('R3');
  });
});

describe('estimatePassed', () => {
  it('does not flag an estimate in the month of the snapshot', () => {
    expect(estimatePassed(estimated('2026-11'), SNAPSHOT_DATE)).toBe(false);
    expect(estimatePassed(estimated('2026-11-01'), SNAPSHOT_DATE)).toBe(false);
  });

  it('flags an estimate whose month ended before the snapshot month', () => {
    expect(estimatePassed(estimated('2026-10'), SNAPSHOT_DATE)).toBe(true);
    expect(estimatePassed(estimated('2026-10-31'), SNAPSHOT_DATE)).toBe(true);
  });

  it('never flags actual, untyped or missing dates', () => {
    expect(estimatePassed({ value: '2020-01', precision: 'month', type: 'ACTUAL' }, SNAPSHOT_DATE)).toBe(false);
    expect(estimatePassed({ value: '2014-05', precision: 'month', type: null }, SNAPSHOT_DATE)).toBe(false);
    expect(estimatePassed(null, SNAPSHOT_DATE)).toBe(false);
  });
});

describe('verificationOverdue', () => {
  it('allows a record confirmed exactly 12 months before the snapshot month', () => {
    expect(verificationOverdue('2025-11', SNAPSHOT_DATE)).toBe(false);
    expect(verificationOverdue('2026-11', SNAPSHOT_DATE)).toBe(false);
  });

  it('flags a record confirmed more than 12 months before', () => {
    expect(verificationOverdue('2025-10', SNAPSHOT_DATE)).toBe(true);
    expect(verificationOverdue('2025-10-31', SNAPSHOT_DATE)).toBe(true);
  });
});
