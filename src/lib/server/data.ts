import 'server-only';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Glossary, Manifest, TrialDetail, TrialSummary } from '@shared/contract';

/**
 * Build-time reads of the files in public/data. Pages call these while
 * `next build` renders them, so the browser never fetches detail files.
 * The files were validated by the pipeline before they were written.
 */

const DATA_DIR = path.join(process.cwd(), 'public', 'data');

function readJson<T>(relativePath: string): T {
  return JSON.parse(readFileSync(path.join(DATA_DIR, relativePath), 'utf8')) as T;
}

let manifest: Manifest | undefined;
let glossary: Glossary | undefined;
let summaries: TrialSummary[] | undefined;

export function getManifest(): Manifest {
  if (!manifest) {
    const read = readJson<Manifest>('manifest.json');
    // A new schema version needs code changes in the site, so the build stops here.
    if (read.schemaVersion !== 1) throw new Error(`Unexpected manifest schemaVersion ${String(read.schemaVersion)}.`);
    manifest = read;
  }
  return manifest;
}

export function getGlossary(): Glossary {
  glossary ??= readJson<Glossary>('glossary.json');
  return glossary;
}

export function getSummaries(): TrialSummary[] {
  summaries ??= readJson<TrialSummary[]>('trials.json');
  return summaries;
}

/**
 * Reads one trial's detail file. A missing file stops the build with the
 * trial's id, so every trial that the chart counts has a page.
 */
export function getTrialDetail(id: string): TrialDetail {
  try {
    return readJson<TrialDetail>(path.join('trials', `${id}.json`));
  } catch (error) {
    throw new Error(`No readable detail file for trial ${id} in public/data/trials.`, { cause: error });
  }
}

/** The entry of manifest.files for one data file, for its checksum. */
export function getFileEntry(relativePath: string): Manifest['files'][number] {
  const entry = getManifest().files.find((file) => file.path === relativePath);
  if (!entry) throw new Error(`manifest.json lists no file ${relativePath}.`);
  return entry;
}
