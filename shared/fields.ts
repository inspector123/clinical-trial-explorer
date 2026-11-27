/**
 * Which glossary entry explains each field of the data contract.
 *
 * A key is a dotted path into a TrialDetail record. When the path passes
 * through an array, it applies to every element: 'arms.type' is the type of
 * each arm. `term` names the entry in glossary.terms that explains the field,
 * and `vocabulary` names the list in glossary.vocabularies that explains each
 * code the field can hold.
 *
 * The site takes field labels and code labels from the glossary through this
 * map, so the list, the chart and the record page always agree. The pipeline
 * walks the same map to prove that every code in the data has a glossary entry.
 */
import type { TermKey, VocabularyKey } from './contract';

export const FIELDS = {
  id: { term: 'nctId' },
  studyType: { term: 'studyType', vocabulary: 'studyType' },
  phase: { term: 'phase', vocabulary: 'phase' },
  overallStatus: { term: 'overallStatus', vocabulary: 'status' },
  fredHutchSiteStatus: { term: 'fredHutchSiteStatus', vocabulary: 'status' },
  conditions: { term: 'conditions' },
  conditionGroups: { term: 'conditionGroups', vocabulary: 'conditionGroup' },
  conditionGroupSource: { term: 'conditionGroups', vocabulary: 'conditionGroupSource' },
  meshTerms: { term: 'meshTerms' },
  interventionNames: { term: 'interventions' },
  interventions: { term: 'interventions' },
  'interventions.type': { term: 'interventions', vocabulary: 'interventionType' },
  arms: { term: 'arms' },
  'arms.type': { term: 'arms', vocabulary: 'armType' },
  leadSponsor: { term: 'leadSponsor' },
  'leadSponsor.class': { term: 'sponsorType', vocabulary: 'agencyClass' },
  collaborators: { term: 'collaborators' },
  'collaborators.class': { term: 'sponsorType', vocabulary: 'agencyClass' },
  enrollment: { term: 'enrollment' },
  'enrollment.type': { term: 'actualVsEstimated', vocabulary: 'dateType' },
  startDate: { term: 'startDate' },
  'startDate.type': { term: 'actualVsEstimated', vocabulary: 'dateType' },
  primaryCompletionDate: { term: 'primaryCompletionDate' },
  'primaryCompletionDate.type': { term: 'actualVsEstimated', vocabulary: 'dateType' },
  completionDate: { term: 'completionDate' },
  'completionDate.type': { term: 'actualVsEstimated', vocabulary: 'dateType' },
  firstPosted: { term: 'firstPosted' },
  lastUpdatePosted: { term: 'lastUpdatePosted' },
  statusVerified: { term: 'statusVerified' },
  eligibilityCriteria: { term: 'eligibilityCriteria' },
  minimumAge: { term: 'ageLimits' },
  maximumAge: { term: 'ageLimits' },
  ageGroups: { term: 'ageGroups', vocabulary: 'ageGroup' },
  sex: { term: 'sex', vocabulary: 'sex' },
  acceptsHealthyVolunteers: { term: 'healthyVolunteers' },
  'design.allocation': { term: 'allocation', vocabulary: 'allocation' },
  'design.interventionModel': { term: 'interventionModel', vocabulary: 'interventionModel' },
  'design.masking': { term: 'masking', vocabulary: 'masking' },
  'design.maskedParties': { term: 'masking', vocabulary: 'maskedParty' },
  'design.primaryPurpose': { term: 'primaryPurpose', vocabulary: 'primaryPurpose' },
  'design.observationalModel': { term: 'observationalModel', vocabulary: 'observationalModel' },
  'design.timePerspective': { term: 'timePerspective', vocabulary: 'timePerspective' },
  primaryOutcomes: { term: 'primaryOutcome' },
  hasResults: { term: 'resultsPosted' },
  siteCount: { term: 'sites' },
  countryCount: { term: 'sites' },
  sitesByCountry: { term: 'sites' },
  fredHutchSites: { term: 'sites' },
  'fredHutchSites.status': { term: 'fredHutchSiteStatus', vocabulary: 'status' },
  notes: { term: 'dataNotes', vocabulary: 'dataNote' },
} as const satisfies Record<string, { term: TermKey; vocabulary?: VocabularyKey }>;

export type FieldPath = keyof typeof FIELDS;
