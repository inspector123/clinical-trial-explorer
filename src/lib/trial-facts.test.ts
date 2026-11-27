import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Glossary, TrialDetail } from '@shared/contract';
import { EDGE_DETAIL } from './__fixtures__/edge-trials';
import { dateFacts, designFacts, keyFacts, type Fact } from './trial-facts';

const GLOSSARY = JSON.parse(readFileSync('public/data/glossary.json', 'utf8')) as Glossary;

const valueOf = (facts: Fact[], id: string) => facts.find((fact) => fact.id === id);

describe('facts on a trial page', () => {
  it('yields every key fact, with null for each value the record leaves out', () => {
    const facts = keyFacts(EDGE_DETAIL, GLOSSARY);
    expect(facts.map((fact) => fact.id)).toEqual([
      'phase',
      'studyType',
      'conditions',
      'conditionGroups',
      'minimumAge',
      'ageGroups',
      'sex',
      'acceptsHealthyVolunteers',
      'enrollment',
      'leadSponsor',
      'collaborators',
      'overallStatus',
      'fredHutchSiteStatus',
      'id',
    ]);
    expect(facts.filter((fact) => fact.value === null).map((fact) => fact.id)).toEqual([
      'ageGroups',
      'sex',
      'acceptsHealthyVolunteers',
      'enrollment',
      'fredHutchSiteStatus',
    ]);
    for (const fact of facts) expect(fact.label, fact.id).not.toBe('');
  });

  it('labels a missing phase as its own chart category and an empty collaborator list as none', () => {
    const facts = keyFacts(EDGE_DETAIL, GLOSSARY);
    expect(valueOf(facts, 'phase')?.value).toBe('Phase not reported');
    expect(valueOf(facts, 'collaborators')?.value).toBe('None listed');
    expect(valueOf(facts, 'minimumAge')?.value).toBe('18 years and older');
  });

  it('yields every design row with null values when the design fields are missing', () => {
    const facts = designFacts(EDGE_DETAIL, GLOSSARY);
    expect(facts.map((fact) => fact.id)).toEqual([
      'design.allocation',
      'design.interventionModel',
      'design.masking',
      'design.primaryPurpose',
    ]);
    expect(facts.every((fact) => fact.value === null)).toBe(true);
  });

  it('shows the design rows that belong to the study type', () => {
    const observational: TrialDetail = {
      ...EDGE_DETAIL,
      studyType: 'OBSERVATIONAL',
      phase: 'NOT_COLLECTED',
      design: { studyType: 'OBSERVATIONAL', observationalModel: 'COHORT', timePerspective: null },
    };
    expect(designFacts(observational, GLOSSARY).map((fact) => fact.id)).toEqual([
      'design.observationalModel',
      'design.timePerspective',
    ]);
    const expandedAccess: TrialDetail = { ...EDGE_DETAIL, studyType: 'EXPANDED_ACCESS', design: { studyType: 'EXPANDED_ACCESS' } };
    expect(designFacts(expandedAccess, GLOSSARY)).toEqual([]);
  });

  it('prints dates at their own precision and says when the record does not state actual or estimated', () => {
    const facts = dateFacts(EDGE_DETAIL, GLOSSARY);
    expect(valueOf(facts, 'startDate')).toMatchObject({
      value: 'May 2014',
      qualifier: 'Not stated whether actual or estimated',
    });
    expect(valueOf(facts, 'primaryCompletionDate')?.value).toBeNull();
    expect(valueOf(facts, 'statusVerified')?.value).toBe('May 14, 2024');
  });

  it('attaches each data note to the value it qualifies', () => {
    const notedIn = [...keyFacts(EDGE_DETAIL, GLOSSARY), ...dateFacts(EDGE_DETAIL, GLOSSARY)]
      .filter((fact) => fact.notes.length > 0)
      .map((fact) => fact.id);
    expect(notedIn).toEqual(['enrollment', 'startDate', 'primaryCompletionDate', 'statusVerified']);
  });
});
