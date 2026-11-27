import { describe, expect, it } from 'vitest';
import type { PhaseCode, StudyType } from '@shared/contract';
import { PHASE_CATEGORY_ORDER, phaseCategory, type PhaseCategoryId } from './phase';

const STUDY_TYPES: StudyType[] = ['INTERVENTIONAL', 'OBSERVATIONAL', 'EXPANDED_ACCESS'];
const PHASES: (PhaseCode | null)[] = [
  'EARLY_PHASE1',
  'PHASE1',
  'PHASE1_PHASE2',
  'PHASE2',
  'PHASE2_PHASE3',
  'PHASE3',
  'PHASE4',
  'NA',
  'NOT_COLLECTED',
  null,
];

describe('phaseCategory', () => {
  const cases: [StudyType, PhaseCode | null, PhaseCategoryId][] = [
    ['INTERVENTIONAL', 'EARLY_PHASE1', 'early-1'],
    ['INTERVENTIONAL', 'PHASE1', '1'],
    ['INTERVENTIONAL', 'PHASE1_PHASE2', '1-2'],
    ['INTERVENTIONAL', 'PHASE2', '2'],
    ['INTERVENTIONAL', 'PHASE2_PHASE3', '2-3'],
    ['INTERVENTIONAL', 'PHASE3', '3'],
    ['INTERVENTIONAL', 'PHASE4', '4'],
    ['INTERVENTIONAL', 'NA', 'no-phase'],
    ['INTERVENTIONAL', null, 'not-reported'],
    ['INTERVENTIONAL', 'NOT_COLLECTED', 'other'],
    ['OBSERVATIONAL', 'NOT_COLLECTED', 'observational'],
    ['OBSERVATIONAL', 'PHASE2', 'observational'],
    ['OBSERVATIONAL', null, 'observational'],
    ['EXPANDED_ACCESS', 'NOT_COLLECTED', 'other'],
  ];

  it.each(cases)('counts %s with phase %s as %s', (studyType, phase, expected) => {
    expect(phaseCategory({ studyType, phase })).toBe(expected);
  });

  it('puts every combination of study type and phase in exactly one chart category', () => {
    for (const studyType of STUDY_TYPES) {
      for (const phase of PHASES) {
        const category = phaseCategory({ studyType, phase });
        expect(PHASE_CATEGORY_ORDER.filter((id) => id === category)).toHaveLength(1);
      }
    }
  });
});
