/**
 * zod schemas for every emitted file. Each one mirrors a type in
 * shared/contract.ts, and SCHEMAS_MATCH_CONTRACT below makes `pnpm typecheck`
 * fail if a schema and its type drift apart. The site imports the plain types
 * from the contract and never needs zod.
 *
 * Objects are strict, so a field the contract does not name fails validation.
 */
import type { Glossary, Manifest, TrialDetail, TrialSummary } from '@shared/contract';
import { z } from 'zod';
import {
  AgeGroupSchema,
  AgencyClassSchema,
  AllocationSchema,
  ArmTypeSchema,
  DateTypeSchema,
  InterventionModelSchema,
  InterventionTypeSchema,
  MaskedPartySchema,
  MaskingSchema,
  NctIdSchema,
  ObservationalModelSchema,
  OverallStatusSchema,
  PrimaryPurposeSchema,
  SexSchema,
  SiteStatusSchema,
  StudyTypeSchema,
  TimePerspectiveSchema,
} from '../raw/raw-schema';

/** Plain text: not empty, with no white space at either end. */
const Text = z.string().regex(/^\S(?:[\s\S]*\S)?$/, 'must not be empty or start or end with white space');
/** Markdown is kept exactly as the registry wrote it, so only a blank value is refused. */
const Markdown = z.string().regex(/\S/, 'must not be blank');
const WholeNumber = z.number().int().nonnegative();
const DayDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be written YYYY-MM-DD');
const MonthOrDayDate = z.string().regex(/^\d{4}-\d{2}(?:-\d{2})?$/, 'must be written YYYY-MM or YYYY-MM-DD');

const PhaseCodeSchema = z.enum([
  'EARLY_PHASE1',
  'PHASE1',
  'PHASE1_PHASE2',
  'PHASE2',
  'PHASE2_PHASE3',
  'PHASE3',
  'PHASE4',
  'NA',
  'NOT_COLLECTED',
]);

export const ConditionGroupIdSchema = z.enum([
  'leukemia',
  'lymphoma',
  'myeloma',
  'mds-mpn',
  'gvhd',
  'breast',
  'lung',
  'prostate',
  'digestive',
  'gynecologic',
  'urologic',
  'skin',
  'head-neck',
  'brain-spine',
  'sarcoma',
  'several-or-unspecified-cancers',
  'other-condition',
  'unclassified',
]);

const DataNoteSchema = z.enum([
  'START_ESTIMATE_PASSED',
  'PRIMARY_COMPLETION_ESTIMATE_PASSED',
  'STATUS_NOT_VERIFIED_12_MONTHS',
  'ENROLLMENT_PLACEHOLDER',
]);

const RegistryDateSchema = z.strictObject({
  value: MonthOrDayDate,
  precision: z.enum(['month', 'day']),
  type: DateTypeSchema.nullable(),
});

const OrgRefSchema = z.strictObject({ id: Text, name: Text, class: AgencyClassSchema.nullable() });

const EnrollmentSchema = z.strictObject({ count: WholeNumber, type: DateTypeSchema.nullable() });

const AgeLimitSchema = z.union([
  z.strictObject({ value: WholeNumber, unit: z.enum(['YEARS', 'MONTHS', 'WEEKS', 'DAYS', 'HOURS', 'MINUTES']) }),
  z.literal('NO_LIMIT'),
]);

export const TrialSummarySchema = z.strictObject({
  id: NctIdSchema,
  title: Text,
  acronym: Text.nullable(),
  studyType: StudyTypeSchema,
  phase: PhaseCodeSchema.nullable(),
  fredHutchSiteStatus: SiteStatusSchema.nullable(),
  conditions: z.array(Text).min(1),
  conditionGroups: z.array(ConditionGroupIdSchema).min(1),
  meshTerms: z.array(Text),
  keywords: z.array(Text),
  interventionNames: z.array(Text),
  summaryExcerpt: Text.max(240),
  leadSponsor: OrgRefSchema,
  enrollment: EnrollmentSchema.nullable(),
  ageGroups: z.array(AgeGroupSchema).min(1).nullable(),
  minimumAge: AgeLimitSchema,
  maximumAge: AgeLimitSchema,
  sex: SexSchema.nullable(),
  acceptsHealthyVolunteers: z.boolean().nullable(),
  siteCount: z.number().int().positive(),
  countryCount: z.number().int().positive(),
  lastUpdatePosted: DayDate,
  statusVerified: MonthOrDayDate,
  notes: z.array(DataNoteSchema),
});

const DesignSchema = z.discriminatedUnion('studyType', [
  z.strictObject({
    studyType: z.literal('INTERVENTIONAL'),
    allocation: AllocationSchema.nullable(),
    interventionModel: InterventionModelSchema.nullable(),
    masking: MaskingSchema.nullable(),
    maskedParties: z.array(MaskedPartySchema),
    primaryPurpose: PrimaryPurposeSchema.nullable(),
  }),
  z.strictObject({
    studyType: z.literal('OBSERVATIONAL'),
    observationalModel: ObservationalModelSchema.nullable(),
    timePerspective: TimePerspectiveSchema.nullable(),
  }),
  z.strictObject({ studyType: z.literal('EXPANDED_ACCESS') }),
]);

export const TrialDetailSchema = z.strictObject({
  ...TrialSummarySchema.shape,
  officialTitle: Text.nullable(),
  registryUrl: z.url({ protocol: /^https$/ }),
  overallStatus: OverallStatusSchema,
  conditionGroupSource: z.enum(['mesh', 'text']),
  briefSummary: Markdown,
  detailedDescription: Markdown.nullable(),
  eligibilityCriteria: Markdown.nullable(),
  design: DesignSchema,
  arms: z.array(z.strictObject({ label: Text, type: ArmTypeSchema.nullable(), description: Markdown.nullable() })),
  interventions: z.array(
    z.strictObject({
      name: Text,
      type: InterventionTypeSchema,
      description: Markdown.nullable(),
      otherNames: z.array(Text),
      armLabels: z.array(Text),
    }),
  ),
  primaryOutcomes: z.array(z.strictObject({ measure: Text, timeFrame: Text.nullable() })),
  collaborators: z.array(OrgRefSchema),
  fredHutchSites: z
    .array(z.strictObject({ facility: Text, city: Text, state: Text.nullable(), status: SiteStatusSchema.nullable() }))
    .min(1),
  sitesByCountry: z.array(z.strictObject({ country: Text, siteCount: z.number().int().positive() })).min(1),
  startDate: RegistryDateSchema.nullable(),
  primaryCompletionDate: RegistryDateSchema.nullable(),
  completionDate: RegistryDateSchema.nullable(),
  firstPosted: DayDate,
  hasResults: z.boolean(),
});

export const ManifestSchema = z.strictObject({
  schemaVersion: z.literal(1),
  cohort: z.strictObject({ title: Text, definition: Text }),
  source: z.strictObject({
    endpoint: z.url(),
    params: z.record(z.string(), z.string()),
    apiVersion: Text,
    dataTimestamp: Text,
    fetchedAt: z.iso.datetime(),
    totalCount: WholeNumber,
  }),
  counts: z.strictObject({ fetched: WholeNumber, trials: WholeNumber, rejected: WholeNumber }),
  rejected: z.array(z.strictObject({ id: NctIdSchema, reasons: z.array(Text).min(1) })),
  files: z.array(
    z.strictObject({ path: Text, bytes: WholeNumber, sha256: z.string().regex(/^[0-9a-f]{64}$/, 'must be sha256 hex') }),
  ),
});

const TermKeySchema = z.enum([
  'nctId',
  'studyType',
  'phase',
  'overallStatus',
  'fredHutchSiteStatus',
  'conditions',
  'conditionGroups',
  'meshTerms',
  'interventions',
  'arms',
  'leadSponsor',
  'collaborators',
  'sponsorType',
  'enrollment',
  'actualVsEstimated',
  'startDate',
  'primaryCompletionDate',
  'completionDate',
  'firstPosted',
  'lastUpdatePosted',
  'statusVerified',
  'eligibilityCriteria',
  'ageLimits',
  'ageGroups',
  'sex',
  'healthyVolunteers',
  'allocation',
  'interventionModel',
  'masking',
  'primaryPurpose',
  'observationalModel',
  'timePerspective',
  'primaryOutcome',
  'resultsPosted',
  'sites',
  'dataNotes',
]);

const VocabularyKeySchema = z.enum([
  'studyType',
  'phase',
  'status',
  'conditionGroup',
  'conditionGroupSource',
  'agencyClass',
  'dateType',
  'ageGroup',
  'sex',
  'interventionType',
  'armType',
  'allocation',
  'interventionModel',
  'masking',
  'maskedParty',
  'primaryPurpose',
  'observationalModel',
  'timePerspective',
  'dataNote',
]);

/** The one-line explanation the interface shows next to a term. */
const ShortText = Text.max(120);

const GlossarySourceSchema = z.strictObject({
  kind: z.enum(['ctgov', 'ctgov-adapted', 'project']),
  url: z.url({ protocol: /^https$/ }).nullable(),
});

export const GlossarySchema = z.strictObject({
  schemaVersion: z.literal(1),
  terms: z.record(
    TermKeySchema,
    z.strictObject({ label: Text, short: ShortText, definition: Text, source: GlossarySourceSchema }),
  ),
  vocabularies: z.record(
    VocabularyKeySchema,
    z
      .array(
        z.strictObject({
          code: Text,
          label: Text,
          short: ShortText.nullable(),
          definition: Text.nullable(),
          source: GlossarySourceSchema.nullable(),
        }),
      )
      .min(1),
  ),
});

/** True when A and B are the same type. */
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

/**
 * Each property has the type `true` only when a schema's output type is
 * identical to its contract type, so this assignment fails the type check
 * as soon as the two drift apart.
 */
export const SCHEMAS_MATCH_CONTRACT: {
  trialSummary: Equal<z.infer<typeof TrialSummarySchema>, TrialSummary>;
  trialDetail: Equal<z.infer<typeof TrialDetailSchema>, TrialDetail>;
  manifest: Equal<z.infer<typeof ManifestSchema>, Manifest>;
  glossary: Equal<z.infer<typeof GlossarySchema>, Glossary>;
} = { trialSummary: true, trialDetail: true, manifest: true, glossary: true };
