/**
 * Turns one raw API study into the TrialDetail record the site reads.
 *
 * Missing values become null, "none" becomes an empty list, and registry
 * codes are kept as codes. Plain text is cleaned; Markdown is kept exactly as
 * the registry wrote it. Values the contract cannot represent throw a
 * RecordRuleError, and the build rejects the study.
 */
import type {
  AgeGroup,
  Arm,
  DataNote,
  Design,
  Enrollment,
  Intervention,
  OrgRef,
  RegistryDate,
  TrialDetail,
} from '@shared/contract';
import { registryUrl } from '../config';
import { clean, cleanText, dedupeIgnoringCase, excerpt, slug, type EntityLog } from '../lib/text';
import {
  AgeGroupSchema,
  MaskedPartySchema,
  type RawArmGroup,
  type RawDesignModule,
  type RawIntervention,
  type RawLocation,
  type RawOrganization,
  type RawStudy,
} from '../raw/raw-schema';
import { toAgeLimit } from './ages';
import { assignConditionGroups } from './condition-groups';
import { checkDate, checkDay, estimatePassed, toRegistryDate, verificationOverdue } from './dates';
import { toPhaseCode } from './phase';
import {
  countSitesByCountry,
  mostOpenStatus,
  toFredHutchSites,
  unknownStatusesAtOtherSites,
  type Location,
} from './sites';

export interface NormalizedStudy {
  detail: TrialDetail;
  /** HTML entities found in plain-text fields, reported as build warnings. */
  entities: EntityLog;
  /** Status codes the contract does not know at sites other than Fred Hutch, reported as build warnings. */
  unknownSiteStatuses: string[];
}

/** Cleans plain text and records the HTML entities it decodes. */
interface TextCleaner {
  required(value: string): string;
  optional(value: string | undefined): string | null;
  /** Cleans each value and drops blank ones. */
  list(values: readonly string[] | undefined): string[];
}

/**
 * `snapshotDate` ("YYYY-MM-DD", the day of the fetch) stands in for "today"
 * in the data notes, so rebuilding the same snapshot always gives the same notes.
 */
export function normalizeStudy(study: RawStudy, snapshotDate: string): NormalizedStudy {
  const entities: EntityLog = { decoded: [], unknown: [] };
  const text: TextCleaner = {
    required: (value) => cleanText(value, entities),
    optional: (value) => clean(value, entities),
    list: (values) => (values ?? []).flatMap((value) => clean(value, entities) ?? []),
  };

  const protocol = study.protocolSection;
  const { identificationModule: identification, statusModule: status, designModule: design } = protocol;
  const eligibility = protocol.eligibilityModule ?? {};
  const mesh = study.derivedSection?.conditionBrowseModule ?? {};

  const conditions = text.list(protocol.conditionsModule.conditions);
  const grouping = assignConditionGroups(conditions, mesh.meshes ?? [], mesh.ancestors ?? []);
  const locations = toLocations(protocol.contactsLocationsModule.locations, text);
  const fredHutchSites = toFredHutchSites(locations);
  const interventions = toInterventions(protocol.armsInterventionsModule?.interventions ?? [], text);
  const enrollment = toEnrollment(design.enrollmentInfo);
  const startDate = toRegistryDate(status.startDateStruct);
  const primaryCompletionDate = toRegistryDate(status.primaryCompletionDateStruct);
  const statusVerified = checkDate(status.statusVerifiedDate);

  const detail: TrialDetail = {
    // TrialSummary fields, in contract order.
    id: identification.nctId,
    title: text.required(identification.briefTitle),
    acronym: text.optional(identification.acronym),
    studyType: design.studyType,
    phase: toPhaseCode(design.phases ?? [], design.studyType),
    fredHutchSiteStatus: mostOpenStatus(fredHutchSites),
    conditions,
    conditionGroups: grouping.groups,
    meshTerms: (mesh.meshes ?? []).map((heading) => text.required(heading.term)),
    keywords: text.list(protocol.conditionsModule.keywords),
    interventionNames: dedupeIgnoringCase(interventions.map((intervention) => intervention.name)),
    summaryExcerpt: excerpt(protocol.descriptionModule.briefSummary),
    leadSponsor: toOrgRef(protocol.sponsorCollaboratorsModule.leadSponsor, text),
    enrollment,
    ageGroups: toAgeGroups(eligibility.stdAges),
    minimumAge: toAgeLimit(eligibility.minimumAge),
    maximumAge: toAgeLimit(eligibility.maximumAge),
    sex: eligibility.sex ?? null,
    acceptsHealthyVolunteers: eligibility.healthyVolunteers ?? null,
    siteCount: locations.length,
    countryCount: new Set(locations.map((location) => location.country)).size,
    lastUpdatePosted: checkDay(status.lastUpdatePostDateStruct.date),
    statusVerified,
    notes: dataNotes({ startDate, primaryCompletionDate, statusVerified, enrollment }, snapshotDate),
    // TrialDetail fields, in contract order.
    officialTitle: text.optional(identification.officialTitle),
    registryUrl: registryUrl(identification.nctId),
    overallStatus: status.overallStatus,
    conditionGroupSource: grouping.source,
    briefSummary: protocol.descriptionModule.briefSummary,
    detailedDescription: markdown(protocol.descriptionModule.detailedDescription),
    eligibilityCriteria: markdown(eligibility.eligibilityCriteria),
    design: toDesign(design),
    arms: toArms(protocol.armsInterventionsModule?.armGroups ?? [], text),
    interventions,
    primaryOutcomes: (protocol.outcomesModule?.primaryOutcomes ?? []).map((outcome) => ({
      measure: text.required(outcome.measure),
      timeFrame: text.optional(outcome.timeFrame),
    })),
    collaborators: (protocol.sponsorCollaboratorsModule.collaborators ?? []).map((org) => toOrgRef(org, text)),
    fredHutchSites,
    sitesByCountry: countSitesByCountry(locations),
    startDate,
    primaryCompletionDate,
    completionDate: toRegistryDate(status.completionDateStruct),
    firstPosted: checkDay(status.studyFirstPostDateStruct.date),
    hasResults: study.hasResults,
  };
  return { detail, entities, unknownSiteStatuses: unknownStatusesAtOtherSites(locations) };
}

/** Markdown is kept exactly as the registry wrote it. A blank value counts as missing. */
function markdown(value: string | undefined): string | null {
  return value === undefined || value.trim() === '' ? null : value;
}

function toLocations(rows: readonly RawLocation[], text: TextCleaner): Location[] {
  return rows.map((row) => ({
    facility: text.optional(row.facility),
    city: text.required(row.city),
    state: text.optional(row.state),
    country: text.required(row.country),
    status: row.status ?? null,
  }));
}

/** Organizations keep their exact registry names. Equal names share an id; different spellings are not merged. */
function toOrgRef(org: RawOrganization, text: TextCleaner): OrgRef {
  const name = text.required(org.name);
  return { id: slug(name), name, class: org.class ?? null };
}

function toEnrollment(info: RawDesignModule['enrollmentInfo']): Enrollment | null {
  if (info?.count === undefined) return null;
  return { count: info.count, type: info.type ?? null };
}

/** The registry's age groups in vocabulary order, or null when it derived none. */
function toAgeGroups(stdAges: readonly AgeGroup[] | undefined): AgeGroup[] | null {
  if (stdAges === undefined || stdAges.length === 0) return null;
  return AgeGroupSchema.options.filter((group) => stdAges.includes(group));
}

function toDesign(design: RawDesignModule): Design {
  const info = design.designInfo ?? {};
  switch (design.studyType) {
    case 'INTERVENTIONAL': {
      const whoMasked = info.maskingInfo?.whoMasked ?? [];
      return {
        studyType: 'INTERVENTIONAL',
        allocation: info.allocation ?? null,
        interventionModel: info.interventionModel ?? null,
        masking: info.maskingInfo?.masking ?? null,
        maskedParties: MaskedPartySchema.options.filter((party) => whoMasked.includes(party)),
        primaryPurpose: info.primaryPurpose ?? null,
      };
    }
    case 'OBSERVATIONAL':
      return {
        studyType: 'OBSERVATIONAL',
        observationalModel: info.observationalModel ?? null,
        timePerspective: info.timePerspective ?? null,
      };
    case 'EXPANDED_ACCESS':
      return { studyType: 'EXPANDED_ACCESS' };
  }
}

function toArms(armGroups: readonly RawArmGroup[], text: TextCleaner): Arm[] {
  return armGroups.map((arm) => ({
    label: text.required(arm.label),
    type: arm.type ?? null,
    description: markdown(arm.description),
  }));
}

/** Every intervention as entered, including repeats, with the labels of the arms that use it. */
function toInterventions(interventions: readonly RawIntervention[], text: TextCleaner): Intervention[] {
  return interventions.map((intervention) => ({
    name: text.required(intervention.name),
    type: intervention.type,
    description: markdown(intervention.description),
    otherNames: text.list(intervention.otherNames),
    armLabels: text.list(intervention.armGroupLabels),
  }));
}

/** Notes in vocabulary order. Each one flags a value a reader should not take at face value. */
function dataNotes(
  trial: {
    startDate: RegistryDate | null;
    primaryCompletionDate: RegistryDate | null;
    statusVerified: string;
    enrollment: Enrollment | null;
  },
  snapshotDate: string,
): DataNote[] {
  const notes: DataNote[] = [];
  if (estimatePassed(trial.startDate, snapshotDate)) notes.push('START_ESTIMATE_PASSED');
  if (estimatePassed(trial.primaryCompletionDate, snapshotDate)) notes.push('PRIMARY_COMPLETION_ESTIMATE_PASSED');
  if (verificationOverdue(trial.statusVerified, snapshotDate)) notes.push('STATUS_NOT_VERIFIED_12_MONTHS');
  if (trial.enrollment !== null && isPlaceholderCount(trial.enrollment.count)) notes.push('ENROLLMENT_PLACEHOLDER');
  return notes;
}

/** 9,999 or 99,999: sponsors enter all nines when they have no planned number. */
function isPlaceholderCount(count: number): boolean {
  return count >= 9_999 && /^9+$/.test(String(count));
}
