import { describe, expect, it } from 'vitest';
import { brokenRule } from '../test-fixtures/broken-rule';
import { toPhaseCode } from './phase';

describe('toPhaseCode', () => {
  it('keeps a single phase', () => {
    expect(toPhaseCode(['EARLY_PHASE1'], 'INTERVENTIONAL')).toBe('EARLY_PHASE1');
    expect(toPhaseCode(['PHASE1'], 'INTERVENTIONAL')).toBe('PHASE1');
    expect(toPhaseCode(['PHASE2'], 'INTERVENTIONAL')).toBe('PHASE2');
    expect(toPhaseCode(['PHASE3'], 'INTERVENTIONAL')).toBe('PHASE3');
    expect(toPhaseCode(['PHASE4'], 'INTERVENTIONAL')).toBe('PHASE4');
  });

  it('gives two adjacent phases one combined code, whatever their order', () => {
    expect(toPhaseCode(['PHASE1', 'PHASE2'], 'INTERVENTIONAL')).toBe('PHASE1_PHASE2');
    expect(toPhaseCode(['PHASE2', 'PHASE3'], 'INTERVENTIONAL')).toBe('PHASE2_PHASE3');
    expect(toPhaseCode(['PHASE2', 'PHASE1'], 'INTERVENTIONAL')).toBe('PHASE1_PHASE2');
  });

  it('keeps "Not Applicable" as a code of its own', () => {
    expect(toPhaseCode(['NA'], 'INTERVENTIONAL')).toBe('NA');
  });

  it('marks the phase as not collected for observational and expanded-access studies', () => {
    expect(toPhaseCode([], 'OBSERVATIONAL')).toBe('NOT_COLLECTED');
    expect(toPhaseCode([], 'EXPANDED_ACCESS')).toBe('NOT_COLLECTED');
  });

  it('gives null when an interventional study reports no phase', () => {
    expect(toPhaseCode([], 'INTERVENTIONAL')).toBeNull();
  });

  it('rejects phases that are not adjacent, and other combinations, under rule R2', () => {
    expect(brokenRule(() => toPhaseCode(['PHASE1', 'PHASE3'], 'INTERVENTIONAL'))).toBe('R2');
    expect(brokenRule(() => toPhaseCode(['NA', 'PHASE1'], 'INTERVENTIONAL'))).toBe('R2');
    expect(brokenRule(() => toPhaseCode(['PHASE1', 'PHASE2', 'PHASE3'], 'INTERVENTIONAL'))).toBe('R2');
  });
});
