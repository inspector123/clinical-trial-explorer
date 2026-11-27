import type { PhaseCode, StudyType } from '@shared/contract';
import { compareCodeUnits } from '../lib/text';
import type { RawPhase } from '../raw/raw-schema';
import { RecordRuleError } from './record-rule-error';

/** Phase lists the registry allows, keyed by their sorted entries joined with "+". */
const PHASE_CODES: Readonly<Record<string, PhaseCode>> = {
  EARLY_PHASE1: 'EARLY_PHASE1',
  PHASE1: 'PHASE1',
  'PHASE1+PHASE2': 'PHASE1_PHASE2',
  PHASE2: 'PHASE2',
  'PHASE2+PHASE3': 'PHASE2_PHASE3',
  PHASE3: 'PHASE3',
  PHASE4: 'PHASE4',
  NA: 'NA',
};

/**
 * Turns the registry's phase list into one code, so a chart counts each trial
 * exactly once. A trial in phases 1 and 2 gets its own combined code and is
 * never split between two bars.
 *
 * The registry collects no phase for observational and expanded-access
 * studies, which gives 'NOT_COLLECTED'. An interventional study with no phase
 * gives null: the value is missing.
 */
export function toPhaseCode(phases: readonly RawPhase[], studyType: StudyType): PhaseCode | null {
  if (phases.length === 0) return studyType === 'INTERVENTIONAL' ? null : 'NOT_COLLECTED';

  const code = PHASE_CODES[[...phases].sort(compareCodeUnits).join('+')];
  if (code === undefined) {
    throw new RecordRuleError('R2', `The phase list ${phases.join(', ')} is not one phase or two adjacent phases.`);
  }
  return code;
}
