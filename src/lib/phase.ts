import type { Glossary, PhaseCode, TrialSummary } from '@shared/contract';
import { explainCode, termAnchor, type Explained } from './glossary';

/** One bar of the phase chart. Also the value of the phase filter in the URL. */
export type PhaseCategoryId =
  | 'early-1'
  | '1'
  | '1-2'
  | '2'
  | '2-3'
  | '3'
  | '4'
  | 'no-phase'
  | 'observational'
  | 'not-reported'
  | 'other';

/** Chart order: from the first tests in people to the last, then studies outside the phase system. */
export const PHASE_CATEGORY_ORDER: readonly PhaseCategoryId[] = [
  'early-1',
  '1',
  '1-2',
  '2',
  '2-3',
  '3',
  '4',
  'no-phase',
  'observational',
  'not-reported',
  'other',
];

const CATEGORY_OF_PHASE: Partial<Record<PhaseCode, PhaseCategoryId>> = {
  EARLY_PHASE1: 'early-1',
  PHASE1: '1',
  PHASE1_PHASE2: '1-2',
  PHASE2: '2',
  PHASE2_PHASE3: '2-3',
  PHASE3: '3',
  PHASE4: '4',
  NA: 'no-phase',
};

/**
 * The one chart category a trial counts in. Cards and trial pages label a
 * trial with the same function, so a trial's label always matches the bar
 * that counts it.
 */
export function phaseCategory(trial: Pick<TrialSummary, 'studyType' | 'phase'>): PhaseCategoryId {
  if (trial.studyType === 'OBSERVATIONAL') return 'observational';
  if (trial.phase === null) return 'not-reported';
  // Anything left is outside the phase system, for example expanded access.
  return CATEGORY_OF_PHASE[trial.phase] ?? 'other';
}

type CategoryWording = { from: 'glossary'; code: string } | { from: 'site'; label: string; short: string };

/**
 * Where each category's label and one-line explanation come from. Every
 * category the glossary's phase vocabulary can express uses its value; an
 * observational study records 'NOT_COLLECTED'. The vocabulary has no value
 * for a missing phase or for the catch-all row, so the site words those two.
 */
export const PHASE_CATEGORY_WORDING: Record<PhaseCategoryId, CategoryWording> = {
  'early-1': { from: 'glossary', code: 'EARLY_PHASE1' },
  '1': { from: 'glossary', code: 'PHASE1' },
  '1-2': { from: 'glossary', code: 'PHASE1_PHASE2' },
  '2': { from: 'glossary', code: 'PHASE2' },
  '2-3': { from: 'glossary', code: 'PHASE2_PHASE3' },
  '3': { from: 'glossary', code: 'PHASE3' },
  '4': { from: 'glossary', code: 'PHASE4' },
  'no-phase': { from: 'glossary', code: 'NA' },
  observational: { from: 'glossary', code: 'NOT_COLLECTED' },
  'not-reported': {
    from: 'site',
    label: 'Phase not reported',
    short: 'The record does not say which phase of testing the study is in.',
  },
  other: {
    from: 'site',
    label: 'Other studies',
    short: 'Studies outside the phase system, such as expanded access to a treatment.',
  },
};

export function explainPhaseCategory(glossary: Glossary, id: PhaseCategoryId): Explained {
  const wording = PHASE_CATEGORY_WORDING[id];
  if (wording.from === 'glossary') return explainCode(glossary, 'phase', wording.code);
  return { label: wording.label, short: wording.short, anchor: termAnchor('phase') };
}

/** The single and combined phases, which the chart caption names when no trial is in them. */
const STANDARD_PHASES: readonly PhaseCategoryId[] = ['early-1', '1', '1-2', '2', '2-3', '3', '4'];

/** "None of these trials is in Early phase 1 or Phase 4.", or null when every phase has trials. */
export function absentPhasesSentence(glossary: Glossary, present: readonly string[]): string | null {
  const absent = STANDARD_PHASES.filter((id) => !present.includes(id));
  if (absent.length === 0) return null;
  const labels = absent.map((id) => explainPhaseCategory(glossary, id).label);
  const listed = labels.length === 1 ? labels[0] : `${labels.slice(0, -1).join(', ')} or ${labels.at(-1)}`;
  return `None of these trials is in ${listed}.`;
}
