/**
 * The layout of the raw snapshot in data/raw: fetch.json, plus one file per
 * study named by its NCT ID and holding the study exactly as the API returned
 * it. One file per study keeps a refresh diff limited to the studies that
 * changed, because the API returns studies in no guaranteed order.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { toJsonText } from '../lib/files';
import { compareCodeUnits } from '../lib/text';
import { FetchRecordSchema, type FetchRecord } from './raw-schema';
import type { FetchedCohort } from './registry-api';

const FETCH_RECORD_FILE = 'fetch.json';
const STUDIES_FOLDER = 'studies';

export interface SnapshotStudy {
  /** For example "NCT01234567.json". */
  fileName: string;
  /** The parsed file. Its shape is checked by the build (rule R1). */
  json: unknown;
}

export interface Snapshot {
  fetch: FetchRecord;
  /** Sorted by file name. */
  studies: SnapshotStudy[];
}

/** The files of a snapshot, keyed by path relative to data/raw. */
export function snapshotFiles(cohort: FetchedCohort): Map<string, string> {
  const files = new Map<string, string>();
  files.set(FETCH_RECORD_FILE, toJsonText(cohort.record));
  for (const study of cohort.studies) files.set(`${STUDIES_FOLDER}/${study.id}.json`, toJsonText(study.json));
  return files;
}

export async function readSnapshot(rawDir: string): Promise<Snapshot> {
  const fetch = FetchRecordSchema.parse(await readJson(join(rawDir, FETCH_RECORD_FILE)));
  const studiesDir = join(rawDir, STUDIES_FOLDER);
  const fileNames = (await readdir(studiesDir)).filter((name) => name.endsWith('.json')).sort(compareCodeUnits);

  const studies: SnapshotStudy[] = [];
  for (const fileName of fileNames) studies.push({ fileName, json: await readJson(join(studiesDir, fileName)) });
  return { fetch, studies };
}

async function readJson(path: string): Promise<unknown> {
  const text = await readFile(path, 'utf8');
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error(`${path} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}
