/**
 * The data contract: the shape of every file in public/data.
 *
 * The pipeline (pipeline/) writes these files and the site (src/) reads them.
 * This file holds types only, so the site imports it at no runtime cost.
 * pipeline/validate/schemas.ts holds a zod schema for each type and fails the
 * type check if a schema and its type drift apart.
 *
 * Conventions:
 * - A missing value is null. It is never an empty string or the text "N/A".
 * - An empty array appears only where "none" is a real answer (no keywords).
 * - Registry codes that mean "not applicable" stay explicit codes (phase 'NA').
 */

export type NctId = string; // /^NCT\d{8}$/
/** CommonMark exactly as the registry returns it with markupFormat=markdown. Render with raw HTML disabled. */
export type Markdown = string;

export type StudyType = 'INTERVENTIONAL' | 'OBSERVATIONAL' | 'EXPANDED_ACCESS';

export type PhaseCode =
  | 'EARLY_PHASE1'
  | 'PHASE1'
  | 'PHASE1_PHASE2'
  | 'PHASE2'
  | 'PHASE2_PHASE3'
  | 'PHASE3'
  | 'PHASE4'
  /** Registry value "Not Applicable": an interventional study outside the FDA phase system. */
  | 'NA'
  /** Observational or expanded-access study: the registry has no phase field for these. */
  | 'NOT_COLLECTED';

export type SiteStatus =
  | 'NOT_YET_RECRUITING'
  | 'RECRUITING'
  | 'ENROLLING_BY_INVITATION'
  | 'ACTIVE_NOT_RECRUITING'
  | 'SUSPENDED'
  | 'TERMINATED'
  | 'COMPLETED'
  | 'WITHDRAWN'
  | 'AVAILABLE';

export type OverallStatus =
  | SiteStatus
  | 'UNKNOWN'
  | 'WITHHELD'
  | 'NO_LONGER_AVAILABLE'
  | 'TEMPORARILY_NOT_AVAILABLE'
  | 'APPROVED_FOR_MARKETING';

export type AgencyClass = 'NIH' | 'FED' | 'OTHER_GOV' | 'INDIV' | 'INDUSTRY' | 'NETWORK' | 'AMBIG' | 'OTHER' | 'UNKNOWN';
export type AgeGroup = 'CHILD' | 'ADULT' | 'OLDER_ADULT';
export type Sex = 'ALL' | 'FEMALE' | 'MALE';

export type InterventionType =
  | 'DRUG'
  | 'BIOLOGICAL'
  | 'GENETIC'
  | 'RADIATION'
  | 'PROCEDURE'
  | 'DEVICE'
  | 'BEHAVIORAL'
  | 'DIETARY_SUPPLEMENT'
  | 'COMBINATION_PRODUCT'
  | 'DIAGNOSTIC_TEST'
  | 'OTHER';

export type ArmType =
  | 'EXPERIMENTAL'
  | 'ACTIVE_COMPARATOR'
  | 'PLACEBO_COMPARATOR'
  | 'SHAM_COMPARATOR'
  | 'NO_INTERVENTION'
  | 'OTHER';

/** NA is the registry value for single-group studies. */
export type Allocation = 'RANDOMIZED' | 'NON_RANDOMIZED' | 'NA';
export type InterventionModel = 'SINGLE_GROUP' | 'PARALLEL' | 'CROSSOVER' | 'FACTORIAL' | 'SEQUENTIAL';
export type Masking = 'NONE' | 'SINGLE' | 'DOUBLE' | 'TRIPLE' | 'QUADRUPLE';
export type MaskedParty = 'PARTICIPANT' | 'CARE_PROVIDER' | 'INVESTIGATOR' | 'OUTCOMES_ASSESSOR';

export type PrimaryPurpose =
  | 'TREATMENT'
  | 'PREVENTION'
  | 'DIAGNOSTIC'
  | 'ECT'
  | 'SUPPORTIVE_CARE'
  | 'SCREENING'
  | 'HEALTH_SERVICES_RESEARCH'
  | 'BASIC_SCIENCE'
  | 'DEVICE_FEASIBILITY'
  | 'OTHER';

export type ObservationalModel =
  | 'COHORT'
  | 'CASE_CONTROL'
  | 'CASE_ONLY'
  | 'CASE_CROSSOVER'
  | 'ECOLOGIC_OR_COMMUNITY'
  | 'FAMILY_BASED'
  | 'DEFINED_POPULATION'
  | 'NATURAL_HISTORY'
  | 'OTHER';

export type TimePerspective = 'RETROSPECTIVE' | 'PROSPECTIVE' | 'CROSS_SECTIONAL' | 'OTHER';

/** Fixed vocabulary of condition groups. The rules live in pipeline/normalize/condition-groups.ts. */
export type ConditionGroupId =
  | 'leukemia'
  | 'lymphoma'
  | 'myeloma'
  | 'mds-mpn'
  | 'gvhd'
  | 'breast'
  | 'lung'
  | 'prostate'
  | 'digestive'
  | 'gynecologic'
  | 'urologic'
  | 'skin'
  | 'head-neck'
  | 'brain-spine'
  | 'sarcoma'
  | 'several-or-unspecified-cancers'
  | 'other-condition'
  | 'unclassified';

/** Things a reader should know before trusting a value. Computed by the pipeline, never by the site. */
export type DataNote =
  | 'START_ESTIMATE_PASSED'
  | 'PRIMARY_COMPLETION_ESTIMATE_PASSED'
  | 'STATUS_NOT_VERIFIED_12_MONTHS'
  | 'ENROLLMENT_PLACEHOLDER';

export interface RegistryDate {
  /** "YYYY-MM" or "YYYY-MM-DD", exactly as the registry gives it. A day is never invented. */
  value: string;
  precision: 'month' | 'day';
  /** null: the record does not say whether the date is actual or estimated (older records). */
  type: 'ACTUAL' | 'ESTIMATED' | null;
}

/** An organization. The id is a slug of the exact registry name, so equal names share an id. */
export interface OrgRef {
  id: string;
  name: string;
  class: AgencyClass | null;
}

export interface Enrollment {
  count: number;
  type: 'ACTUAL' | 'ESTIMATED' | null;
}

/**
 * An age limit. 'NO_LIMIT' is the registry answer "N/A (No limit)", which the
 * API expresses by omitting the field. It is a real answer, not a missing value.
 */
export type AgeLimit =
  | { value: number; unit: 'YEARS' | 'MONTHS' | 'WEEKS' | 'DAYS' | 'HOURS' | 'MINUTES' }
  | 'NO_LIMIT';

/**
 * One element of public/data/trials.json: everything the overview page needs
 * for its list, filters, search and chart, and nothing else.
 */
export interface TrialSummary {
  id: NctId;
  /** The registry's brief title. */
  title: string;
  acronym: string | null;
  studyType: StudyType;
  /** null: an interventional study that reports no phase. */
  phase: PhaseCode | null;
  /** The most open status among the trial's Fred Hutch sites. */
  fredHutchSiteStatus: SiteStatus | null;
  /** As entered by the sponsor, in registry order. At least one. */
  conditions: string[];
  /** At least one, in vocabulary order. 'unclassified' when no rule matched. */
  conditionGroups: ConditionGroupId[];
  /** MeSH terms the registry matched to the study's conditions and keywords. [] means it matched none. Used by search. */
  meshTerms: string[];
  /** Sponsor-entered keywords. Used by search. */
  keywords: string[];
  /** Registry order, with repeats removed ignoring case. */
  interventionNames: string[];
  /** Plain text cut from the brief summary: at most 240 characters, ending in "…" when cut. */
  summaryExcerpt: string;
  leadSponsor: OrgRef;
  enrollment: Enrollment | null;
  /** As derived by the registry from the age limits. */
  ageGroups: AgeGroup[] | null;
  minimumAge: AgeLimit;
  maximumAge: AgeLimit;
  sex: Sex | null;
  acceptsHealthyVolunteers: boolean | null;
  /** All listed sites. At least one. */
  siteCount: number;
  countryCount: number;
  /** "YYYY-MM-DD" */
  lastUpdatePosted: string;
  /** "YYYY-MM" or "YYYY-MM-DD": when the sponsor last confirmed the record. */
  statusVerified: string;
  /** [] when none apply. Vocabulary order. */
  notes: DataNote[];
}

export type Design =
  | {
      studyType: 'INTERVENTIONAL';
      allocation: Allocation | null;
      interventionModel: InterventionModel | null;
      masking: Masking | null;
      maskedParties: MaskedParty[];
      primaryPurpose: PrimaryPurpose | null;
    }
  | {
      studyType: 'OBSERVATIONAL';
      observationalModel: ObservationalModel | null;
      timePerspective: TimePerspective | null;
    }
  | { studyType: 'EXPANDED_ACCESS' };

export interface Arm {
  label: string;
  type: ArmType | null;
  description: Markdown | null;
}

export interface Intervention {
  name: string;
  type: InterventionType;
  description: Markdown | null;
  otherNames: string[];
  /** Each entry names an Arm.label in the same trial. */
  armLabels: string[];
}

export interface FredHutchSite {
  /** The facility name exactly as entered. */
  facility: string;
  city: string;
  state: string | null;
  status: SiteStatus | null;
}

/**
 * public/data/trials/<id>.json: every TrialSummary field unchanged, plus the
 * detail that only the trial's own page shows. The site reads these files at
 * build time to generate one static page per trial.
 */
export interface TrialDetail extends TrialSummary {
  officialTitle: string | null;
  /** https://clinicaltrials.gov/study/<id> */
  registryUrl: string;
  overallStatus: OverallStatus;
  /** 'text': the registry assigned no MeSH terms, so the groups come from the condition text. */
  conditionGroupSource: 'mesh' | 'text';
  briefSummary: Markdown;
  detailedDescription: Markdown | null;
  eligibilityCriteria: Markdown | null;
  /** design.studyType always equals studyType. */
  design: Design;
  arms: Arm[];
  interventions: Intervention[];
  primaryOutcomes: { measure: string; timeFrame: string | null }[];
  collaborators: OrgRef[];
  /** At least one. */
  fredHutchSites: FredHutchSite[];
  /** Count descending, then country. The counts sum to siteCount. */
  sitesByCountry: { country: string; siteCount: number }[];
  startDate: RegistryDate | null;
  primaryCompletionDate: RegistryDate | null;
  completionDate: RegistryDate | null;
  /** "YYYY-MM-DD" */
  firstPosted: string;
  hasResults: boolean;
}

/** public/data/manifest.json: where the data came from and what was published. */
export interface Manifest {
  /** One version for every file in public/data. */
  schemaVersion: 1;
  cohort: { title: string; definition: string };
  source: {
    endpoint: string;
    /** Every parameter sent, keys sorted. */
    params: Record<string, string>;
    apiVersion: string;
    /** Verbatim from GET /api/v2/version: when the registry last refreshed its data. */
    dataTimestamp: string;
    /** ISO 8601 UTC: when the pipeline copied the data. The site shows this as the data date. */
    fetchedAt: string;
    totalCount: number;
  };
  counts: { fetched: number; trials: number; rejected: number };
  rejected: { id: NctId; reasons: string[] }[];
  /** Every other file in public/data, sorted by path. sha256 is lowercase hex of the exact bytes. */
  files: { path: string; bytes: number; sha256: string }[];
}

/** Field-level glossary entries: what a field means. */
export type TermKey =
  | 'nctId'
  | 'studyType'
  | 'phase'
  | 'overallStatus'
  | 'fredHutchSiteStatus'
  | 'conditions'
  | 'conditionGroups'
  | 'meshTerms'
  | 'interventions'
  | 'arms'
  | 'leadSponsor'
  | 'collaborators'
  | 'sponsorType'
  | 'enrollment'
  | 'actualVsEstimated'
  | 'startDate'
  | 'primaryCompletionDate'
  | 'completionDate'
  | 'firstPosted'
  | 'lastUpdatePosted'
  | 'statusVerified'
  | 'eligibilityCriteria'
  | 'ageLimits'
  | 'ageGroups'
  | 'sex'
  | 'healthyVolunteers'
  | 'allocation'
  | 'interventionModel'
  | 'masking'
  | 'primaryPurpose'
  | 'observationalModel'
  | 'timePerspective'
  | 'primaryOutcome'
  | 'resultsPosted'
  | 'sites'
  | 'dataNotes';

/** Code vocabularies: what each value of a coded field means. */
export type VocabularyKey =
  | 'studyType'
  | 'phase'
  | 'status'
  | 'conditionGroup'
  | 'conditionGroupSource'
  | 'agencyClass'
  | 'dateType'
  | 'ageGroup'
  | 'sex'
  | 'interventionType'
  | 'armType'
  | 'allocation'
  | 'interventionModel'
  | 'masking'
  | 'maskedParty'
  | 'primaryPurpose'
  | 'observationalModel'
  | 'timePerspective'
  | 'dataNote';

export interface GlossarySource {
  /** 'ctgov': copied verbatim. 'ctgov-adapted': shortened or reworded. 'project': written for this project. */
  kind: 'ctgov' | 'ctgov-adapted' | 'project';
  /** null only for 'project'. */
  url: string | null;
}

export interface GlossaryTerm {
  label: string;
  /** One plain-language line, at most 120 characters, shown next to the field in the interface. */
  short: string;
  /** The fuller definition shown on the glossary page. */
  definition: string;
  source: GlossarySource;
}

export interface VocabularyValue {
  code: string;
  label: string;
  /** One plain-language line, at most 120 characters. null when the label needs no explanation. */
  short: string | null;
  definition: string | null;
  source: GlossarySource | null;
}

/** public/data/glossary.json */
export interface Glossary {
  schemaVersion: 1;
  terms: Record<TermKey, GlossaryTerm>;
  /** Array order is display order for lists, legends and charts. */
  vocabularies: Record<VocabularyKey, VocabularyValue[]>;
}
