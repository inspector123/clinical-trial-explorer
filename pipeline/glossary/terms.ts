/**
 * What each field means. `short` is one plain line shown next to the field in
 * the interface, written for a reader with no research training. `definition`
 * is the fuller text on the glossary page, copied from the registry where the
 * registry defines the concept.
 */
import type { GlossaryTerm, TermKey } from '@shared/contract';
import {
  ADAPTED_FROM_GLOSSARY,
  FROM_DEFINITIONS,
  FROM_GLOSSARY,
  WRITTEN_FOR_PROJECT,
} from './sources';

export const TERMS: Record<TermKey, GlossaryTerm> = {
  nctId: {
    label: 'NCT number',
    short: 'The ID the registry gives each study, such as NCT01234567. Use it to look the study up.',
    definition:
      'The unique identification code given to each clinical study upon registration at ClinicalTrials.gov. ' +
      'The format is "NCT" followed by an 8-digit number (for example, NCT00000419).',
    source: FROM_GLOSSARY,
  },
  studyType: {
    label: 'Study type',
    short: 'Whether researchers give participants a treatment to test it, or observe people without assigning one.',
    definition:
      'Describes the nature of a clinical study. Study types include interventional studies (also called ' +
      'clinical trials), observational studies (including patient registries), and expanded access.',
    source: FROM_GLOSSARY,
  },
  phase: {
    label: 'Phase',
    short: 'How far the testing of a drug has come, from first tests in people (phase 1) to large comparisons (phase 3).',
    definition:
      "The stage of a clinical trial studying a drug or biological product, based on definitions developed by the U.S. " +
      "Food and Drug Administration (FDA). The phase is based on the study's objective, the number of participants, " +
      'and other characteristics. There are five phases: Early Phase 1 (formerly listed as Phase 0), Phase 1, ' +
      'Phase 2, Phase 3, and Phase 4. Not Applicable is used to describe trials without FDA-defined phases, ' +
      'including trials of devices or behavioral interventions.',
    source: FROM_GLOSSARY,
  },
  overallStatus: {
    label: 'Overall recruitment status',
    short: 'Whether the study as a whole is enrolling people. Every study on this site was recruiting when copied.',
    definition:
      'The recruitment status for the clinical study as a whole, based upon the status of the individual sites. ' +
      'If at least one facility in a multi-site clinical study has an Individual Site Status of "Recruiting," then ' +
      'the Overall Recruitment Status for the study must be "Recruiting."',
    source: FROM_DEFINITIONS,
  },
  fredHutchSiteStatus: {
    label: 'Status at Fred Hutch',
    short: 'Whether the Fred Hutch site is enrolling now. A study can recruit elsewhere before Fred Hutch opens.',
    definition:
      'The recruitment status that the sponsor reports for the Fred Hutch site of the study. A study can be ' +
      'recruiting overall while its Fred Hutch site has not opened yet or has stopped enrolling. When a study lists ' +
      'more than one Fred Hutch site, the most open status is shown, in this order: recruiting, available, enrolling ' +
      'by invitation, not yet recruiting, active and not recruiting, suspended, completed, terminated, withdrawn.',
    source: WRITTEN_FOR_PROJECT,
  },
  conditions: {
    label: 'Conditions',
    short: "The diseases or health issues the study is about, in the sponsor's own words.",
    definition:
      'The disease, disorder, syndrome, illness, or injury that is being studied. On ClinicalTrials.gov, conditions ' +
      'may also include other health-related issues, such as lifespan, quality of life, and health risks.',
    source: FROM_GLOSSARY,
  },
  conditionGroups: {
    label: 'Condition group',
    short: 'A broad group such as lung cancer or leukemia, assigned by this site so similar studies can be found together.',
    definition:
      'A small set of groups made for this site so that studies can be filtered by the kind of condition they ' +
      'study. The groups of a study come from two sources together: the MeSH terms that the registry assigned to ' +
      'it, with the broader headings above them, and the words of the conditions the sponsor entered. The registry ' +
      'matches conditions and keywords to MeSH terms automatically, so its terms can add a group that the ' +
      'conditions do not name. A study can belong to more than one group, so the group counts add up to more than ' +
      'the number of studies.',
    source: WRITTEN_FOR_PROJECT,
  },
  meshTerms: {
    label: 'MeSH terms',
    short: "Standard medical terms the registry matched to the sponsor's conditions and keywords.",
    definition:
      'Terms from Medical Subject Headings (MeSH), the vocabulary that the U.S. National Library of Medicine uses ' +
      'to index medical topics. ClinicalTrials.gov matches the conditions and keywords of each study to MeSH terms ' +
      'automatically, which gives one name to a disease that sponsors spell in different ways. When nothing ' +
      'matches, the registry assigns no terms.',
    source: WRITTEN_FOR_PROJECT,
  },
  interventions: {
    label: 'Interventions',
    short: 'What the study gives or does to participants, such as a drug, a procedure, a device or counseling.',
    definition:
      'A process or action that is the focus of a clinical study. Interventions include drugs, medical devices, ' +
      'procedures, vaccines, and other products that are either investigational or already available. ' +
      'Interventions can also include noninvasive approaches, such as education or modifying diet and exercise.',
    source: FROM_GLOSSARY,
  },
  arms: {
    label: 'Arms',
    short: 'Groups of participants. In a trial, everyone in the same arm gets the same treatment plan.',
    definition:
      "A collection of participants who all receive the same intervention/treatment in a clinical trial, based on " +
      "the trial's protocol.",
    source: FROM_GLOSSARY,
  },
  leadSponsor: {
    label: 'Lead sponsor',
    short: 'The organization that started the study and is responsible for it.',
    definition:
      'The organization or person who initiates the study and who has authority and control over the study.',
    source: FROM_GLOSSARY,
  },
  collaborators: {
    label: 'Collaborators',
    short: 'Other organizations that help with the study, for example by funding it or analyzing its data.',
    definition:
      'An organization other than the sponsor that provides support for a clinical study. This support may include ' +
      'activities related to funding, design, implementation, data analysis, or reporting.',
    source: FROM_GLOSSARY,
  },
  sponsorType: {
    label: 'Organization type',
    short: 'The kind of organization, such as a drug company, a U.S. government agency, a research network or a university.',
    definition:
      'The type of an organization that sponsors or supports a study, as ClinicalTrials.gov classifies it. The ' +
      'registry counts sponsors and collaborators as the funders of a study and sorts them into types: the U.S. ' +
      'National Institutes of Health, other U.S. federal agencies, industry, and all others, which include ' +
      'individuals, universities and community organizations. The data also separates research networks, other ' +
      'government bodies and organizations whose type is unclear or not reported.',
    source: ADAPTED_FROM_GLOSSARY,
  },
  enrollment: {
    label: 'Enrollment',
    short: 'How many people take part. For a study still recruiting, it is the number the researchers plan to enroll.',
    definition:
      'The number of participants in a clinical study. The "estimated" enrollment is the target number of ' +
      'participants that the researchers need for the study.',
    source: FROM_GLOSSARY,
  },
  actualVsEstimated: {
    label: 'Actual or estimated',
    short: 'Estimated means planned, and it may change. Actual means it has happened or is final.',
    definition:
      'ClinicalTrials.gov marks dates and enrollment counts as actual or estimated. An actual date has passed, and ' +
      'an actual count is final. An estimated date is the date the researchers expect, and an estimated count is ' +
      'the number of participants they plan to enroll. Some older records do not say which kind a date is.',
    source: ADAPTED_FROM_GLOSSARY,
  },
  startDate: {
    label: 'Study start date',
    short: 'When the first participant joined, or, if estimated, when the researchers expect the first one to join.',
    definition:
      'The actual date on which the first participant was enrolled in a clinical study. The "estimated" study ' +
      'start date is the date that the researchers think will be the study start date.',
    source: FROM_GLOSSARY,
  },
  primaryCompletionDate: {
    label: 'Primary completion date',
    short: "When the last participant is examined to collect the data for the study's main question.",
    definition:
      'The date on which the last participant in a clinical study was examined or received an intervention to ' +
      'collect final data for the primary outcome measure. Whether the clinical study ended according to the ' +
      'protocol or was terminated does not affect this date. For clinical studies with more than one primary ' +
      'outcome measure with different completion dates, this term refers to the date on which data collection is ' +
      'completed for all the primary outcome measures. The "estimated" primary completion date is the date that ' +
      'the researchers think will be the primary completion date for the study.',
    source: FROM_GLOSSARY,
  },
  completionDate: {
    label: 'Study completion date',
    short: 'When the last participant has their last visit and all the data for the study have been collected.',
    definition:
      'The date on which the last participant in a clinical study was examined or received an ' +
      'intervention/treatment to collect final data for the primary outcome measures, secondary outcome measures, ' +
      "and adverse events (that is, the last participant's last visit). The \"estimated\" study completion date is " +
      'the date that the researchers think will be the study completion date.',
    source: FROM_GLOSSARY,
  },
  firstPosted: {
    label: 'First posted',
    short: 'The date the study first appeared on ClinicalTrials.gov.',
    definition:
      'The date on which the study record was first available on ClinicalTrials.gov after National Library of ' +
      'Medicine (NLM) quality control (QC) review has concluded. There is typically a delay of a few days between ' +
      'the date the study sponsor or investigator submitted the study record and the first posted date.',
    source: FROM_GLOSSARY,
  },
  lastUpdatePosted: {
    label: 'Last update posted',
    short: 'The most recent date a change to the record appeared on ClinicalTrials.gov.',
    definition:
      'The most recent date on which changes to a study record were made available on ClinicalTrials.gov. There ' +
      "may be a delay between when the changes were submitted to ClinicalTrials.gov by the study's sponsor or " +
      'investigator (the last update submitted date) and the last update posted date.',
    source: FROM_GLOSSARY,
  },
  statusVerified: {
    label: 'Last verified',
    short: 'When the sponsor last confirmed that the information in the record is accurate and up to date.',
    definition:
      'The most recent date on which the study sponsor or investigator confirmed the information about a clinical ' +
      'study on ClinicalTrials.gov as accurate and current. If a study with a recruitment status of recruiting; ' +
      'not yet recruiting; or active, not recruiting has not been confirmed within the past 2 years, the ' +
      "study's recruitment status is shown as unknown.",
    source: FROM_GLOSSARY,
  },
  eligibilityCriteria: {
    label: 'Eligibility criteria',
    short: 'Who can join: the requirements a person must meet, and the reasons a person cannot take part.',
    definition:
      'The key requirements that people who want to participate in a clinical study must meet or the ' +
      'characteristics they must have. Eligibility criteria consist of both inclusion criteria (which are required ' +
      'for a person to participate in the study) and exclusion criteria (which prevent a person from ' +
      'participating). Types of eligibility criteria include whether a study accepts healthy volunteers, has age ' +
      'or age group requirements, or is limited by sex.',
    source: FROM_GLOSSARY,
  },
  ageLimits: {
    label: 'Age limits',
    short: 'The youngest and oldest age at which someone can join. Many studies set no upper limit.',
    definition:
      'The minimum and maximum age of potential participants eligible for the clinical study, provided in ' +
      'relevant units of time.',
    source: FROM_DEFINITIONS,
  },
  ageGroups: {
    label: 'Age groups',
    short: 'Child (under 18), adult (18 to 64) or older adult (65 and over), worked out from the age limits.',
    definition:
      'A type of eligibility criteria that indicates the age a person must be to participate in a clinical study. ' +
      'ClinicalTrials.gov places each study in the age groups that its age limits cover: child (birth to 17), ' +
      'adult (18 to 64) and older adult (65 and over).',
    source: ADAPTED_FROM_GLOSSARY,
  },
  sex: {
    label: 'Sex',
    short: 'Whether the study is open to people of all sexes, or only to females or only to males.',
    definition:
      'A type of eligibility criteria that indicates the sex of people who may participate in a clinical study ' +
      "(all, female, male). Sex is a person's classification as female or male based on biological distinctions. " +
      'Sex is distinct from gender-based eligibility.',
    source: FROM_GLOSSARY,
  },
  healthyVolunteers: {
    label: 'Accepts healthy volunteers',
    short: 'Whether people who do not have the condition being studied can take part.',
    definition:
      'A type of eligibility criteria that indicates whether people who do not have the condition/disease being ' +
      'studied can participate in that clinical study.',
    source: FROM_GLOSSARY,
  },
  allocation: {
    label: 'Allocation',
    short: 'How participants are placed into groups: by chance (randomized) or by another method.',
    definition:
      'A method used to assign participants to an arm of a clinical study. The types of allocation are randomized ' +
      'allocation and nonrandomized.',
    source: FROM_GLOSSARY,
  },
  interventionModel: {
    label: 'Intervention model',
    short: 'How treatments are given: to one group, to groups side by side, or to groups that switch treatments.',
    definition:
      'The general design of the strategy for assigning interventions to participants in a clinical study. Types ' +
      'of intervention models include: single group assignment, parallel assignment, cross-over assignment, and ' +
      'factorial assignment.',
    source: FROM_GLOSSARY,
  },
  masking: {
    label: 'Masking',
    short: 'Whether people in the study know who gets which treatment. Hiding it, also called blinding, avoids bias.',
    definition:
      'A clinical trial design strategy in which one or more parties involved in the trial, such as the ' +
      'investigator or participants, do not know which participants have been assigned which interventions. Types ' +
      'of masking include: open label, single blind masking, and double-blind masking.',
    source: FROM_GLOSSARY,
  },
  primaryPurpose: {
    label: 'Primary purpose',
    short: 'The main reason for the trial, such as treating a disease, preventing one or improving comfort.',
    definition:
      'The main reason for the clinical trial. The types of primary purpose are: treatment, prevention, ' +
      'diagnostic, supportive care, screening, health services research, basic science, and other.',
    source: FROM_GLOSSARY,
  },
  observationalModel: {
    label: 'Observational study model',
    short: 'How an observational study chooses the people it follows, for example a group who share a condition.',
    definition:
      'The general design of the strategy for identifying and following up with participants during an ' +
      'observational study. Types of observational study models include cohort, case-control, case-only, ' +
      'case-cross-over, ecologic or community studies, family-based, and other.',
    source: FROM_GLOSSARY,
  },
  timePerspective: {
    label: 'Time perspective',
    short: 'Whether an observational study looks back at past records, follows people forward, or looks at one moment.',
    definition: 'Temporal relationship of observation period to time of participant enrollment.',
    source: FROM_DEFINITIONS,
  },
  primaryOutcome: {
    label: 'Primary outcome measure',
    short: 'The main result the study measures to answer its question, and when it is measured.',
    definition:
      "In a clinical study's protocol, the planned outcome measure that is the most important for evaluating the " +
      'effect of an intervention/treatment. Most clinical studies have one primary outcome measure, but some have ' +
      'more than one.',
    source: FROM_GLOSSARY,
  },
  resultsPosted: {
    label: 'Results posted',
    short: 'Whether summary results of the study have been posted on ClinicalTrials.gov.',
    definition:
      'A study record that includes the summary results posted in the ClinicalTrials.gov results database. ' +
      'Summary results information includes participant flow, baseline characteristics, outcome measures, and ' +
      'adverse events (including serious adverse events).',
    source: FROM_GLOSSARY,
  },
  sites: {
    label: 'Study sites',
    short: 'The places where the study runs. Fred Hutch sites are listed by name; the others are counted by country.',
    definition:
      'The hospitals and clinics where a study enrolls and sees participants, as the sponsor lists them. This site ' +
      'shows each Fred Hutch site with its own recruitment status and counts the other sites by country. The full ' +
      'list, with contact details, is on the record of the study at ClinicalTrials.gov.',
    source: WRITTEN_FOR_PROJECT,
  },
  dataNotes: {
    label: 'Data notes',
    short: 'Warnings this site adds when a value in the record looks out of date or looks like a placeholder.',
    definition:
      'Notes that this site computes from each record as it was when the data was copied; the registry does not ' +
      'publish them. They flag values a reader should not take at face value: an estimated date that has already ' +
      'passed, a record that has not been confirmed for more than 12 months, and an enrollment count that is ' +
      'likely a placeholder.',
    source: WRITTEN_FOR_PROJECT,
  },
};
