import type { AgeGroup, Glossary, TrialSummary } from '@shared/contract';
import { explainField, vocabularyOf } from './glossary';
import { explainPhaseCategory, PHASE_CATEGORY_ORDER, phaseCategory } from './phase';

/** The three filters. The phase filter is also the chart. */
export const FACET_IDS = ['phase', 'area', 'age'] as const;
export type FacetId = (typeof FACET_IDS)[number];

export type AgeOptionId = 'child' | 'adult' | 'older-adult' | 'not-reported';

export interface FacetOption {
  /** The value written to the URL. */
  id: string;
  label: string;
  /** One plain line shown under the label, or null in the compact filters. */
  definition: string | null;
}

export interface FacetDefinition {
  id: FacetId;
  /** Names the group of checkboxes for screen readers. */
  legend: string;
  /** In display order, which never changes while the reader filters. */
  options: FacetOption[];
}

export type Facets = Record<FacetId, FacetDefinition>;

const AGE_OPTION_OF_GROUP: Record<AgeGroup, AgeOptionId> = {
  CHILD: 'child',
  ADULT: 'adult',
  OLDER_ADULT: 'older-adult',
};

/**
 * The option ids a trial counts under in one facet. The result is never
 * empty, so no filter hides a record silently: a trial without age groups
 * counts under "not reported", and the pipeline gives every trial at least
 * one condition group ('unclassified' when no rule matched).
 */
export function facetValues(facet: FacetId, trial: TrialSummary): readonly string[] {
  switch (facet) {
    case 'phase':
      return [phaseCategory(trial)];
    case 'area':
      return trial.conditionGroups;
    case 'age':
      return trial.ageGroups?.length ? trial.ageGroups.map((group) => AGE_OPTION_OF_GROUP[group]) : ['not-reported'];
  }
}

/** Ids of the options that at least one trial counts under. */
function presentIds(facet: FacetId, trials: readonly TrialSummary[]): Set<string> {
  return new Set(trials.flatMap((trial) => facetValues(facet, trial)));
}

/**
 * Builds the three filters from the glossary and the full dataset. Only
 * options that some trial counts under get a row. Labels and explanations
 * come from the glossary; the phase chart words two rows itself (see phase.ts).
 */
export function buildFacets(glossary: Glossary, trials: readonly TrialSummary[]): Facets {
  const phases = presentIds('phase', trials);
  const areas = presentIds('area', trials);
  const ages = presentIds('age', trials);

  const phaseOptions = PHASE_CATEGORY_ORDER.filter((id) => phases.has(id)).map((id) => {
    const explained = explainPhaseCategory(glossary, id);
    return { id, label: explained.label, definition: explained.short };
  });

  const areaOptions = glossary.vocabularies[vocabularyOf('conditionGroups')]
    .filter((value) => areas.has(value.code))
    .map((value) => ({ id: value.code, label: value.label, definition: null }));

  const ageOptions: FacetOption[] = glossary.vocabularies[vocabularyOf('ageGroups')]
    .filter((value) => ages.has(AGE_OPTION_OF_GROUP[value.code as AgeGroup]))
    .map((value) => ({ id: AGE_OPTION_OF_GROUP[value.code as AgeGroup], label: value.label, definition: null }));
  if (ages.has('not-reported')) {
    ageOptions.push({ id: 'not-reported', label: 'Age group not reported', definition: null });
  }

  return {
    phase: { id: 'phase', legend: 'Filter by phase', options: phaseOptions },
    area: { id: 'area', legend: explainField(glossary, 'conditionGroups').label, options: areaOptions },
    age: { id: 'age', legend: explainField(glossary, 'ageGroups').label, options: ageOptions },
  };
}

/** The label of a selected option, for chips and suggestions. */
export function optionLabel(facets: Facets, facet: FacetId, id: string): string {
  return facets[facet].options.find((option) => option.id === id)?.label ?? id;
}

