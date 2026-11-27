/**
 * Renders the files of public/data, including the manifest that describes
 * the others. pipeline/build.ts writes them with replaceFolder, so a failed
 * write leaves the old files in place.
 */
import type { Glossary, Manifest, TrialDetail } from '@shared/contract';
import { COHORT } from '../config';
import { sha256Hex, toJsonText } from '../lib/files';
import { compareCodeUnits } from '../lib/text';
import { toSummary } from '../normalize/summary';
import type { FetchRecord } from '../raw/raw-schema';
import type { Rejection } from '../validate/rules';

export interface PublicData {
  /** Sorted by id. */
  trials: readonly TrialDetail[];
  /** Sorted by id. */
  rejected: readonly Rejection[];
  glossary: Glossary;
  fetchRecord: FetchRecord;
}

/** Every file of public/data, keyed by its path relative to public/data. */
export function renderPublicFiles(data: PublicData): Map<string, string> {
  const files = new Map<string, string>();
  files.set('glossary.json', toJsonText(data.glossary));
  files.set('trials.json', toJsonText(data.trials.map(toSummary)));
  for (const trial of data.trials) files.set(`trials/${trial.id}.json`, toJsonText(trial));
  files.set('manifest.json', toJsonText(buildManifest(data, files)));
  return files;
}

/**
 * The manifest has no time of its own, so an unchanged snapshot always gives
 * the same bytes. When the data was copied is source.fetchedAt.
 */
function buildManifest(data: PublicData, otherFiles: ReadonlyMap<string, string>): Manifest {
  const { fetchRecord } = data;
  const paramKeys = Object.keys(fetchRecord.params).sort(compareCodeUnits);
  return {
    schemaVersion: 1,
    cohort: { title: COHORT.title, definition: COHORT.definition },
    source: {
      endpoint: fetchRecord.endpoint,
      params: Object.fromEntries(paramKeys.map((key) => [key, fetchRecord.params[key]!])),
      apiVersion: fetchRecord.apiVersion,
      dataTimestamp: fetchRecord.dataTimestamp,
      fetchedAt: fetchRecord.fetchedAt,
      totalCount: fetchRecord.totalCount,
    },
    counts: {
      fetched: data.trials.length + data.rejected.length,
      trials: data.trials.length,
      rejected: data.rejected.length,
    },
    rejected: data.rejected.map((rejection) => ({ id: rejection.id, reasons: rejection.reasons })),
    files: [...otherFiles]
      .map(([path, text]) => ({ path, bytes: Buffer.byteLength(text, 'utf8'), sha256: sha256Hex(text) }))
      .sort((a, b) => compareCodeUnits(a.path, b.path)),
  };
}
