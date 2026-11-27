/**
 * pnpm data:build     normalizes data/raw, applies the rules and writes public/data.
 * pnpm data:validate  (--dry-run) does the same but leaves public/data alone.
 * pnpm data:check     (--check) builds in memory and fails if public/data differs
 *                     by a single byte. It writes nothing; CI runs it.
 *
 * None of them uses the network. data:build and data:validate always write
 * data/validation-report.json, also when a rule fails.
 */
import { writeFile } from 'node:fs/promises';
import { buildDataset } from './build-dataset';
import { PATHS } from './config';
import { readFolder, replaceFolder, toJsonText } from './lib/files';
import { compareCodeUnits } from './lib/text';
import { readSnapshot } from './raw/snapshot';
import type { ValidationReport } from './validate/rules';

type Mode = 'build' | 'dry-run' | 'check';

function parseMode(args: readonly string[]): Mode {
  if (args.length === 0) return 'build';
  if (args.length === 1 && args[0] === '--dry-run') return 'dry-run';
  if (args.length === 1 && args[0] === '--check') return 'check';
  throw new Error(`Unknown arguments: ${args.join(' ')}. Use no argument, --dry-run or --check.`);
}

async function main(mode: Mode): Promise<boolean> {
  const snapshot = await readSnapshot(PATHS.rawDir);
  const { report, files } = buildDataset(snapshot);
  printReport(report);
  if (mode !== 'check') {
    await writeFile(PATHS.validationReport, toJsonText(report), 'utf8');
    console.log('The full report, with every warning, is in data/validation-report.json.');
  }
  if (!report.ok) {
    console.error('Validation failed, so public/data was left unchanged.');
    return false;
  }

  if (mode === 'build') {
    await replaceFolder(PATHS.publicDataDir, files);
    console.log(`Wrote ${files.size} files to public/data.`);
  }
  if (mode === 'check') {
    const differences = compareWithFolder(files, await readFolder(PATHS.publicDataDir));
    for (const difference of differences) console.error(difference);
    if (differences.length > 0) {
      console.error('public/data differs from what data/raw and the code produce. Run pnpm data:build.');
      return false;
    }
    console.log(`public/data matches the build: ${files.size} files.`);
  }
  return true;
}

function printReport(report: ValidationReport): void {
  const { counts, snapshot } = report;
  console.log(`Snapshot fetched ${snapshot.fetchedAt}, registry data of ${snapshot.dataTimestamp}.`);
  console.log(`Studies: ${counts.fetched} fetched, ${counts.trials} published, ${counts.rejected} rejected.`);
  for (const rejection of report.rejected) console.log(`Rejected ${rejection.id}: ${rejection.reasons.join(' ')}`);
  for (const error of report.errors) console.error(`${error.rule} failed: ${error.message}`);

  const warningCounts = new Map<string, number>();
  for (const warning of report.warnings) warningCounts.set(warning.rule, (warningCounts.get(warning.rule) ?? 0) + 1);
  for (const [rule, count] of warningCounts) console.log(`Warnings (${rule}): ${count}.`);
}

/** One line per path whose bytes differ, including files that are missing or should not be there. */
function compareWithFolder(expected: ReadonlyMap<string, string>, actual: ReadonlyMap<string, Buffer>): string[] {
  const paths = [...new Set([...expected.keys(), ...actual.keys()])].sort(compareCodeUnits);
  return paths.flatMap((path) => {
    const expectedText = expected.get(path);
    const actualBytes = actual.get(path);
    if (expectedText === undefined) return [`public/data/${path}: not produced by the build`];
    if (actualBytes === undefined) return [`public/data/${path}: missing`];
    return Buffer.from(expectedText, 'utf8').equals(actualBytes) ? [] : [`public/data/${path}: differs`];
  });
}

try {
  const ok = await main(parseMode(process.argv.slice(2)));
  if (!ok) process.exitCode = 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
