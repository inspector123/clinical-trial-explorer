import { describe, expect, it } from 'vitest';
import { GLOSSARY } from '../build-dataset';
import { FIXTURES, normalizeFixture } from '../test-fixtures/index';
import { ConditionGroupIdSchema } from '../validate/schemas';
import { assignConditionGroups, NEOPLASMS, type MeshHeading } from './condition-groups';

const CHRONIC_MYELOID_LEUKEMIA: MeshHeading = { id: 'D015464', term: 'Leukemia, Myelogenous, Chronic, BCR-ABL Positive' };
const LEUKEMIA: MeshHeading = { id: 'D007938', term: 'Leukemia' };
const ALZHEIMER: MeshHeading = { id: 'D000544', term: 'Alzheimer Disease' };

function groupsFromText(...conditions: string[]): string[] {
  const grouping = assignConditionGroups(conditions, [], []);
  expect(grouping.source).toBe('text');
  return grouping.groups;
}

describe('assignConditionGroups with MeSH terms', () => {
  it('uses the broader headings above the assigned terms', () => {
    expect(assignConditionGroups(['CML'], [CHRONIC_MYELOID_LEUKEMIA], [LEUKEMIA, NEOPLASMS])).toEqual({
      groups: ['leukemia'],
      source: 'mesh',
    });
  });

  it('puts a cancer outside every group in "several or unspecified"', () => {
    const solidTumors: MeshHeading = { id: 'D009369', term: 'Neoplasms' };
    expect(assignConditionGroups(['Solid Tumor'], [solidTumors], []).groups).toEqual(['several-or-unspecified-cancers']);
  });

  it('puts a condition that is not cancer in "other condition"', () => {
    expect(assignConditionGroups(['Alzheimer Disease'], [ALZHEIMER], []).groups).toEqual(['other-condition']);
  });

  it('never reads the condition text when MeSH terms exist', () => {
    expect(assignConditionGroups(['Breast Cancer'], [ALZHEIMER], []).groups).toEqual(['other-condition']);
  });
});

describe('assignConditionGroups from the condition text', () => {
  it('matches an organ word only together with a cancer word', () => {
    expect(groupsFromText('Breast Cancer')).toEqual(['breast']);
    expect(groupsFromText('Breast Feeding')).toEqual(['unclassified']);
  });

  it('matches abbreviations case-sensitively as whole words', () => {
    expect(groupsFromText('Relapsed ALL')).toEqual(['leukemia']);
    expect(groupsFromText('All Patients Undergoing Surgery')).toEqual(['unclassified']);
    expect(groupsFromText('HCC')).toEqual(['digestive']);
  });

  it('matches organ words from the start of a word', () => {
    expect(groupsFromText('Behavioral Symptoms in Cancer Survivors')).toEqual(['several-or-unspecified-cancers']);
    expect(groupsFromText('Adrenal Cancer')).toEqual(['several-or-unspecified-cancers']);
    expect(groupsFromText('Renal Cell Carcinoma')).toEqual(['urologic']);
  });

  it('reads "GI" as the digestive system only next to a cancer word', () => {
    expect(groupsFromText('GI Cancers')).toEqual(['digestive']);
    expect(groupsFromText('GI Bleeding')).toEqual(['unclassified']);
  });

  it('lists the groups in vocabulary order', () => {
    expect(groupsFromText('Prostate Cancer', 'Lung Cancer', 'Leukemia')).toEqual(['leukemia', 'lung', 'prostate']);
  });
});

describe('condition groups of real trials', () => {
  it('groups a trial without MeSH terms from its text', () => {
    const trial = normalizeFixture(FIXTURES.textGroupedBreast);
    expect(trial.meshTerms).toEqual([]);
    expect(trial.conditionGroupSource).toBe('text');
    expect(trial.conditionGroups).toEqual(['breast']);
  });

  it('recognizes a liver cancer named only "HCC"', () => {
    expect(normalizeFixture(FIXTURES.hccStartPassedSiteNotYetRecruiting).conditionGroups).toEqual(['digestive']);
  });

  it('places a basket trial in six groups', () => {
    expect(normalizeFixture(FIXTURES.sixConditionGroups).conditionGroups).toHaveLength(6);
  });

  it('keeps a trial that matches no rule, as "unclassified"', () => {
    expect(normalizeFixture(FIXTURES.unclassified).conditionGroups).toEqual(['unclassified']);
  });
});

describe('conditionGroup vocabulary', () => {
  it('lists every group of the contract once, in contract order', () => {
    expect(GLOSSARY.vocabularies.conditionGroup.map((value) => value.code)).toEqual(ConditionGroupIdSchema.options);
  });
});
