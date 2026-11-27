/**
 * The rules that decide whether the pipeline publishes.
 *
 * Record rules (R1 to R6) judge one study. A study that breaks one is
 * rejected, and the manifest and the report list it with the reason.
 *
 * Dataset rules (D1 to D8) judge the whole build. If any of them fails, the
 * build exits with an error and public/data is left as it was.
 *
 * Warnings never block. They point a reviewer at data worth a look.
 */
import { isDeepStrictEqual } from 'node:util';
import type { Glossary, TrialDetail, TrialSummary } from '@shared/contract';
import { FIELDS } from '@shared/fields';
import { z } from 'zod';
import { BUILD_LIMITS } from '../config';
import { sha256Hex } from '../lib/files';
import { compareCodeUnits, dedupeIgnoringCase } from '../lib/text';
import { normalizeStudy, type NormalizedStudy } from '../normalize/normalize-study';
import { RecordRuleError } from '../normalize/record-rule-error';
import { toSummary } from '../normalize/summary';
import { RawStudySchema, StudyIdentitySchema } from '../raw/raw-schema';
import type { Snapshot, SnapshotStudy } from '../raw/snapshot';
import { GlossarySchema, ManifestSchema, TrialDetailSchema } from './schemas';

/** A dataset rule that failed. */
export interface RuleError {
  rule: string;
  message: string;
}

export interface Warning {
  rule: string;
  /** The study the warning is about, or null for the whole dataset. */
  id: string | null;
  message: string;
}

export interface Rejection {
  id: string;
  /** Each reason starts with the rule it broke, for example "R3: ...". */
  reasons: string[];
}

/** data/validation-report.json. Every list is sorted, and the report has no time of its own. */
export interface ValidationReport {
  ok: boolean;
  snapshot: { fetchedAt: string; dataTimestamp: string; totalCount: number };
  counts: { fetched: number; trials: number; rejected: number };
  rejected: Rejection[];
  errors: RuleError[];
  warnings: Warning[];
}

export type RecordResult =
  | { accepted: true; trial: TrialDetail; warnings: Warning[] }
  | { accepted: false; rejection: Rejection };

/**
 * Applies the record rules to one study file.
 *
 * R1 The study parses with RawStudySchema, and every Fred Hutch site has a status the contract knows.
 * R2 The phase list is empty, ['NA'], one phase, or two adjacent phases.
 * R3 Dates are real calendar dates, and age limits are a whole number and a unit.
 * R4 At least one site is a Fred Hutch site, which is the cohort definition.
 * R5 Arm labels are unique, and every arm an intervention names exists.
 * R6 The normalized record matches the contract exactly.
 */
export function checkRecord(study: SnapshotStudy, snapshotDate: string): RecordResult {
  const id = study.fileName.replace(/\.json$/, '');
  const reject = (reasons: string[]): RecordResult => ({ accepted: false, rejection: { id, reasons } });

  const parsed = RawStudySchema.safeParse(study.json);
  if (!parsed.success) return reject(parsed.error.issues.map((issue) => `R1: ${describeIssue(issue)}`));

  let normalized: NormalizedStudy;
  try {
    normalized = normalizeStudy(parsed.data, snapshotDate);
  } catch (error) {
    if (error instanceof RecordRuleError) return reject([`${error.rule}: ${error.message}`]);
    throw error;
  }
  const trial = normalized.detail;

  if (trial.fredHutchSites.length === 0) return reject(['R4: No site name contains Fred Hutch or Fred Hutchinson.']);

  const armProblems = armLabelProblems(trial);
  if (armProblems.length > 0) return reject(armProblems.map((problem) => `R5: ${problem}`));

  const checked = TrialDetailSchema.safeParse(trial);
  if (!checked.success) return reject(checked.error.issues.map((issue) => `R6: ${describeIssue(issue)}`));

  const warnings: Warning[] = [];
  const { decoded, unknown } = normalized.entities;
  if (decoded.length > 0) {
    warnings.push({ rule: 'html-entities', id, message: `Decoded ${listCounts(decoded)} in plain-text fields.` });
  }
  if (unknown.length > 0) {
    warnings.push({ rule: 'html-entities', id, message: `Left ${listCounts(unknown)} as written: not a known entity.` });
  }
  if (dedupeIgnoringCase(trial.conditions).length < trial.conditions.length) {
    warnings.push({ rule: 'repeated-conditions', id, message: 'The same condition is listed more than once.' });
  }
  if (normalized.unknownSiteStatuses.length > 0) {
    warnings.push({
      rule: 'unknown-site-status',
      id,
      message: `Sites other than Fred Hutch have status codes the contract does not know: ${listCounts(normalized.unknownSiteStatuses)}. They are counted but not published.`,
    });
  }
  if (trial.fredHutchSiteStatus !== trial.overallStatus) {
    warnings.push({
      rule: 'fred-hutch-site-status',
      id,
      message: `The Fred Hutch site status is ${trial.fredHutchSiteStatus ?? 'not reported'}, and the overall status is ${trial.overallStatus}.`,
    });
  }
  return { accepted: true, trial, warnings };
}

function describeIssue(issue: z.core.$ZodIssue): string {
  const path = issue.path.length > 0 ? issue.path.map(String).join('.') : 'the record';
  return `${path}: ${issue.message}`;
}

/** "&#39; (2), &amp; (1)" */
function listCounts(values: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].map(([value, count]) => `${value} (${count})`).join(', ');
}

function armLabelProblems(trial: TrialDetail): string[] {
  const labels = trial.arms.map((arm) => arm.label);
  const problems = labels
    .filter((label, index) => labels.indexOf(label) !== index)
    .map((label) => `The arm label "${label}" is used more than once.`);
  for (const intervention of trial.interventions) {
    for (const label of intervention.armLabels) {
      if (!labels.includes(label)) {
        problems.push(`The intervention "${intervention.name}" names the arm "${label}", which the study does not list.`);
      }
    }
  }
  return problems;
}

/** D1: the snapshot holds every study the API reported, once each, in a file named by its NCT ID. */
export function checkSnapshotComplete(snapshot: Snapshot): RuleError[] {
  const errors: RuleError[] = [];
  const { totalCount } = snapshot.fetch;
  if (snapshot.studies.length !== totalCount) {
    errors.push({
      rule: 'D1',
      message: `data/raw/studies holds ${snapshot.studies.length} files, but the API reported ${totalCount} studies.`,
    });
  }
  const seen = new Set<string>();
  for (const study of snapshot.studies) {
    const parsed = StudyIdentitySchema.safeParse(study.json);
    if (!parsed.success) continue; // R1 rejects the study and names the problem.
    const id = parsed.data.protocolSection.identificationModule.nctId;
    if (study.fileName !== `${id}.json`) {
      errors.push({ rule: 'D1', message: `${study.fileName} holds the study ${id}.` });
    }
    if (seen.has(id)) errors.push({ rule: 'D1', message: `The study ${id} appears more than once.` });
    seen.add(id);
  }
  return errors;
}

/** D2: every published study is recruiting, which proves that the query filter held. */
export function checkAllRecruiting(trials: readonly TrialDetail[]): RuleError[] {
  return trials
    .filter((trial) => trial.overallStatus !== 'RECRUITING')
    .map((trial) => ({ rule: 'D2', message: `${trial.id} has the overall status ${trial.overallStatus}.` }));
}

/** D3: at most 1% of the fetched studies are rejected. More means the registry or the code changed. */
export function checkRejectedShare(fetched: number, rejected: number): RuleError[] {
  const allowed = Math.floor(fetched * BUILD_LIMITS.maxRejectedShare);
  if (rejected <= allowed) return [];
  return [{ rule: 'D3', message: `${rejected} of ${fetched} studies were rejected. At most ${allowed} may be.` }];
}

/** D4: the number of published trials is close to the number measured when the cohort was chosen. */
export function checkTrialCount(count: number): RuleError[] {
  const { minTrials, maxTrials } = BUILD_LIMITS;
  if (count >= minTrials && count <= maxTrials) return [];
  return [{ rule: 'D4', message: `${count} trials would be published. The expected range is ${minTrials} to ${maxTrials}.` }];
}

/**
 * D5: trials.json and the detail files describe the same trials, and each
 * summary equals the summary fields of its detail file. Both are read back
 * from the text about to be written.
 */
export function checkSummariesMatchDetails(files: ReadonlyMap<string, string>): RuleError[] {
  const errors: RuleError[] = [];
  const summaries = JSON.parse(files.get('trials.json') ?? '[]') as TrialSummary[];
  const summaryIds = summaries.map((summary) => summary.id);
  if (new Set(summaryIds).size !== summaryIds.length) {
    errors.push({ rule: 'D5', message: 'trials.json lists the same id more than once.' });
  }

  const detailPaths = [...files.keys()].filter((path) => path.startsWith('trials/'));
  const expectedPaths = summaryIds.map((id) => `trials/${id}.json`);
  for (const path of detailPaths.filter((path) => !expectedPaths.includes(path))) {
    errors.push({ rule: 'D5', message: `${path} has no entry in trials.json.` });
  }

  for (const summary of summaries) {
    const text = files.get(`trials/${summary.id}.json`);
    if (text === undefined) {
      errors.push({ rule: 'D5', message: `${summary.id} has no detail file.` });
      continue;
    }
    const detail = JSON.parse(text) as TrialDetail;
    if (detail.id !== summary.id || !isDeepStrictEqual(summary, toSummary(detail))) {
      errors.push({ rule: 'D5', message: `The summary of ${summary.id} differs from its detail file.` });
    }
  }
  return errors;
}

/**
 * D6: the glossary explains every field and code the site shows. The glossary
 * text is complete, every path in shared/fields.ts names a field of the
 * contract, and every code in the data has an entry in its vocabulary.
 */
export function checkGlossary(trials: readonly TrialDetail[], glossary: Glossary): RuleError[] {
  return [
    ...checkGlossaryText(glossary),
    ...checkFieldPaths(Object.keys(FIELDS)),
    ...checkVocabularyCodes(trials, glossary),
  ];
}

/** The interface shows these values next to their labels, so each value needs a short explanation. */
const VOCABULARIES_THAT_NEED_SHORT_TEXT = [
  'phase',
  'status',
  'studyType',
  'allocation',
  'masking',
  'dataNote',
  'conditionGroup',
] as const;

/** No text is empty or too long, no code is listed twice, and text from the registry names its page. */
function checkGlossaryText(glossary: Glossary): RuleError[] {
  const parsed = GlossarySchema.safeParse(glossary);
  const errors: RuleError[] = parsed.success
    ? []
    : parsed.error.issues.map((issue) => ({ rule: 'D6', message: `glossary: ${describeIssue(issue)}` }));

  for (const [key, values] of Object.entries(glossary.vocabularies)) {
    const codes = values.map((value) => value.code);
    if (new Set(codes).size !== codes.length) {
      errors.push({ rule: 'D6', message: `The ${key} vocabulary lists a code more than once.` });
    }
  }
  for (const key of VOCABULARIES_THAT_NEED_SHORT_TEXT) {
    for (const value of glossary.vocabularies[key].filter((entry) => entry.short === null)) {
      errors.push({ rule: 'D6', message: `${key} ${value.code} has no short text.` });
    }
  }
  const sources = [
    ...Object.values(glossary.terms).map((term) => term.source),
    ...Object.values(glossary.vocabularies).flatMap((values) => values.map((value) => value.source)),
  ];
  if (sources.some((source) => source !== null && source.kind !== 'project' && source.url === null)) {
    errors.push({ rule: 'D6', message: 'A glossary entry copied or adapted from the registry has no URL.' });
  }
  return errors;
}

/**
 * Every path names a field of TrialDetail. Paths are checked against the
 * contract's schema rather than the data, so a snapshot that happens to hold
 * no observational study does not fail the build.
 */
export function checkFieldPaths(paths: readonly string[]): RuleError[] {
  return paths
    .filter((path) => !schemaHasPath(TrialDetailSchema, path.split('.')))
    .map((path) => ({ rule: 'D6', message: `The path ${path} in shared/fields.ts names no field of the contract.` }));
}

/** True when `keys` lead to a field, looking through lists, null values and each variant of the design. */
function schemaHasPath(schema: z.core.$ZodType, keys: readonly string[]): boolean {
  const [key, ...rest] = keys;
  if (key === undefined) return true;
  if (schema instanceof z.ZodNullable) return schemaHasPath(schema.unwrap(), keys);
  if (schema instanceof z.ZodArray) return schemaHasPath(schema.element, keys);
  if (schema instanceof z.ZodUnion) return schema.options.some((option) => schemaHasPath(option, keys));
  if (schema instanceof z.ZodObject) {
    const field = (schema.shape as Record<string, z.core.$ZodType | undefined>)[key];
    return field !== undefined && schemaHasPath(field, rest);
  }
  return false;
}

/** Every code in a field that shared/fields.ts ties to a vocabulary has an entry in that vocabulary. */
function checkVocabularyCodes(trials: readonly TrialDetail[], glossary: Glossary): RuleError[] {
  const errors: RuleError[] = [];
  for (const [path, field] of Object.entries(FIELDS)) {
    if (!('vocabulary' in field)) continue;
    const known = new Set(glossary.vocabularies[field.vocabulary].map((value) => value.code));
    const codes = new Set(trials.flatMap((trial) => valuesAtPath(trial, path)));
    for (const code of [...codes].filter((value) => !known.has(String(value)))) {
      errors.push({ rule: 'D6', message: `${path} holds ${String(code)}, which the ${field.vocabulary} vocabulary lacks.` });
    }
  }
  return errors;
}

/**
 * The values at a dotted path such as 'arms.type', looking into every list on
 * the way and at the end, so 'notes' gives each note. Missing and null values
 * are left out.
 */
function valuesAtPath(record: unknown, path: string): unknown[] {
  let values: unknown[] = [record];
  for (const key of path.split('.')) {
    values = values
      .map((value) => (typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined))
      .flatMap((value) => (Array.isArray(value) ? value : [value]));
  }
  return values.filter((value) => value !== undefined && value !== null);
}

/** D7: one organization id stands for exactly one organization name. */
export function checkOrganizationIds(trials: readonly TrialDetail[]): RuleError[] {
  const namesById = new Map<string, Set<string>>();
  for (const org of trials.flatMap((trial) => [trial.leadSponsor, ...trial.collaborators])) {
    namesById.set(org.id, (namesById.get(org.id) ?? new Set()).add(org.name));
  }
  return [...namesById]
    .filter(([, names]) => names.size > 1)
    .map(([id, names]) => ({
      rule: 'D7',
      message: `The organization id ${id} stands for ${[...names].sort(compareCodeUnits).join(' and ')}.`,
    }));
}

/** D8: the manifest counts match the files, and its checksums match the text about to be written. */
export function checkManifest(files: ReadonlyMap<string, string>): RuleError[] {
  const parsed = ManifestSchema.safeParse(JSON.parse(files.get('manifest.json') ?? 'null'));
  if (!parsed.success) {
    return parsed.error.issues.map((issue) => ({ rule: 'D8', message: `manifest.json: ${describeIssue(issue)}` }));
  }
  const manifest = parsed.data;
  const errors: RuleError[] = [];
  const trialCount = (JSON.parse(files.get('trials.json') ?? '[]') as unknown[]).length;
  const { counts } = manifest;
  if (counts.trials !== trialCount || counts.rejected !== manifest.rejected.length) {
    errors.push({ rule: 'D8', message: 'The manifest counts differ from trials.json or from its list of rejected studies.' });
  }
  if (counts.fetched !== counts.trials + counts.rejected) {
    errors.push({ rule: 'D8', message: 'The manifest counts of fetched, published and rejected studies do not add up.' });
  }

  const listed = manifest.files.map((file) => file.path);
  const written = [...files.keys()].filter((path) => path !== 'manifest.json').sort(compareCodeUnits);
  if (!isDeepStrictEqual(listed, written)) {
    errors.push({ rule: 'D8', message: 'The manifest does not list exactly the other files, sorted by path.' });
  }
  for (const file of manifest.files) {
    const text = files.get(file.path);
    if (text === undefined || file.sha256 !== sha256Hex(text) || file.bytes !== Buffer.byteLength(text, 'utf8')) {
      errors.push({ rule: 'D8', message: `The manifest entry for ${file.path} does not match the file.` });
    }
  }
  return errors;
}

/** One warning per data note, with the studies that carry it. */
export function dataNoteWarnings(trials: readonly TrialDetail[]): Warning[] {
  const idsByNote = new Map<string, string[]>();
  for (const trial of trials) {
    for (const note of trial.notes) idsByNote.set(note, [...(idsByNote.get(note) ?? []), trial.id]);
  }
  return [...idsByNote].map(([note, ids]) => ({
    rule: 'data-notes',
    id: null,
    message: `${note}: ${ids.length} ${ids.length === 1 ? 'trial' : 'trials'} (${ids.join(', ')}).`,
  }));
}
