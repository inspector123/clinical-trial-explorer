import { describe, expect, it } from 'vitest';
import { toJsonText } from '../lib/files';
import { RawStudySchema } from '../raw/raw-schema';
import { FIXTURE_SNAPSHOT_DATE, FIXTURES, normalizeFixture, readFixture } from '../test-fixtures/index';
import { normalizeStudy } from './normalize-study';

describe('normalizeStudy on every fixture', () => {
  // Each expected file is committed, so a change in behavior shows up as a
  // reviewable diff. Run `pnpm exec vitest run pipeline -u` to accept one.
  it.each(Object.entries(FIXTURES))('%s (%s) matches its expected file', async (_caseName, nctId) => {
    await expect(toJsonText(normalizeFixture(nctId))).toMatchFileSnapshot(`../test-fixtures/expected/${nctId}.json`);
  });
});

describe('normalizeStudy on the case each fixture stands for', () => {
  it('keeps a typical phase 1/2 industry trial whole', () => {
    const trial = normalizeFixture(FIXTURES.phase1And2Industry);
    expect(trial.phase).toBe('PHASE1_PHASE2');
    expect(trial.leadSponsor.class).toBe('INDUSTRY');
    expect(trial.registryUrl).toBe(`https://clinicaltrials.gov/study/${trial.id}`);
  });

  it('keeps phase "Not Applicable" and records that no MeSH terms were assigned', () => {
    const trial = normalizeFixture(FIXTURES.singleSiteNoPhaseNoMesh);
    expect(trial.phase).toBe('NA');
    expect(trial.siteCount).toBe(1);
    expect(trial.meshTerms).toEqual([]);
    expect(trial.conditionGroupSource).toBe('text');
  });

  it('notes an estimated start that has passed and a Fred Hutch site that has not opened', () => {
    const trial = normalizeFixture(FIXTURES.hccStartPassedSiteNotYetRecruiting);
    expect(trial.startDate?.type).toBe('ESTIMATED');
    expect(trial.notes).toContain('START_ESTIMATE_PASSED');
    expect(trial.fredHutchSiteStatus).toBe('NOT_YET_RECRUITING');
  });

  it('gives an observational study no phase, an observational design and a missing primary completion date', () => {
    const trial = normalizeFixture(FIXTURES.observationalNoPrimaryCompletion);
    expect(trial.phase).toBe('NOT_COLLECTED');
    expect(trial.design.studyType).toBe('OBSERVATIONAL');
    expect(trial.primaryCompletionDate).toBeNull();
    expect(trial.startDate?.value.startsWith('2006')).toBe(true);
  });

  it('keeps a start date that does not say actual or estimated, with type null', () => {
    expect(normalizeFixture(FIXTURES.untypedStartDate).startDate?.type).toBeNull();
  });

  it('flags placeholder enrollment counts and keeps them as entered', () => {
    const large = normalizeFixture(FIXTURES.enrollment99999);
    expect(large.enrollment?.count).toBe(99_999);
    expect(large.notes).toContain('ENROLLMENT_PLACEHOLDER');
    const small = normalizeFixture(FIXTURES.enrollment9999Unclassified);
    expect(small.enrollment?.count).toBe(9_999);
    expect(small.notes).toContain('ENROLLMENT_PLACEHOLDER');
  });

  it('decodes HTML entities in plain text and reports them', () => {
    const raw = RawStudySchema.parse(readFixture(FIXTURES.htmlEntity));
    const { detail, entities } = normalizeStudy(raw, FIXTURE_SNAPSHOT_DATE);
    expect(detail.conditions).toContain("Alzheimer's Disease (AD)");
    expect(entities.decoded).toEqual(['&#39;', '&#39;']);
  });

  it('decodes a keyword that was encoded twice', () => {
    expect(normalizeFixture(FIXTURES.doubleEncodedEntity).keywords).toContain(
      'Receptor, ErbB-2 / antagonists & inhibitors',
    );
  });

  it('flags a passed primary completion estimate and a record not confirmed for over 12 months', () => {
    expect(normalizeFixture(FIXTURES.completionPassedStaleVerification).notes).toEqual([
      'PRIMARY_COMPLETION_ESTIMATE_PASSED',
      'STATUS_NOT_VERIFIED_12_MONTHS',
    ]);
  });

  it('keeps every intervention in the detail but lists each name once in the summary fields', () => {
    const trial = normalizeFixture(FIXTURES.repeatedIntervention);
    const lowerCaseNames = trial.interventions.map((intervention) => intervention.name.toLowerCase());
    expect(new Set(lowerCaseNames).size).toBeLessThan(lowerCaseNames.length);
    expect(trial.interventionNames).toHaveLength(new Set(lowerCaseNames).size);
  });

  it('gives a study without arms an empty list of arms', () => {
    const trial = normalizeFixture(FIXTURES.noArms);
    expect(trial.arms).toEqual([]);
    expect(trial.interventions.flatMap((intervention) => intervention.armLabels)).toEqual([]);
  });

  it('gives null when the record does not say whether healthy volunteers are accepted', () => {
    expect(normalizeFixture(FIXTURES.healthyVolunteersNotReported).acceptsHealthyVolunteers).toBeNull();
  });

  it('records posted results', () => {
    expect(normalizeFixture(FIXTURES.resultsPosted).hasResults).toBe(true);
  });

  it('keeps the organization type UNKNOWN as a code', () => {
    const trial = normalizeFixture(FIXTURES.collaboratorClassUnknown);
    expect(trial.collaborators.map((collaborator) => collaborator.class)).toContain('UNKNOWN');
  });

  it('reads an age limit written with the singular "Year"', () => {
    const trial = normalizeFixture(FIXTURES.singularYearAge);
    expect([trial.minimumAge, trial.maximumAge]).toContainEqual({ value: 1, unit: 'YEARS' });
  });
});
