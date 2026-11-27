/**
 * The build in memory: normalize every study, apply the rules, and render
 * the files of public/data. Nothing is written here, so data:build,
 * data:validate and data:check share one code path.
 */
import type { Glossary, TrialDetail } from '@shared/contract';
import { renderPublicFiles } from './emit/emit';
import { TERMS } from './glossary/terms';
import { VOCABULARIES } from './glossary/vocabularies';
import { compareCodeUnits } from './lib/text';
import type { Snapshot } from './raw/snapshot';
import {
  checkAllRecruiting,
  checkGlossary,
  checkManifest,
  checkOrganizationIds,
  checkRecord,
  checkRejectedShare,
  checkSnapshotComplete,
  checkSummariesMatchDetails,
  checkTrialCount,
  dataNoteWarnings,
  type Rejection,
  type RuleError,
  type ValidationReport,
  type Warning,
} from './validate/rules';

export const GLOSSARY: Glossary = { schemaVersion: 1, terms: TERMS, vocabularies: VOCABULARIES };

export interface BuiltDataset {
  report: ValidationReport;
  /** Every file of public/data, keyed by its path relative to public/data. */
  files: Map<string, string>;
}

export function buildDataset(snapshot: Snapshot): BuiltDataset {
  // The UTC day of the fetch stands in for "today" in the data notes, so the
  // same snapshot gives the same notes whenever it is built.
  const snapshotDate = snapshot.fetch.fetchedAt.slice(0, 10);

  const trials: TrialDetail[] = [];
  const rejected: Rejection[] = [];
  const warnings: Warning[] = [];
  for (const study of snapshot.studies) {
    const result = checkRecord(study, snapshotDate);
    if (result.accepted) {
      trials.push(result.trial);
      warnings.push(...result.warnings);
    } else {
      rejected.push(result.rejection);
    }
  }
  trials.sort((a, b) => compareCodeUnits(a.id, b.id));
  rejected.sort((a, b) => compareCodeUnits(a.id, b.id));
  warnings.push(...dataNoteWarnings(trials));

  const files = renderPublicFiles({ trials, rejected, glossary: GLOSSARY, fetchRecord: snapshot.fetch });
  const errors: RuleError[] = [
    ...checkSnapshotComplete(snapshot),
    ...checkAllRecruiting(trials),
    ...checkRejectedShare(snapshot.studies.length, rejected.length),
    ...checkTrialCount(trials.length),
    ...checkSummariesMatchDetails(files),
    ...checkGlossary(trials, GLOSSARY),
    ...checkOrganizationIds(trials),
    ...checkManifest(files),
  ];

  const report: ValidationReport = {
    ok: errors.length === 0,
    snapshot: {
      fetchedAt: snapshot.fetch.fetchedAt,
      dataTimestamp: snapshot.fetch.dataTimestamp,
      totalCount: snapshot.fetch.totalCount,
    },
    counts: { fetched: snapshot.studies.length, trials: trials.length, rejected: rejected.length },
    rejected,
    errors: errors.sort((a, b) => compareCodeUnits(a.rule, b.rule) || compareCodeUnits(a.message, b.message)),
    warnings: warnings.sort(
      (a, b) =>
        compareCodeUnits(a.rule, b.rule) ||
        compareCodeUnits(a.id ?? '', b.id ?? '') ||
        compareCodeUnits(a.message, b.message),
    ),
  };
  return { report, files };
}
