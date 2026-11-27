/**
 * pnpm data:fixtures: refetches the studies listed in
 * pipeline/test-fixtures/index.ts, with the same fields and markup as the
 * snapshot, and writes them to pipeline/test-fixtures/studies.
 *
 * Run it only to add or replace a fixture. The expected files of the
 * normalization tests may change with it; review that diff.
 */
import { FETCH_LIMITS, PATHS } from './config';
import { replaceFolder, toJsonText } from './lib/files';
import { sleep } from './lib/http';
import { fetchStudy } from './raw/registry-api';
import { FIXTURES } from './test-fixtures/index';

async function main(): Promise<void> {
  const files = new Map<string, string>();
  for (const [caseName, nctId] of Object.entries(FIXTURES)) {
    if (files.size > 0) await sleep(FETCH_LIMITS.pageDelayMs);
    files.set(`${nctId}.json`, toJsonText(await fetchStudy(nctId, { log: (message) => console.log(message) })));
    console.log(`Fetched ${nctId} (${caseName}).`);
  }
  await replaceFolder(PATHS.fixtureStudiesDir, files);
  console.log(`Wrote ${files.size} fixtures to ${PATHS.fixtureStudiesDir}.`);
}

try {
  await main();
} catch (error) {
  console.error(`The fixtures were not changed. ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
