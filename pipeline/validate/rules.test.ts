import type { Glossary, TrialDetail } from '@shared/contract';
import { describe, expect, it } from 'vitest';
import { buildDataset, GLOSSARY } from '../build-dataset';
import { toJsonText } from '../lib/files';
import { isFredHutchFacility } from '../normalize/sites';
import { RawStudySchema, type RawStudy } from '../raw/raw-schema';
import { FIXTURE_SNAPSHOT_DATE, FIXTURES, fixtureSnapshot, normalizeFixture, readFixture } from '../test-fixtures/index';
import {
  checkAllRecruiting,
  checkFieldPaths,
  checkGlossary,
  checkManifest,
  checkOrganizationIds,
  checkRecord,
  checkRejectedShare,
  checkSnapshotComplete,
  checkSummariesMatchDetails,
  checkTrialCount,
  type RecordResult,
} from './rules';

const TYPICAL = FIXTURES.phase1And2Industry;

/** A fresh, typed copy of a fixture study, safe to change. */
function study(nctId: string = TYPICAL): RawStudy {
  return RawStudySchema.parse(readFixture(nctId));
}

function check(json: unknown, nctId: string = TYPICAL): RecordResult {
  return checkRecord({ fileName: `${nctId}.json`, json }, FIXTURE_SNAPSHOT_DATE);
}

/** The rules a rejected record broke, or [] when it was accepted. */
function brokenRules(result: RecordResult): string[] {
  return result.accepted ? [] : [...new Set(result.rejection.reasons.map((reason) => reason.slice(0, 2)))];
}

function rulesOf(errors: readonly { rule: string }[]): string[] {
  return [...new Set(errors.map((error) => error.rule))];
}

describe('record rules', () => {
  it('accepts a typical study', () => {
    expect(check(study()).accepted).toBe(true);
  });

  it('R1 rejects a study that lacks a brief title, and names the field', () => {
    const broken = study();
    const { nctId } = broken.protocolSection.identificationModule;
    const json = { ...broken, protocolSection: { ...broken.protocolSection, identificationModule: { nctId } } };
    const result = check(json);
    expect(brokenRules(result)).toEqual(['R1']);
    const reasons = result.accepted ? [] : result.rejection.reasons;
    expect(reasons).toHaveLength(1);
    expect(reasons[0]).toMatch(/^R1: protocolSection\.identificationModule\.briefTitle: /);
  });

  it('R1 rejects an overall status the contract does not know', () => {
    const broken = study();
    const statusModule = { ...broken.protocolSection.statusModule, overallStatus: 'PAUSED' };
    const json = { ...broken, protocolSection: { ...broken.protocolSection, statusModule } };
    expect(brokenRules(check(json))).toEqual(['R1']);
  });

  it('R2 rejects phases that are not adjacent', () => {
    const broken = study();
    broken.protocolSection.designModule.phases = ['PHASE1', 'PHASE3'];
    expect(brokenRules(check(broken))).toEqual(['R2']);
  });

  it('R3 rejects a date that does not exist and a malformed age limit', () => {
    const badDate = study();
    badDate.protocolSection.statusModule.startDateStruct = { date: '2024-13', type: 'ACTUAL' };
    expect(brokenRules(check(badDate))).toEqual(['R3']);

    const badAge = study();
    badAge.protocolSection.eligibilityModule = { ...badAge.protocolSection.eligibilityModule, minimumAge: 'eighteen' };
    expect(brokenRules(check(badAge))).toEqual(['R3']);
  });

  it('R4 rejects a study with no Fred Hutch site', () => {
    const broken = study();
    const { contactsLocationsModule } = broken.protocolSection;
    contactsLocationsModule.locations = contactsLocationsModule.locations.map((location) => ({
      ...location,
      facility: 'Another Cancer Center',
    }));
    expect(brokenRules(check(broken))).toEqual(['R4']);
  });

  it('R1 rejects a Fred Hutch site status the contract does not know, because that status is published', () => {
    const broken = study();
    for (const location of broken.protocolSection.contactsLocationsModule.locations) {
      if (isFredHutchFacility(location.facility ?? '')) location.status = 'PAUSED';
    }
    expect(brokenRules(check(broken))).toEqual(['R1']);
  });

  it('only warns about an unknown status at another site, because other sites are only counted', () => {
    const changed = study(FIXTURES.phase2And3ManySites);
    const otherSite = changed.protocolSection.contactsLocationsModule.locations.find(
      (location) => !isFredHutchFacility(location.facility ?? ''),
    );
    if (otherSite === undefined) throw new Error('The fixture has no site other than Fred Hutch.');
    otherSite.status = 'PAUSED';
    const result = check(changed, FIXTURES.phase2And3ManySites);
    expect(result.accepted).toBe(true);
    expect(result.accepted ? result.warnings.map((warning) => warning.rule) : []).toContain('unknown-site-status');
  });

  it('R5 rejects an intervention that names an arm the study does not list', () => {
    const broken = study();
    const intervention = broken.protocolSection.armsInterventionsModule?.interventions?.[0];
    if (intervention === undefined) throw new Error('The fixture has no intervention.');
    intervention.armGroupLabels = ['An arm that does not exist'];
    expect(brokenRules(check(broken))).toEqual(['R5']);
  });

  it('R5 rejects two arms with the same label', () => {
    const broken = study(FIXTURES.phase2And3ManySites);
    const arms = broken.protocolSection.armsInterventionsModule?.armGroups ?? [];
    expect(arms.length).toBeGreaterThan(1);
    arms[1]!.label = arms[0]!.label;
    expect(brokenRules(check(broken, FIXTURES.phase2And3ManySites))).toEqual(['R5']);
  });

  it('R6 rejects a record that does not match the contract, such as a fractional enrollment', () => {
    const broken = study();
    broken.protocolSection.designModule.enrollmentInfo = { count: 12.5, type: 'ESTIMATED' };
    expect(brokenRules(check(broken))).toEqual(['R6']);
  });
});

describe('dataset rules', () => {
  const trials: TrialDetail[] = Object.values(FIXTURES).map(normalizeFixture);
  const { files } = buildDataset(fixtureSnapshot());

  it('pass on the fixtures, apart from the trial count', () => {
    const { report } = buildDataset(fixtureSnapshot());
    const count = Object.keys(FIXTURES).length;
    expect(report.counts).toEqual({ fetched: count, trials: count, rejected: 0 });
    expect(rulesOf(report.errors)).toEqual(['D4']);
  });

  it('D1 fails when a study file is missing or holds another study', () => {
    const snapshot = fixtureSnapshot();
    const [first, ...rest] = snapshot.studies;
    expect(rulesOf(checkSnapshotComplete({ ...snapshot, studies: rest }))).toEqual(['D1']);
    const misnamed = [{ ...first!, fileName: 'NCT00000000.json' }, ...rest];
    expect(rulesOf(checkSnapshotComplete({ ...snapshot, studies: misnamed }))).toEqual(['D1']);
  });

  it('D2 fails when a published study is not recruiting', () => {
    const closed = { ...trials[0]!, overallStatus: 'COMPLETED' as const };
    expect(rulesOf(checkAllRecruiting([closed, ...trials.slice(1)]))).toEqual(['D2']);
  });

  it('D3 fails on a fourth rejected study out of 345', () => {
    expect(checkRejectedShare(345, 3)).toEqual([]);
    expect(rulesOf(checkRejectedShare(345, 4))).toEqual(['D3']);
  });

  it('D4 fails when too few or too many trials would be published', () => {
    expect(rulesOf(checkTrialCount(275))).toEqual(['D4']);
    expect(checkTrialCount(276)).toEqual([]);
    expect(checkTrialCount(690)).toEqual([]);
    expect(rulesOf(checkTrialCount(691))).toEqual(['D4']);
  });

  it('D5 fails when a summary differs from its detail file', () => {
    expect(checkSummariesMatchDetails(files)).toEqual([]);
    const summaries = JSON.parse(files.get('trials.json')!) as { title: string }[];
    summaries[0]!.title = 'An edited title';
    const edited = new Map(files).set('trials.json', toJsonText(summaries));
    expect(rulesOf(checkSummariesMatchDetails(edited))).toEqual(['D5']);
  });

  it('D5 fails when a detail file is missing', () => {
    const missing = new Map(files);
    missing.delete(`trials/${TYPICAL}.json`);
    expect(rulesOf(checkSummariesMatchDetails(missing))).toEqual(['D5']);
  });

  it('D6 fails on a code the glossary does not explain', () => {
    expect(checkGlossary(trials, GLOSSARY)).toEqual([]);
    const unknownStatus = { ...trials[0]!, fredHutchSiteStatus: 'MAYBE' } as unknown as TrialDetail;
    const errors = checkGlossary([unknownStatus, ...trials.slice(1)], GLOSSARY);
    expect(rulesOf(errors)).toEqual(['D6']);
    expect(errors[0]?.message).toContain('fredHutchSiteStatus holds MAYBE');
  });

  it('D6 fails when a phase has no short text', () => {
    const phases = GLOSSARY.vocabularies.phase.map((value) => ({ ...value, short: null }));
    const glossary: Glossary = { ...GLOSSARY, vocabularies: { ...GLOSSARY.vocabularies, phase: phases } };
    expect(rulesOf(checkGlossary(trials, glossary))).toEqual(['D6']);
  });

  it('D6 passes on a snapshot without observational studies, since field paths are checked against the contract', () => {
    const interventional = trials.filter((trial) => trial.studyType === 'INTERVENTIONAL');
    expect(interventional.length).toBeLessThan(trials.length);
    expect(checkGlossary(interventional, GLOSSARY)).toEqual([]);
  });

  it('D6 fails on a path in shared/fields.ts that names no field of the contract', () => {
    expect(checkFieldPaths(['design.timePerspective', 'arms.type', 'notes', 'fredHutchSites.status'])).toEqual([]);
    expect(rulesOf(checkFieldPaths(['design.blinding']))).toEqual(['D6']);
  });

  it('D7 fails when two organization names share one id', () => {
    const acme = { ...trials[0]!, leadSponsor: { id: 'acme-inc', name: 'Acme, Inc.', class: 'INDUSTRY' as const } };
    const otherAcme = { ...trials[1]!, leadSponsor: { id: 'acme-inc', name: 'ACME Inc', class: 'INDUSTRY' as const } };
    expect(rulesOf(checkOrganizationIds([acme, otherAcme]))).toEqual(['D7']);
  });

  it('D8 fails when a checksum in the manifest does not match its file', () => {
    expect(checkManifest(files)).toEqual([]);
    const manifest = JSON.parse(files.get('manifest.json')!) as { files: { sha256: string }[] };
    manifest.files[0]!.sha256 = '0'.repeat(64);
    const tampered = new Map(files).set('manifest.json', toJsonText(manifest));
    expect(rulesOf(checkManifest(tampered))).toEqual(['D8']);
  });
});
