import type { DataNote, Glossary, RegistryDate, TrialDetail } from '@shared/contract';
import type { FieldPath } from '@shared/fields';
import { formatAgeRange, formatCount, formatDate } from './format';
import { codeEntry, explainCode, explainField, type Explained } from './glossary';
import { explainPhaseCategory, phaseCategory } from './phase';

/**
 * One row of a facts list on a trial page. Every row renders even when the
 * record leaves the value out: a null value prints "Not reported".
 */
export interface Fact {
  /** The field path in shared/fields.ts. */
  id: FieldPath;
  /** The field's label from the glossary. */
  label: string;
  /** The value as text; a list renders as a list. */
  value: string | readonly string[] | null;
  /** Muted words after the value, such as whether a date is an estimate. */
  qualifier: string | null;
  /** One plain line under the value. */
  explanation: string | null;
  /** The glossary entry behind "More about": the value's own entry when it has one. */
  more: { label: string; anchor: string };
  /** Data notes that tell the reader to treat this value with care. */
  notes: Explained[];
}

/** Which value each data note qualifies. */
const NOTE_FIELD: Record<DataNote, FieldPath> = {
  START_ESTIMATE_PASSED: 'startDate',
  PRIMARY_COMPLETION_ESTIMATE_PASSED: 'primaryCompletionDate',
  STATUS_NOT_VERIFIED_12_MONTHS: 'statusVerified',
  ENROLLMENT_PLACEHOLDER: 'enrollment',
};

/** A row whose value is free text or a list, explained by the field's glossary term. */
function plainFact(
  trial: TrialDetail,
  glossary: Glossary,
  field: FieldPath,
  value: Fact['value'],
  qualifier: string | null = null,
): Fact {
  const term = explainField(glossary, field);
  return {
    id: field,
    label: term.label,
    value,
    qualifier,
    explanation: term.short,
    more: { label: term.label, anchor: term.anchor },
    notes: trial.notes
      .filter((note) => NOTE_FIELD[note] === field)
      .map((note) => explainCode(glossary, 'notes', note)),
  };
}

/** A row whose value is a registry code, explained by that code's glossary entry. */
function codedFact(trial: TrialDetail, glossary: Glossary, field: FieldPath, code: string | null): Fact {
  if (code === null) return plainFact(trial, glossary, field, null);
  const value = explainCode(glossary, field, code);
  const base = plainFact(trial, glossary, field, value.label);
  // The link names the field ("More about Sex") and lands on the value's own entry.
  return { ...base, explanation: value.short ?? base.explanation, more: { label: base.label, anchor: value.anchor } };
}

/** "Estimated" or "Actual" from the glossary, or a plain statement when the record does not say. */
function dateTypeWords(glossary: Glossary, field: FieldPath, type: 'ACTUAL' | 'ESTIMATED' | null): string {
  return type === null ? 'Not stated whether actual or estimated' : codeEntry(glossary, field, type).label;
}

function registryDateFact(
  trial: TrialDetail,
  glossary: Glossary,
  field: 'startDate' | 'primaryCompletionDate' | 'completionDate',
  date: RegistryDate | null,
): Fact {
  if (date === null) return plainFact(trial, glossary, field, null);
  const qualifier = dateTypeWords(glossary, `${field}.type`, date.type);
  return plainFact(trial, glossary, field, formatDate(date.value), qualifier);
}

/** The first facts a reader needs: what kind of study it is, who it is for, and who runs it. */
export function keyFacts(trial: TrialDetail, glossary: Glossary): Fact[] {
  const phase = explainPhaseCategory(glossary, phaseCategory(trial));
  const enrollment = trial.enrollment;
  const sponsorClass = trial.leadSponsor.class;

  return [
    {
      ...plainFact(trial, glossary, 'phase', phase.label),
      explanation: phase.short,
      more: { label: explainField(glossary, 'phase').label, anchor: phase.anchor },
    },
    codedFact(trial, glossary, 'studyType', trial.studyType),
    plainFact(trial, glossary, 'conditions', trial.conditions),
    {
      ...plainFact(
        trial,
        glossary,
        'conditionGroups',
        trial.conditionGroups.map((group) => codeEntry(glossary, 'conditionGroups', group).label),
      ),
      // Says whether the groups come from the registry's MeSH terms or from the condition text.
      explanation: codeEntry(glossary, 'conditionGroupSource', trial.conditionGroupSource).short,
    },
    plainFact(trial, glossary, 'minimumAge', formatAgeRange(trial.minimumAge, trial.maximumAge)),
    plainFact(
      trial,
      glossary,
      'ageGroups',
      trial.ageGroups?.length ? trial.ageGroups.map((group) => codeEntry(glossary, 'ageGroups', group).label) : null,
    ),
    codedFact(trial, glossary, 'sex', trial.sex),
    plainFact(
      trial,
      glossary,
      'acceptsHealthyVolunteers',
      trial.acceptsHealthyVolunteers === null ? null : trial.acceptsHealthyVolunteers ? 'Yes' : 'No',
    ),
    plainFact(
      trial,
      glossary,
      'enrollment',
      enrollment && formatCount(enrollment.count, 'participant', 'participants'),
      enrollment && dateTypeWords(glossary, 'enrollment.type', enrollment.type),
    ),
    plainFact(
      trial,
      glossary,
      'leadSponsor',
      trial.leadSponsor.name,
      sponsorClass && `(${codeEntry(glossary, 'leadSponsor.class', sponsorClass).label})`,
    ),
    plainFact(
      trial,
      glossary,
      'collaborators',
      trial.collaborators.length > 0 ? trial.collaborators.map((organization) => organization.name) : 'None listed',
    ),
    codedFact(trial, glossary, 'overallStatus', trial.overallStatus),
    siteStatusFact(trial, glossary),
    plainFact(trial, glossary, 'id', trial.id),
  ];
}

/**
 * The Fred Hutch site's status. The status vocabulary's explanations describe
 * a whole study, so this row uses the field's own explanation, and says so
 * when the site's status differs from the study's overall status.
 */
function siteStatusFact(trial: TrialDetail, glossary: Glossary): Fact {
  const fact = codedFact(trial, glossary, 'fredHutchSiteStatus', trial.fredHutchSiteStatus);
  const differs = trial.fredHutchSiteStatus !== null && trial.fredHutchSiteStatus !== trial.overallStatus;
  const overall = codeEntry(glossary, 'overallStatus', trial.overallStatus).label;
  return {
    ...fact,
    explanation: explainField(glossary, 'fredHutchSiteStatus').short,
    qualifier: differs ? `(different from the study’s overall status, “${overall}”)` : null,
  };
}

/** How the study is set up. The rows depend on the study type, because each type records different design fields. */
export function designFacts(trial: TrialDetail, glossary: Glossary): Fact[] {
  const design = trial.design;
  switch (design.studyType) {
    case 'INTERVENTIONAL': {
      const masked = design.maskedParties.map((party) => codeEntry(glossary, 'design.maskedParties', party).label);
      const masking = codedFact(trial, glossary, 'design.masking', design.masking);
      return [
        codedFact(trial, glossary, 'design.allocation', design.allocation),
        codedFact(trial, glossary, 'design.interventionModel', design.interventionModel),
        { ...masking, qualifier: masked.length > 0 ? `(${masked.join(', ')})` : null },
        codedFact(trial, glossary, 'design.primaryPurpose', design.primaryPurpose),
      ];
    }
    case 'OBSERVATIONAL':
      return [
        codedFact(trial, glossary, 'design.observationalModel', design.observationalModel),
        codedFact(trial, glossary, 'design.timePerspective', design.timePerspective),
      ];
    case 'EXPANDED_ACCESS':
      return [];
  }
}

/** When the study started and is expected to end, and how current its record is. */
export function dateFacts(trial: TrialDetail, glossary: Glossary): Fact[] {
  return [
    registryDateFact(trial, glossary, 'startDate', trial.startDate),
    registryDateFact(trial, glossary, 'primaryCompletionDate', trial.primaryCompletionDate),
    registryDateFact(trial, glossary, 'completionDate', trial.completionDate),
    plainFact(trial, glossary, 'firstPosted', formatDate(trial.firstPosted)),
    plainFact(trial, glossary, 'lastUpdatePosted', formatDate(trial.lastUpdatePosted)),
    plainFact(trial, glossary, 'statusVerified', formatDate(trial.statusVerified)),
  ];
}
