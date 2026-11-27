/**
 * pnpm data:fetch: copies the cohort from ClinicalTrials.gov into data/raw.
 *
 * This and pnpm data:fixtures are the only commands that use the network.
 * The new snapshot replaces data/raw only after every check has passed, so a
 * failed fetch leaves the previous snapshot in place.
 */
import { PATHS } from './config';
import { replaceFolder } from './lib/files';
import { fetchCohort } from './raw/registry-api';
import { snapshotFiles } from './raw/snapshot';

async function main(): Promise<void> {
  const cohort = await fetchCohort({ log: (message) => console.log(message) });
  await replaceFolder(PATHS.rawDir, snapshotFiles(cohort));

  const { record } = cohort;
  console.log(`Fetched ${cohort.studies.length} studies. The API reported a total of ${record.totalCount}.`);
  console.log(`Pages: ${record.pageCount}. API version: ${record.apiVersion}. Data timestamp: ${record.dataTimestamp}.`);
  console.log(`Wrote ${PATHS.rawDir}.`);
}

try {
  await main();
} catch (error) {
  console.error(`The fetch failed, and data/raw is unchanged. ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
