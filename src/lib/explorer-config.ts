import type { Glossary, Manifest, TrialSummary } from '@shared/contract';
import type { FieldPath } from '@shared/fields';
import { buildFacets, type Facets } from './facets';
import { codeEntry, explainField, vocabularyOf } from './glossary';
import { absentPhasesSentence } from './phase';
import { withBasePath } from './paths';

/** The fields a trial card labels, by their path in shared/fields.ts. */
const CARD_FIELDS = [
  'phase',
  'conditions',
  'interventionNames',
  'minimumAge',
  'sex',
  'acceptsHealthyVolunteers',
  'fredHutchSiteStatus',
  'lastUpdatePosted',
  'statusVerified',
] as const satisfies readonly FieldPath[];

/** Labels the trial cards show, taken from the glossary at build time. */
export interface CardLabels {
  /** Chart category id to label, so a card's phase matches the bar that counts it. */
  phase: Record<string, string>;
  siteStatus: Record<string, string>;
  sex: Record<string, string>;
  fields: Record<(typeof CARD_FIELDS)[number], string>;
  /** The data note shown when the sponsor has not confirmed the record for a year. */
  statusNotVerified: string;
}

/**
 * Everything the client explorer needs from the build-time files. The page
 * builds it on the server and passes it as props, so the browser downloads
 * these labels and not the whole glossary.
 */
export interface ExplorerConfig {
  facets: Facets;
  /** Names the standard phases no trial is in, or null. */
  absentPhases: string | null;
  labels: CardLabels;
  /** Trials in the published file, for "63 of 345 trials" and the count check. */
  total: number;
  /** trials.json with a version parameter, so a new release is never read from an old cache. */
  dataUrl: string;
  expectedSha256: string;
}

export function buildExplorerConfig(
  manifest: Manifest,
  glossary: Glossary,
  trials: readonly TrialSummary[],
  trialsFile: Manifest['files'][number],
): ExplorerConfig {
  const facets = buildFacets(glossary, trials);
  const statuses = glossary.vocabularies[vocabularyOf('fredHutchSiteStatus')];
  const sexes = glossary.vocabularies[vocabularyOf('sex')];

  return {
    facets,
    absentPhases: absentPhasesSentence(
      glossary,
      facets.phase.options.map((option) => option.id),
    ),
    labels: {
      phase: Object.fromEntries(facets.phase.options.map((option) => [option.id, option.label])),
      siteStatus: Object.fromEntries(statuses.map((value) => [value.code, value.label])),
      sex: Object.fromEntries(sexes.map((value) => [value.code, value.label])),
      fields: Object.fromEntries(CARD_FIELDS.map((field) => [field, explainField(glossary, field).label])) as CardLabels['fields'],
      statusNotVerified: codeEntry(glossary, 'notes', 'STATUS_NOT_VERIFIED_12_MONTHS').label,
    },
    total: manifest.counts.trials,
    dataUrl: withBasePath(`/data/trials.json?v=${trialsFile.sha256.slice(0, 12)}`),
    expectedSha256: trialsFile.sha256,
  };
}
