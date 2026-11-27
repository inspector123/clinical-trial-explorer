import { RecordRuleError } from '../normalize/record-rule-error';

/** The rule named by the RecordRuleError that `action` throws. Fails the test if it throws nothing. */
export function brokenRule(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    if (error instanceof RecordRuleError) return error.rule;
    throw error;
  }
  throw new Error('Expected a RecordRuleError, but nothing was thrown.');
}
