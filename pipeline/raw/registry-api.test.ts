import { describe, expect, it } from 'vitest';
import { VERSION_ENDPOINT } from '../config';
import type { FetchFunction } from '../lib/http';
import { cohortUrl, fetchCohort } from './registry-api';

function study(nctId: string): unknown {
  return { protocolSection: { identificationModule: { nctId, briefTitle: `Study ${nctId}` } } };
}

interface FakeRegistry {
  /** The dataTimestamp each version request returns, in turn. */
  versions: string[];
  /** The studies response for each page token; '' is the first page. */
  pages: Record<string, unknown>;
}

/** A fake fetch that serves the version and studies endpoints and records every URL it was asked for. */
function fakeRegistry(registry: FakeRegistry): FetchFunction & { urls: string[] } {
  const fake = Object.assign(
    async (url: string) => {
      fake.urls.push(url);
      if (url === VERSION_ENDPOINT) {
        const dataTimestamp = registry.versions.shift();
        if (dataTimestamp === undefined) throw new Error('The fake registry ran out of versions.');
        return Response.json({ apiVersion: '2.0.5', dataTimestamp });
      }
      const pageToken = new URL(url).searchParams.get('pageToken') ?? '';
      return Response.json(registry.pages[pageToken]);
    },
    { urls: [] as string[] },
  );
  return fake;
}

describe('fetchCohort', () => {
  it('follows nextPageToken with otherwise identical parameters', async () => {
    const fetch = fakeRegistry({
      versions: ['2026-11-27T10:00:05', '2026-11-27T10:00:05'],
      pages: {
        '': { totalCount: 3, studies: [study('NCT00000003'), study('NCT00000001')], nextPageToken: 'second' },
        second: { studies: [study('NCT00000002')] },
      },
    });
    const cohort = await fetchCohort({ fetch, pageDelayMs: 0 });

    expect(cohort.studies.map((fetched) => fetched.id)).toEqual(['NCT00000001', 'NCT00000002', 'NCT00000003']);
    expect(cohort.record.pageCount).toBe(2);
    expect(cohort.record.totalCount).toBe(3);
    const studyUrls = fetch.urls.filter((url) => url !== VERSION_ENDPOINT);
    expect(studyUrls).toEqual([cohortUrl(), cohortUrl('second')]);
  });

  it('fails when the studies received do not add up to the reported total', async () => {
    const fetch = fakeRegistry({
      versions: ['v1', 'v1'],
      pages: { '': { totalCount: 4, studies: [study('NCT00000001'), study('NCT00000002')] } },
    });
    await expect(fetchCohort({ fetch, pageDelayMs: 0 })).rejects.toThrow('reported a total of 4');
  });

  it('fails when the same study arrives twice', async () => {
    const fetch = fakeRegistry({
      versions: ['v1', 'v1'],
      pages: { '': { totalCount: 2, studies: [study('NCT00000001'), study('NCT00000001')] } },
    });
    await expect(fetchCohort({ fetch, pageDelayMs: 0 })).rejects.toThrow('NCT00000001 more than once');
  });

  it('starts again once when the registry refreshes its data during the fetch', async () => {
    const fetch = fakeRegistry({
      versions: ['v1', 'v2', 'v2', 'v2'],
      pages: { '': { totalCount: 1, studies: [study('NCT00000001')] } },
    });
    const cohort = await fetchCohort({ fetch, pageDelayMs: 0 });
    expect(cohort.record.dataTimestamp).toBe('v2');
    expect(fetch.urls.filter((url) => url !== VERSION_ENDPOINT)).toHaveLength(2);
  });

  it('fails when the registry refreshes during the second attempt too', async () => {
    const fetch = fakeRegistry({
      versions: ['v1', 'v2', 'v2', 'v3'],
      pages: { '': { totalCount: 1, studies: [study('NCT00000001')] } },
    });
    await expect(fetchCohort({ fetch, pageDelayMs: 0 })).rejects.toThrow('two fetches in a row');
  });
});
