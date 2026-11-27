/**
 * The raw snapshot as the pipeline reads it: data/raw/fetch.json, and the
 * subset of each API study that the pipeline uses.
 *
 * A study that does not parse is rejected under rule R1. Coded fields accept
 * only the codes the contract knows, so a code the registry adds later is
 * reported instead of passed through unexplained.
 */
import { z } from 'zod';

export const NctIdSchema = z.string().regex(/^NCT\d{8}$/, 'must look like NCT followed by 8 digits');

/** Just enough of a study to read its NCT ID, for checks that run before the full parse. */
export const StudyIdentitySchema = z.object({
  protocolSection: z.object({ identificationModule: z.object({ nctId: NctIdSchema }) }),
});

/** data/raw/fetch.json: how and when the snapshot was fetched. */
export const FetchRecordSchema = z.strictObject({
  endpoint: z.url(),
  /** Every parameter sent with the first page, keys sorted. */
  params: z.record(z.string(), z.string()),
  /** ISO 8601 UTC, to the second. */
  fetchedAt: z.iso.datetime(),
  apiVersion: z.string().min(1),
  /** Verbatim from GET /api/v2/version. */
  dataTimestamp: z.string().min(1),
  totalCount: z.number().int().nonnegative(),
  pageCount: z.number().int().positive(),
});
export type FetchRecord = z.infer<typeof FetchRecordSchema>;

// Registry codes. The emitted files use them unchanged, so the contract's
// code types and these lists must agree; pipeline/validate/schemas.ts checks that.
export const StudyTypeSchema = z.enum(['INTERVENTIONAL', 'OBSERVATIONAL', 'EXPANDED_ACCESS']);
/** One entry of the registry's phase list. Two entries mean a combined phase such as 1/2. */
export const RawPhaseSchema = z.enum(['EARLY_PHASE1', 'PHASE1', 'PHASE2', 'PHASE3', 'PHASE4', 'NA']);
export const SiteStatusSchema = z.enum([
  'NOT_YET_RECRUITING',
  'RECRUITING',
  'ENROLLING_BY_INVITATION',
  'ACTIVE_NOT_RECRUITING',
  'SUSPENDED',
  'TERMINATED',
  'COMPLETED',
  'WITHDRAWN',
  'AVAILABLE',
]);
export const OverallStatusSchema = z.enum([
  ...SiteStatusSchema.options,
  'UNKNOWN',
  'WITHHELD',
  'NO_LONGER_AVAILABLE',
  'TEMPORARILY_NOT_AVAILABLE',
  'APPROVED_FOR_MARKETING',
]);
export const AgencyClassSchema = z.enum([
  'NIH',
  'FED',
  'OTHER_GOV',
  'INDIV',
  'INDUSTRY',
  'NETWORK',
  'AMBIG',
  'OTHER',
  'UNKNOWN',
]);
export const AgeGroupSchema = z.enum(['CHILD', 'ADULT', 'OLDER_ADULT']);
export const SexSchema = z.enum(['ALL', 'FEMALE', 'MALE']);
export const InterventionTypeSchema = z.enum([
  'DRUG',
  'BIOLOGICAL',
  'GENETIC',
  'RADIATION',
  'PROCEDURE',
  'DEVICE',
  'BEHAVIORAL',
  'DIETARY_SUPPLEMENT',
  'COMBINATION_PRODUCT',
  'DIAGNOSTIC_TEST',
  'OTHER',
]);
export const ArmTypeSchema = z.enum([
  'EXPERIMENTAL',
  'ACTIVE_COMPARATOR',
  'PLACEBO_COMPARATOR',
  'SHAM_COMPARATOR',
  'NO_INTERVENTION',
  'OTHER',
]);
export const AllocationSchema = z.enum(['RANDOMIZED', 'NON_RANDOMIZED', 'NA']);
export const InterventionModelSchema = z.enum(['SINGLE_GROUP', 'PARALLEL', 'CROSSOVER', 'FACTORIAL', 'SEQUENTIAL']);
export const MaskingSchema = z.enum(['NONE', 'SINGLE', 'DOUBLE', 'TRIPLE', 'QUADRUPLE']);
export const MaskedPartySchema = z.enum(['PARTICIPANT', 'CARE_PROVIDER', 'INVESTIGATOR', 'OUTCOMES_ASSESSOR']);
export const PrimaryPurposeSchema = z.enum([
  'TREATMENT',
  'PREVENTION',
  'DIAGNOSTIC',
  'ECT',
  'SUPPORTIVE_CARE',
  'SCREENING',
  'HEALTH_SERVICES_RESEARCH',
  'BASIC_SCIENCE',
  'DEVICE_FEASIBILITY',
  'OTHER',
]);
export const ObservationalModelSchema = z.enum([
  'COHORT',
  'CASE_CONTROL',
  'CASE_ONLY',
  'CASE_CROSSOVER',
  'ECOLOGIC_OR_COMMUNITY',
  'FAMILY_BASED',
  'DEFINED_POPULATION',
  'NATURAL_HISTORY',
  'OTHER',
]);
export const TimePerspectiveSchema = z.enum(['RETROSPECTIVE', 'PROSPECTIVE', 'CROSS_SECTIONAL', 'OTHER']);
export const DateTypeSchema = z.enum(['ACTUAL', 'ESTIMATED']);

/** A text the pipeline needs: present and not blank. */
const RequiredText = z.string().regex(/\S/, 'must not be blank');

const DateStructSchema = z.object({ date: z.string(), type: DateTypeSchema.optional() });

const OrganizationSchema = z.object({ name: RequiredText, class: AgencyClassSchema.optional() });

const MeshTermSchema = z.object({ id: z.string().min(1), term: RequiredText });

/**
 * A location row. Facility, city, state, country and status are the only
 * location fields fetched. Every row needs a city and a country, because the
 * site counts all sites by country and shows the city of each Fred Hutch site.
 * The status is checked against the contract only for Fred Hutch sites, the
 * only rows whose status is published (pipeline/normalize/sites.ts).
 */
const LocationSchema = z.object({
  facility: z.string().optional(),
  status: z.string().optional(),
  city: RequiredText,
  state: z.string().optional(),
  country: RequiredText,
});

const ArmGroupSchema = z.object({
  label: RequiredText,
  type: ArmTypeSchema.optional(),
  description: z.string().optional(),
});

const InterventionSchema = z.object({
  type: InterventionTypeSchema,
  name: RequiredText,
  description: z.string().optional(),
  otherNames: z.array(z.string()).optional(),
  armGroupLabels: z.array(RequiredText).optional(),
});

const DesignModuleSchema = z.object({
  studyType: StudyTypeSchema,
  phases: z.array(RawPhaseSchema).optional(),
  designInfo: z
    .object({
      allocation: AllocationSchema.optional(),
      interventionModel: InterventionModelSchema.optional(),
      primaryPurpose: PrimaryPurposeSchema.optional(),
      observationalModel: ObservationalModelSchema.optional(),
      timePerspective: TimePerspectiveSchema.optional(),
      maskingInfo: z
        .object({
          masking: MaskingSchema.optional(),
          whoMasked: z.array(MaskedPartySchema).optional(),
        })
        .optional(),
    })
    .optional(),
  enrollmentInfo: z.object({ count: z.number().optional(), type: DateTypeSchema.optional() }).optional(),
});

export const RawStudySchema = z.object({
  protocolSection: z.object({
    identificationModule: z.object({
      nctId: NctIdSchema,
      briefTitle: RequiredText,
      officialTitle: z.string().optional(),
      acronym: z.string().optional(),
    }),
    statusModule: z.object({
      statusVerifiedDate: z.string(),
      overallStatus: OverallStatusSchema,
      startDateStruct: DateStructSchema.optional(),
      primaryCompletionDateStruct: DateStructSchema.optional(),
      completionDateStruct: DateStructSchema.optional(),
      studyFirstPostDateStruct: DateStructSchema,
      lastUpdatePostDateStruct: DateStructSchema,
    }),
    sponsorCollaboratorsModule: z.object({
      leadSponsor: OrganizationSchema,
      collaborators: z.array(OrganizationSchema).optional(),
    }),
    descriptionModule: z.object({
      briefSummary: RequiredText,
      detailedDescription: z.string().optional(),
    }),
    conditionsModule: z.object({
      conditions: z.array(RequiredText).min(1),
      keywords: z.array(z.string()).optional(),
    }),
    designModule: DesignModuleSchema,
    armsInterventionsModule: z
      .object({
        armGroups: z.array(ArmGroupSchema).optional(),
        interventions: z.array(InterventionSchema).optional(),
      })
      .optional(),
    outcomesModule: z
      .object({
        primaryOutcomes: z.array(z.object({ measure: RequiredText, timeFrame: z.string().optional() })).optional(),
      })
      .optional(),
    eligibilityModule: z
      .object({
        eligibilityCriteria: z.string().optional(),
        healthyVolunteers: z.boolean().optional(),
        sex: SexSchema.optional(),
        minimumAge: z.string().optional(),
        maximumAge: z.string().optional(),
        stdAges: z.array(AgeGroupSchema).optional(),
      })
      .optional(),
    contactsLocationsModule: z.object({ locations: z.array(LocationSchema).min(1) }),
  }),
  derivedSection: z
    .object({
      conditionBrowseModule: z
        .object({
          meshes: z.array(MeshTermSchema).optional(),
          ancestors: z.array(MeshTermSchema).optional(),
        })
        .optional(),
    })
    .optional(),
  hasResults: z.boolean(),
});

export type RawStudy = z.infer<typeof RawStudySchema>;
export type RawDate = z.infer<typeof DateStructSchema>;
export type RawPhase = z.infer<typeof RawPhaseSchema>;
export type RawOrganization = z.infer<typeof OrganizationSchema>;
export type RawLocation = z.infer<typeof LocationSchema>;
export type RawDesignModule = z.infer<typeof DesignModuleSchema>;
export type RawArmGroup = z.infer<typeof ArmGroupSchema>;
export type RawIntervention = z.infer<typeof InterventionSchema>;
