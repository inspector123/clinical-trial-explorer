import type { Glossary, RegistryDate, TrialDetail } from '@shared/contract';
import type { FieldPath } from '@shared/fields';
import { explainField, valueAnchor, vocabularyOf } from './glossary';

/** How many trials report one field, for the About page. */
export interface CompletenessRow {
  label: string;
  /** Glossary anchor of the field, when the glossary explains it. */
  anchor: string | null;
  /** Trials whose record gives a value. */
  reported: number;
  /** Trials the field applies to. */
  applicable: number;
  /** Which trials the field applies to, when that is not all of them. */
  scope: string | null;
}

interface Check {
  /** A field the glossary explains, or a plain label for text fields it does not. */
  field: FieldPath | { label: string };
  isReported: (trial: TrialDetail) => boolean;
  appliesTo?: { scope: string; test: (trial: TrialDetail) => boolean };
}

const INTERVENTIONAL = { scope: 'interventional studies', test: (trial: TrialDetail) => trial.studyType === 'INTERVENTIONAL' };
const OBSERVATIONAL = { scope: 'observational studies', test: (trial: TrialDetail) => trial.studyType === 'OBSERVATIONAL' };

const CHECKS: Check[] = [
  { field: 'phase', isReported: (trial) => trial.phase !== null, appliesTo: INTERVENTIONAL },
  { field: 'fredHutchSiteStatus', isReported: (trial) => trial.fredHutchSiteStatus !== null },
  { field: 'enrollment', isReported: (trial) => trial.enrollment !== null },
  { field: 'ageGroups', isReported: (trial) => trial.ageGroups !== null },
  { field: 'sex', isReported: (trial) => trial.sex !== null },
  { field: 'acceptsHealthyVolunteers', isReported: (trial) => trial.acceptsHealthyVolunteers !== null },
  { field: 'meshTerms', isReported: (trial) => trial.meshTerms.length > 0 },
  { field: { label: 'Official title' }, isReported: (trial) => trial.officialTitle !== null },
  { field: { label: 'Detailed description' }, isReported: (trial) => trial.detailedDescription !== null },
  { field: 'eligibilityCriteria', isReported: (trial) => trial.eligibilityCriteria !== null },
  { field: 'primaryOutcomes', isReported: (trial) => trial.primaryOutcomes.length > 0 },
  { field: 'startDate', isReported: (trial) => trial.startDate !== null },
  { field: 'primaryCompletionDate', isReported: (trial) => trial.primaryCompletionDate !== null },
  { field: 'completionDate', isReported: (trial) => trial.completionDate !== null },
  {
    field: 'design.allocation',
    isReported: (trial) => trial.design.studyType === 'INTERVENTIONAL' && trial.design.allocation !== null,
    appliesTo: INTERVENTIONAL,
  },
  {
    field: 'design.masking',
    isReported: (trial) => trial.design.studyType === 'INTERVENTIONAL' && trial.design.masking !== null,
    appliesTo: INTERVENTIONAL,
  },
  {
    field: 'design.primaryPurpose',
    isReported: (trial) => trial.design.studyType === 'INTERVENTIONAL' && trial.design.primaryPurpose !== null,
    appliesTo: INTERVENTIONAL,
  },
  {
    field: 'design.observationalModel',
    isReported: (trial) => trial.design.studyType === 'OBSERVATIONAL' && trial.design.observationalModel !== null,
    appliesTo: OBSERVATIONAL,
  },
];

export function completenessRows(trials: readonly TrialDetail[], glossary: Glossary): CompletenessRow[] {
  return CHECKS.map((check) => {
    const applicable = check.appliesTo ? trials.filter(check.appliesTo.test) : trials;
    const named =
      typeof check.field === 'string' ? explainField(glossary, check.field) : { label: check.field.label, anchor: null };
    return {
      label: named.label,
      anchor: named.anchor,
      reported: applicable.filter(check.isReported).length,
      applicable: applicable.length,
      scope: check.appliesTo?.scope ?? null,
    };
  });
}

/** For one kind of date: how many trials give it as actual, as an estimate, without saying, or not at all. */
export interface DateCertaintyRow {
  label: string;
  anchor: string;
  actual: number;
  estimated: number;
  notStated: number;
  notReported: number;
}

const DATE_FIELDS = ['startDate', 'primaryCompletionDate', 'completionDate'] as const;

function countByType(dates: readonly (RegistryDate | null)[]): Omit<DateCertaintyRow, 'label' | 'anchor'> {
  return {
    actual: dates.filter((date) => date?.type === 'ACTUAL').length,
    estimated: dates.filter((date) => date?.type === 'ESTIMATED').length,
    notStated: dates.filter((date) => date !== null && date.type === null).length,
    notReported: dates.filter((date) => date === null).length,
  };
}

export function dateCertaintyRows(trials: readonly TrialDetail[], glossary: Glossary): DateCertaintyRow[] {
  return DATE_FIELDS.map((field) => {
    const { label, anchor } = explainField(glossary, field);
    return { label, anchor, ...countByType(trials.map((trial) => trial[field])) };
  });
}

/** How many trials carry each data note, in vocabulary order, with the note's glossary text. */
export function dataNoteCounts(
  trials: readonly TrialDetail[],
  glossary: Glossary,
): { code: string; label: string; short: string | null; anchor: string; count: number }[] {
  const vocabulary = vocabularyOf('notes');
  return glossary.vocabularies[vocabulary].map((value) => ({
    code: value.code,
    label: value.label,
    short: value.short,
    anchor: valueAnchor(vocabulary, value.code),
    count: trials.filter((trial) => trial.notes.some((note) => note === value.code)).length,
  }));
}
