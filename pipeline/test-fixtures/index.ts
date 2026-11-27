/**
 * Real studies frozen as test fixtures, named by the case each one covers.
 *
 * pnpm data:fixtures refetches them with the snapshot's field list and writes
 * pipeline/test-fixtures/studies/<id>.json. Tests read those files and never
 * use the network, and a refresh that drops a trial from the cohort cannot
 * break a test.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TrialDetail } from '@shared/contract';
import { COHORT_PARAMS, PATHS, STUDIES_ENDPOINT } from '../config';
import { compareCodeUnits } from '../lib/text';
import { normalizeStudy } from '../normalize/normalize-study';
import { RawStudySchema } from '../raw/raw-schema';
import type { Snapshot } from '../raw/snapshot';

export const FIXTURES = {
  /** A typical phase 1/2 trial led by a company. */
  phase1And2Industry: 'NCT06697184',
  /** Phase 2/3 with 117 sites in many countries. */
  phase2And3ManySites: 'NCT07155187',
  /** Led by Fred Hutch, one site, phase "Not Applicable", no MeSH terms. */
  singleSiteNoPhaseNoMesh: 'NCT06145763',
  /** No MeSH terms; the breast group comes from the condition text. */
  textGroupedBreast: 'NCT05874297',
  /** Only "HCC" names the cancer, the estimated start has passed, and the Fred Hutch site is not yet recruiting. */
  hccStartPassedSiteNotYetRecruiting: 'NCT07722741',
  /** No MeSH terms, and no condition matches a text rule. */
  unclassified: 'NCT05416307',
  /** Observational, recruiting since 2006, with no primary completion date. */
  observationalNoPrimaryCompletion: 'NCT00900198',
  /** The start date does not say whether it is actual or estimated. */
  untypedStartDate: 'NCT02143830',
  /** Planned enrollment of 99,999, a placeholder. */
  enrollment99999: 'NCT01351545',
  /** Planned enrollment of 9,999, and no group matches. */
  enrollment9999Unclassified: 'NCT01656603',
  /** Conditions written with the HTML entity &#39;. */
  htmlEntity: 'NCT06922188',
  /** A keyword encoded twice: "&amp;amp;". */
  doubleEncodedEntity: 'NCT06253871',
  /** The Fred Hutch site has completed while the study recruits elsewhere. */
  fredHutchSiteCompleted: 'NCT05548296',
  /** Four Fred Hutch sites. */
  fourFredHutchSites: 'NCT06377852',
  /** The estimated primary completion has passed, and the record was last verified over 12 months ago. */
  completionPassedStaleVerification: 'NCT06034275',
  /** The same intervention is listed more than once. */
  repeatedIntervention: 'NCT07121946',
  /** No arms or groups at all. */
  noArms: 'NCT07227155',
  /** Does not say whether healthy volunteers are accepted. */
  healthyVolunteersNotReported: 'NCT05866302',
  /** Has results posted. */
  resultsPosted: 'NCT04710576',
  /** A collaborator whose organization type is UNKNOWN. */
  collaboratorClassUnknown: 'NCT06236139',
  /** A basket trial in six condition groups. */
  sixConditionGroups: 'NCT05107674',
  /** An age limit written with the singular "Year". */
  singularYearAge: 'NCT07227571',
} as const;

/** The day the fixtures were fetched. Tests use it as the snapshot date, so the data notes stay fixed. */
export const FIXTURE_SNAPSHOT_DATE = '2026-11-27';

/** A fixture study exactly as the API returned it. */
export function readFixture(nctId: string): unknown {
  return JSON.parse(readFileSync(join(PATHS.fixtureStudiesDir, `${nctId}.json`), 'utf8')) as unknown;
}

/** A fixture study as the site reads it. */
export function normalizeFixture(nctId: string): TrialDetail {
  return normalizeStudy(RawStudySchema.parse(readFixture(nctId)), FIXTURE_SNAPSHOT_DATE).detail;
}

/** A snapshot made of every fixture, as if the cohort were these studies. */
export function fixtureSnapshot(): Snapshot {
  const ids = Object.values(FIXTURES).sort(compareCodeUnits);
  return {
    fetch: {
      endpoint: STUDIES_ENDPOINT,
      params: { ...COHORT_PARAMS },
      fetchedAt: `${FIXTURE_SNAPSHOT_DATE}T18:40:13Z`,
      apiVersion: '2.0.5',
      dataTimestamp: '2026-11-27T10:00:05',
      totalCount: ids.length,
      pageCount: 1,
    },
    studies: ids.map((id) => ({ fileName: `${id}.json`, json: readFixture(id) })),
  };
}
