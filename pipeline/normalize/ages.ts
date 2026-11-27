import type { AgeLimit } from '@shared/contract';
import { RecordRuleError } from './record-rule-error';

const AGE = /^(\d+) (Year|Month|Week|Day|Hour|Minute)s?$/;

const UNITS = {
  Year: 'YEARS',
  Month: 'MONTHS',
  Week: 'WEEKS',
  Day: 'DAYS',
  Hour: 'HOURS',
  Minute: 'MINUTES',
} as const;

/**
 * An age limit such as "18 Years", "6 Months" or "1 Year". The registry's
 * answer "N/A (No limit)" arrives as an absent field, which gives 'NO_LIMIT':
 * a real answer, not a missing value.
 */
export function toAgeLimit(value: string | undefined): AgeLimit {
  if (value === undefined) return 'NO_LIMIT';
  const match = AGE.exec(value);
  if (match === null) {
    throw new RecordRuleError('R3', `The age limit "${value}" is not a whole number followed by a unit of time.`);
  }
  return { value: Number(match[1]), unit: UNITS[match[2] as keyof typeof UNITS] };
}
