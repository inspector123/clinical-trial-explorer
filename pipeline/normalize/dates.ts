import type { RegistryDate } from '@shared/contract';
import type { RawDate } from '../raw/raw-schema';
import { RecordRuleError } from './record-rule-error';

const MONTH_DATE = /^(\d{4})-(\d{2})$/;
const DAY_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * A registry date such as {date: "2027-03", type: "ESTIMATED"}. The value is
 * kept exactly as given: a month-only date stays month-only, because inventing
 * a day would state something the registry does not. Older records do not say
 * whether a date is actual or estimated, which gives type null.
 */
export function toRegistryDate(raw: RawDate | undefined): RegistryDate | null {
  if (raw === undefined) return null;
  const precision = MONTH_DATE.test(raw.date) ? 'month' : 'day';
  return { value: checkDate(raw.date), precision, type: raw.type ?? null };
}

/** Returns the value when it is a real calendar date written "YYYY-MM" or "YYYY-MM-DD" (rule R3). */
export function checkDate(value: string): string {
  const month = MONTH_DATE.exec(value);
  if (month !== null && isCalendarDate(Number(month[1]), Number(month[2]), 1)) return value;
  return checkDay(value);
}

/** Returns the value when it is a real calendar date written "YYYY-MM-DD" (rule R3). */
export function checkDay(value: string): string {
  const day = DAY_DATE.exec(value);
  if (day !== null && isCalendarDate(Number(day[1]), Number(day[2]), Number(day[3]))) return value;
  throw new RecordRuleError('R3', `"${value}" is not a calendar date written YYYY-MM or YYYY-MM-DD.`);
}

function isCalendarDate(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/**
 * True when an estimated date lies in a month that ended before the snapshot
 * month. Comparing months treats month-only dates fairly and gives the sponsor
 * a few weeks to update the record before the date is called out.
 */
export function estimatePassed(date: RegistryDate | null, snapshotDate: string): boolean {
  return date !== null && date.type === 'ESTIMATED' && date.value.slice(0, 7) < snapshotDate.slice(0, 7);
}

/**
 * True when the sponsor last confirmed the record more than 12 months before
 * the snapshot month. Sponsors are expected to confirm a record at least once
 * a year, so an older date means the status may be out of date.
 */
export function verificationOverdue(statusVerified: string, snapshotDate: string): boolean {
  return monthNumber(snapshotDate) - monthNumber(statusVerified) > 12;
}

/** Months since year 0, so two dates can be subtracted. */
function monthNumber(date: string): number {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
}
