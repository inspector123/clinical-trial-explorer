/**
 * Requests to the ClinicalTrials.gov API: the whole cohort for the snapshot,
 * and single studies for the test fixtures.
 */
import { z } from 'zod';
import { COHORT_PARAMS, FETCH_LIMITS, RESPONSE_PARAMS, STUDIES_ENDPOINT, VERSION_ENDPOINT } from '../config';
import { getJson, sleep, type HttpOptions } from '../lib/http';
import { compareCodeUnits } from '../lib/text';
import { StudyIdentitySchema, type FetchRecord } from './raw-schema';

const VersionSchema = z.object({ apiVersion: z.string().min(1), dataTimestamp: z.string().min(1) });

const StudiesPageSchema = z.object({
  totalCount: z.number().int().nonnegative().optional(),
  studies: z.array(z.unknown()),
  nextPageToken: z.string().min(1).optional(),
});

/** A study exactly as the API returned it, with its NCT ID read out. */
export interface FetchedStudy {
  id: string;
  json: unknown;
}

export interface FetchedCohort {
  record: FetchRecord;
  /** Sorted by id. */
  studies: FetchedStudy[];
}

export interface FetchOptions extends HttpOptions {
  /** The pause between pages. Tests set it to 0. */
  pageDelayMs?: number;
}

/**
 * Fetches every study in the cohort.
 *
 * The registry's data version is read before and after the studies. If it
 * changed in between, the registry refreshed during the fetch and the pages
 * may mix two versions, so the fetch starts again once.
 */
export async function fetchCohort(options: FetchOptions = {}): Promise<FetchedCohort> {
  const log = options.log ?? (() => {});
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const before = VersionSchema.parse(await getJson(VERSION_ENDPOINT, options));
    const fetchedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const pages = await fetchAllPages(options);
    const after = VersionSchema.parse(await getJson(VERSION_ENDPOINT, options));

    if (after.dataTimestamp === before.dataTimestamp) {
      const record: FetchRecord = {
        endpoint: STUDIES_ENDPOINT,
        params: sortedParams(COHORT_PARAMS),
        fetchedAt,
        apiVersion: before.apiVersion,
        dataTimestamp: before.dataTimestamp,
        totalCount: pages.totalCount,
        pageCount: pages.pageCount,
      };
      return { record, studies: identifyStudies(pages.studies, pages.totalCount) };
    }
    log(`The registry refreshed its data during the fetch (${before.dataTimestamp} to ${after.dataTimestamp}).`);
  }
  throw new Error('The registry refreshed its data during two fetches in a row. Try again later.');
}

async function fetchAllPages(
  options: FetchOptions,
): Promise<{ studies: unknown[]; totalCount: number; pageCount: number }> {
  const studies: unknown[] = [];
  let totalCount: number | undefined;
  let pageToken: string | undefined;

  for (let page = 1; page <= FETCH_LIMITS.maxPages; page += 1) {
    if (page > 1) await sleep(options.pageDelayMs ?? FETCH_LIMITS.pageDelayMs);
    const body = StudiesPageSchema.parse(await getJson(cohortUrl(pageToken), options));
    // countTotal=true makes the API report the total on the first page only.
    totalCount ??= body.totalCount;
    studies.push(...body.studies);
    options.log?.(`Page ${page}: ${body.studies.length} studies.`);

    if (body.nextPageToken === undefined) {
      if (totalCount === undefined) throw new Error('The API did not report totalCount.');
      return { studies, totalCount, pageCount: page };
    }
    pageToken = body.nextPageToken;
  }
  throw new Error(`Stopped after ${FETCH_LIMITS.maxPages} pages. The cohort is larger than expected.`);
}

/** Checks that the pages hold the whole cohort once, and returns the studies sorted by id. */
function identifyStudies(studies: unknown[], totalCount: number): FetchedStudy[] {
  if (studies.length !== totalCount) {
    throw new Error(`Received ${studies.length} studies, but the API reported a total of ${totalCount}.`);
  }
  const identified = studies.map((json, index) => {
    const parsed = StudyIdentitySchema.safeParse(json);
    if (!parsed.success) throw new Error(`Study ${index + 1} of ${studies.length} has no valid NCT ID.`);
    return { id: parsed.data.protocolSection.identificationModule.nctId, json };
  });

  const seen = new Set<string>();
  for (const { id } of identified) {
    if (seen.has(id)) throw new Error(`The API returned ${id} more than once.`);
    seen.add(id);
  }
  return identified.sort((a, b) => compareCodeUnits(a.id, b.id));
}

/** Fetches one study with the same fields and markup as the cohort. */
export async function fetchStudy(nctId: string, options: HttpOptions = {}): Promise<unknown> {
  const url = new URL(`${STUDIES_ENDPOINT}/${encodeURIComponent(nctId)}`);
  for (const [key, value] of Object.entries(RESPONSE_PARAMS)) url.searchParams.set(key, value);
  return getJson(url.href, options);
}

export function cohortUrl(pageToken?: string): string {
  const url = new URL(STUDIES_ENDPOINT);
  for (const [key, value] of Object.entries(sortedParams(COHORT_PARAMS))) url.searchParams.set(key, value);
  if (pageToken !== undefined) url.searchParams.set('pageToken', pageToken);
  return url.href;
}

function sortedParams(params: Readonly<Record<string, string>>): Record<string, string> {
  const keys = Object.keys(params).sort(compareCodeUnits);
  return Object.fromEntries(keys.map((key) => [key, params[key]!]));
}
