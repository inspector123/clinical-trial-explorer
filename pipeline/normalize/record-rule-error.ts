/**
 * Thrown while normalizing a study when a registry value cannot be represented
 * in the contract. The build rejects the study and lists the rule and message
 * in the validation report and the manifest.
 */
export class RecordRuleError extends Error {
  constructor(
    /** R1: a Fred Hutch site status the contract does not know. R2: the phase list. R3: a date or an age limit. */
    readonly rule: 'R1' | 'R2' | 'R3',
    message: string,
  ) {
    super(message);
    this.name = 'RecordRuleError';
  }
}
