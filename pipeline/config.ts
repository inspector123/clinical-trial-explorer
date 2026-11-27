/**
 * Settings for the data pipeline: which studies form the cohort, which fields
 * are fetched, where files live, and the limits that make a run fail.
 */
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));

export const STUDIES_ENDPOINT = 'https://clinicaltrials.gov/api/v2/studies';
export const VERSION_ENDPOINT = 'https://clinicaltrials.gov/api/v2/version';

/** The registry page of one study. */
export function registryUrl(nctId: string): string {
  return `https://clinicaltrials.gov/study/${nctId}`;
}

/**
 * The fields the site uses. Locations are limited to facility, city, state,
 * country and status, so the names, phone numbers and email addresses of
 * study staff are never fetched. Each record page links to the official
 * record for contact details instead.
 */
export const API_FIELDS = [
  'NCTId',
  'BriefTitle',
  'OfficialTitle',
  'Acronym',
  'StatusModule',
  'LeadSponsor',
  'Collaborator',
  'BriefSummary',
  'DetailedDescription',
  'ConditionsModule',
  'DesignModule',
  'ArmsInterventionsModule',
  'PrimaryOutcome',
  'EligibilityModule',
  'LocationFacility',
  'LocationStatus',
  'LocationCity',
  'LocationState',
  'LocationCountry',
  'ConditionBrowseModule',
  'HasResults',
] as const;

/** Parameters that shape every response: the field list and Markdown for long text. */
export const RESPONSE_PARAMS = {
  fields: API_FIELDS.join('|'),
  markupFormat: 'markdown',
} as const;

/** Parameters of the cohort request. Paging adds pageToken and changes nothing else. */
export const COHORT_PARAMS = {
  'query.locn': '"Fred Hutch" OR "Fred Hutchinson"',
  'filter.overallStatus': 'RECRUITING',
  countTotal: 'true',
  // The largest page the API allows, so today the cohort arrives in one request.
  pageSize: '1000',
  ...RESPONSE_PARAMS,
} as const;

/**
 * How the site names the cohort. "Recruiting" describes each study as a
 * whole: 27 of the 345 studies were recruiting elsewhere but not at their
 * Fred Hutch site when this was written, so the title does not claim more.
 */
export const COHORT = {
  title: 'Recruiting studies with a site at Fred Hutch',
  definition:
    'This is every study on ClinicalTrials.gov whose overall status is Recruiting and that lists at least one ' +
    'study site whose name contains “Fred Hutch” or “Fred Hutchinson”.',
} as const;

/**
 * A facility name that belongs to Fred Hutch. The registry spells the one
 * institution in dozens of ways, such as "Fred Hutch/University of Washington
 * Cancer Consortium" and "Fred Hutchinson Cancer Center ( Site 0013)".
 */
export const FRED_HUTCH_FACILITY = /fred\s*hutch/i;

export const FETCH_LIMITS = {
  /** A guard against a paging loop. The cohort fits in one page today. */
  maxPages: 5,
  pageDelayMs: 1_000,
  requestTimeoutMs: 60_000,
  /** Waits before each retry of a failed request. */
  retryWaitsMs: [2_000, 4_000, 8_000, 16_000],
  /** The longest Retry-After wait the fetch honors. */
  maxRetryAfterMs: 60_000,
} as const;

export const BUILD_LIMITS = {
  /** The share of fetched records that may be rejected before the build fails (rule D3). */
  maxRejectedShare: 0.01,
  /**
   * The number of published trials must stay within 80% and 200% of the 345
   * trials measured on 2026-11-27 (rule D4). A count outside this range means
   * the query or the registry changed, and a person should look before publishing.
   */
  minTrials: 276,
  maxTrials: 690,
} as const;

export const PATHS = {
  /** The raw snapshot: fetch.json and one file per study, exactly as received. */
  rawDir: join(REPO_ROOT, 'data/raw'),
  /** The files the site reads. */
  publicDataDir: join(REPO_ROOT, 'public/data'),
  validationReport: join(REPO_ROOT, 'data/validation-report.json'),
  fixtureStudiesDir: join(REPO_ROOT, 'pipeline/test-fixtures/studies'),
  /** Scratch space for tests. Git ignores it. */
  testOutputDir: join(REPO_ROOT, 'pipeline/.test-output'),
} as const;
