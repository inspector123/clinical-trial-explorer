/**
 * What each code means, for every coded field. Each vocabulary is written as
 * an object keyed by code, so the type checker demands an entry for every code
 * in the contract, including codes no trial uses today. The written order is
 * the display order for lists, legends and charts.
 */
import type {
  AgeGroup,
  AgencyClass,
  Allocation,
  ArmType,
  DataNote,
  GlossarySource,
  InterventionModel,
  InterventionType,
  MaskedParty,
  Masking,
  ObservationalModel,
  OverallStatus,
  PhaseCode,
  PrimaryPurpose,
  Sex,
  StudyType,
  TimePerspective,
  VocabularyKey,
  VocabularyValue,
} from '@shared/contract';
import {
  CANCER_WORDS_DESCRIPTION,
  FALLBACK_GROUPS,
  SPECIFIC_GROUPS,
  type SpecificGroup,
} from '../normalize/condition-groups';
import {
  ADAPTED_FROM_DEFINITIONS,
  ADAPTED_FROM_GLOSSARY,
  FROM_DEFINITIONS,
  FROM_GLOSSARY,
  WRITTEN_FOR_PROJECT,
} from './sources';

interface Entry {
  label: string;
  short: string | null;
  definition: string | null;
  source: GlossarySource | null;
}

function vocabulary<Code extends string>(entries: Record<Code, Entry>): VocabularyValue[] {
  return Object.entries<Entry>(entries).map(([code, entry]) => ({
    code,
    label: entry.label,
    short: entry.short,
    definition: entry.definition,
    source: entry.source,
  }));
}

const studyType = vocabulary<StudyType>({
  INTERVENTIONAL: {
    label: 'Interventional (clinical trial)',
    short: 'Researchers give participants a treatment or other intervention and measure its effects.',
    definition:
      'A type of clinical study in which participants are assigned to groups that receive one or more ' +
      'intervention/treatment (or no intervention) so that researchers can evaluate the effects of the ' +
      "interventions on biomedical or health-related outcomes. The assignments are determined by the study's " +
      'protocol. Participants may receive diagnostic, therapeutic, or other types of interventions.',
    source: FROM_GLOSSARY,
  },
  OBSERVATIONAL: {
    label: 'Observational',
    short: 'Researchers observe people and measure their health, but do not assign a treatment.',
    definition:
      'A type of clinical study in which participants are identified as belonging to study groups and are assessed ' +
      'for biomedical or health outcomes. Participants may receive diagnostic, therapeutic, or other types of ' +
      'interventions, but the investigator does not assign participants to a specific intervention/treatment.',
    source: FROM_GLOSSARY,
  },
  EXPANDED_ACCESS: {
    label: 'Expanded access',
    short: 'A way for patients who cannot join a trial to get a treatment that is not approved yet.',
    definition:
      'A way for patients with serious diseases or conditions who cannot participate in a clinical trial to gain ' +
      'access to a medical product that has not been approved by the U.S. Food and Drug Administration (FDA). ' +
      'Also called compassionate use.',
    source: FROM_GLOSSARY,
  },
});

const phase = vocabulary<PhaseCode>({
  EARLY_PHASE1: {
    label: 'Early phase 1',
    short: 'Very early tests of how a drug acts in the body, with tiny doses in a few people. Not meant to treat.',
    definition:
      'A phase of research used to describe exploratory trials conducted before traditional Phase 1 trials to ' +
      'investigate how or whether a drug affects the body. They involve very limited human exposure to the drug ' +
      'and have no therapeutic or diagnostic goals (for example, screening studies, microdose studies).',
    source: FROM_GLOSSARY,
  },
  PHASE1: {
    label: 'Phase 1',
    short: 'First tests in a small group of people, mainly for safety and dose.',
    definition:
      'A phase of research to describe clinical trials that focus on the safety of a drug. They are usually ' +
      "conducted with healthy volunteers, and the goal is to determine the drug's most frequent and serious " +
      'adverse events and, often, how the drug is broken down and excreted by the body. These trials usually ' +
      'involve a small number of participants.',
    source: FROM_GLOSSARY,
  },
  PHASE1_PHASE2: {
    label: 'Phase 1/Phase 2',
    short: 'Phases 1 and 2 in one study: it tests doses for safety, then looks for early signs that the treatment works.',
    definition: 'Trials that are a combination of phases 1 and 2.',
    source: FROM_DEFINITIONS,
  },
  PHASE2: {
    label: 'Phase 2',
    short: 'Tests whether a treatment works in people with the condition, while safety is still checked.',
    definition:
      'A phase of research to describe clinical trials that gather preliminary data on whether a drug works in ' +
      "people who have a certain condition/disease (that is, the drug's effectiveness). For example, participants " +
      'receiving the drug may be compared to similar participants receiving a different treatment, usually an ' +
      'inactive substance (called a placebo) or a different drug. Safety continues to be evaluated, and short-term ' +
      'adverse events are studied.',
    source: FROM_GLOSSARY,
  },
  PHASE2_PHASE3: {
    label: 'Phase 2/Phase 3',
    short: 'Phases 2 and 3 in one study: it tests whether a treatment works, then compares it with usual care in more people.',
    definition: 'Trials that are a combination of phases 2 and 3.',
    source: FROM_DEFINITIONS,
  },
  PHASE3: {
    label: 'Phase 3',
    short: 'Larger studies that compare a treatment with usual care, to test how well it works and how safe it is.',
    definition:
      "A phase of research to describe clinical trials that gather more information about a drug's safety and " +
      'effectiveness by studying different populations and different dosages and by using the drug in ' +
      'combination with other drugs. These studies typically involve more participants.',
    source: FROM_GLOSSARY,
  },
  PHASE4: {
    label: 'Phase 4',
    short: 'Studies of a treatment after it is approved, to learn more about its risks, benefits and best use.',
    definition:
      'A phase of research to describe clinical trials occurring after FDA has approved a drug for marketing. They ' +
      'include postmarket requirement and commitment studies that are required of or agreed to by the study ' +
      "sponsor. These trials gather additional information about a drug's safety, efficacy, or optimal use.",
    source: FROM_GLOSSARY,
  },
  NA: {
    label: 'Not applicable',
    short: 'No FDA-defined phase applies to this study, as with many studies of devices, procedures or behavior.',
    definition: 'Describes trials without FDA-defined phases, including trials of devices or behavioral interventions.',
    source: FROM_GLOSSARY,
  },
  NOT_COLLECTED: {
    label: 'No phase (observational study)',
    short: 'Phases apply only to studies that test a treatment, so the registry records none for this kind of study.',
    definition:
      'The registry collects a phase only for interventional studies. Observational and expanded-access studies ' +
      'have no phase field, so this site shows them in a category of their own instead of treating the phase as ' +
      'missing.',
    source: WRITTEN_FOR_PROJECT,
  },
});

/** Statuses in the order of a study's life, as the registry's glossary lists them, then expanded-access statuses. */
const status = vocabulary<OverallStatus>({
  NOT_YET_RECRUITING: {
    label: 'Not yet recruiting',
    short: 'The study has not started enrolling participants yet.',
    definition: 'The study has not started recruiting participants.',
    source: FROM_GLOSSARY,
  },
  RECRUITING: {
    label: 'Recruiting',
    short: 'The study is enrolling participants now.',
    definition: 'The study is currently recruiting participants.',
    source: FROM_GLOSSARY,
  },
  ENROLLING_BY_INVITATION: {
    label: 'Enrolling by invitation',
    short: 'Only people from a group the researchers chose in advance can join, and only by invitation.',
    definition:
      'The study is selecting its participants from a population, or group of people, decided on by the ' +
      'researchers in advance. These studies are not open to everyone who meets the eligibility criteria but only ' +
      'to people in that particular population, who are specifically invited to participate.',
    source: FROM_GLOSSARY,
  },
  ACTIVE_NOT_RECRUITING: {
    label: 'Active, not recruiting',
    short: 'The study is under way, but it is not taking new participants.',
    definition:
      'The study is ongoing, and participants are receiving an intervention or being examined, but potential ' +
      'participants are not currently being recruited or enrolled.',
    source: FROM_GLOSSARY,
  },
  SUSPENDED: {
    label: 'Suspended',
    short: 'The study has paused and may start again.',
    definition: 'The study has stopped early but may start again.',
    source: FROM_GLOSSARY,
  },
  TERMINATED: {
    label: 'Terminated',
    short: 'The study stopped early and will not start again.',
    definition:
      'The study has stopped early and will not start again. Participants are no longer being examined or treated.',
    source: FROM_GLOSSARY,
  },
  COMPLETED: {
    label: 'Completed',
    short: 'The study has ended as planned.',
    definition:
      'The study has ended normally, and participants are no longer being examined or treated (that is, the last ' +
      "participant's last visit has occurred).",
    source: FROM_GLOSSARY,
  },
  WITHDRAWN: {
    label: 'Withdrawn',
    short: 'The study stopped before anyone enrolled.',
    definition: 'The study stopped early, before enrolling its first participant.',
    source: FROM_GLOSSARY,
  },
  UNKNOWN: {
    label: 'Unknown status',
    short: 'The planned end date has passed and the sponsor has not confirmed the status for over 2 years.',
    definition:
      'A type of recruitment status. It identifies a study on ClinicalTrials.gov whose last known status was ' +
      'recruiting; not yet recruiting; or active, not recruiting but that has passed its completion date, and the ' +
      'status has not been verified within the past 2 years. Studies with an unknown status are considered closed ' +
      'studies.',
    source: FROM_GLOSSARY,
  },
  AVAILABLE: {
    label: 'Available',
    short: 'Patients who are not in a trial may be able to get the treatment through expanded access.',
    definition:
      'Expanded access is currently available for this investigational treatment, and patients who are not ' +
      'participants in the clinical study may be able to gain access to the drug, biologic, or medical device being ' +
      'studied.',
    source: FROM_GLOSSARY,
  },
  NO_LONGER_AVAILABLE: {
    label: 'No longer available',
    short: 'Expanded access to the treatment has ended and will not return.',
    definition:
      'Expanded access was available for this intervention previously but is not currently available and will not ' +
      'be available in the future.',
    source: FROM_GLOSSARY,
  },
  TEMPORARILY_NOT_AVAILABLE: {
    label: 'Temporarily not available',
    short: 'Expanded access to the treatment is paused, and it is expected to return.',
    definition:
      'Expanded access is not currently available for this intervention but is expected to be available in the ' +
      'future.',
    source: FROM_GLOSSARY,
  },
  APPROVED_FOR_MARKETING: {
    label: 'Approved for marketing',
    short: 'The treatment is now approved by the FDA for use by the public.',
    definition:
      'The intervention has been approved by the U.S. Food and Drug Administration (FDA) for use by the public.',
    source: FROM_GLOSSARY,
  },
  WITHHELD: {
    label: 'Withheld',
    short: 'A trial of a device the FDA has not approved yet. The registry hides its details until it does.',
    definition:
      'The record of a trial of a device that the U.S. Food and Drug Administration (FDA) has not yet approved ' +
      'or cleared. The registry withholds its details until the FDA approves or clears the device, and shows the ' +
      'title "[Trial of device that is not approved or cleared by the U.S. FDA]".',
    source: WRITTEN_FOR_PROJECT,
  },
});

const conditionGroup: VocabularyValue[] = [
  ...SPECIFIC_GROUPS.map((group) => ({
    code: group.id,
    label: group.label,
    short: group.short,
    definition: specificGroupDefinition(group),
    source: WRITTEN_FOR_PROJECT,
  })),
  ...FALLBACK_GROUPS.map((group) => ({
    code: group.id,
    label: group.label,
    short: group.short,
    definition: group.definition,
    source: WRITTEN_FOR_PROJECT,
  })),
];

/** States the rules that place a study in the group, so a reader can check any assignment. */
function specificGroupDefinition(group: SpecificGroup): string {
  const headings = group.mesh.map((heading) => `"${heading.term}" (${heading.id})`);
  const definition =
    `A study is in this group when either rule matches. From its MeSH terms: the registry matched a condition ` +
    `or keyword to ${joinWithOr(headings)}, or to a narrower heading. From its condition text: a condition ` +
    `mentions ${group.textRule}.`;
  return group.matchWithCancerWord.length > 0 ? `${definition} ${CANCER_WORDS_DESCRIPTION}` : definition;
}

function joinWithOr(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} or ${items.at(-1)}`;
}

const conditionGroupSource = vocabulary<'mesh' | 'text'>({
  mesh: {
    label: 'MeSH terms and condition text',
    short: "Grouped by the registry's standard medical terms and by the words of the sponsor's conditions.",
    definition:
      'The registry assigned MeSH terms to the study, so its groups come from those terms and the broader ' +
      'headings above them, together with the words of its conditions. The definition of each group states both ' +
      'rules.',
    source: WRITTEN_FOR_PROJECT,
  },
  text: {
    label: 'Condition text only',
    short: 'The registry matched no standard medical terms, so the groups come from the condition names alone.',
    definition:
      'The registry assigned no MeSH terms to the study, so its groups come from the words of its conditions ' +
      'alone. The definition of each group states the words it looks for.',
    source: WRITTEN_FOR_PROJECT,
  },
});

const agencyClass = vocabulary<AgencyClass>({
  INDUSTRY: {
    label: 'Industry',
    short: 'A company, such as a drug or medical device maker.',
    definition: 'A company, for example a pharmaceutical or medical device company.',
    source: ADAPTED_FROM_GLOSSARY,
  },
  NIH: {
    label: 'U.S. National Institutes of Health',
    short: "The U.S. government's medical research agency, including the National Cancer Institute.",
    definition: 'The U.S. National Institutes of Health or one of its institutes, such as the National Cancer Institute.',
    source: ADAPTED_FROM_GLOSSARY,
  },
  FED: {
    label: 'Other U.S. federal agency',
    short: 'A U.S. federal agency other than the NIH, such as the FDA, the CDC or Veterans Affairs.',
    definition:
      'A U.S. federal agency other than the National Institutes of Health, for example the U.S. Food and Drug ' +
      'Administration, the Centers for Disease Control and Prevention or the U.S. Department of Veterans Affairs.',
    source: ADAPTED_FROM_GLOSSARY,
  },
  OTHER_GOV: {
    label: 'Other government',
    short: 'A government body that is not a U.S. federal agency, such as a public hospital in another country.',
    definition:
      'A government organization other than a U.S. federal agency, such as a state agency, a foreign government ' +
      'agency or a public hospital.',
    source: WRITTEN_FOR_PROJECT,
  },
  NETWORK: {
    label: 'Research network',
    short: 'A group of hospitals and researchers that run studies together, such as a cancer research group.',
    definition:
      "A network or cooperative group of institutions that run studies together, such as the Children's " +
      'Oncology Group or ECOG-ACRIN.',
    source: WRITTEN_FOR_PROJECT,
  },
  OTHER: {
    label: 'Other organization',
    short: 'A university, hospital, foundation or other organization that is not a company or a government agency.',
    definition:
      'All other organizations, including universities, hospitals, foundations and community-based organizations.',
    source: ADAPTED_FROM_GLOSSARY,
  },
  INDIV: {
    label: 'Individual',
    short: 'A person rather than an organization.',
    definition: 'A person, such as an investigator, who sponsors or supports the study.',
    source: ADAPTED_FROM_GLOSSARY,
  },
  AMBIG: {
    label: 'Unclear',
    short: 'The registry could not tell which type of organization this is.',
    definition: 'The registry could not assign a single type to the organization.',
    source: WRITTEN_FOR_PROJECT,
  },
  UNKNOWN: {
    label: 'Not reported',
    short: 'The registry does not say which type of organization this is.',
    definition: 'The registry has not assigned a type to the organization.',
    source: WRITTEN_FOR_PROJECT,
  },
});

const dateType = vocabulary<'ACTUAL' | 'ESTIMATED'>({
  ACTUAL: {
    label: 'Actual',
    short: 'The date has passed, or the number is final.',
    definition: 'An actual date is a date that has passed. An actual enrollment is the number of people who took part.',
    source: ADAPTED_FROM_GLOSSARY,
  },
  ESTIMATED: {
    label: 'Estimated',
    short: 'A planned date or a target number, which may change.',
    definition:
      'An estimated date is the date the researchers expect. An estimated enrollment is the number of ' +
      'participants the researchers plan to enroll.',
    source: ADAPTED_FROM_GLOSSARY,
  },
});

const ageGroup = vocabulary<AgeGroup>({
  CHILD: {
    label: 'Child',
    short: 'Under 18 years old.',
    definition: 'From birth to 17 years old.',
    source: ADAPTED_FROM_GLOSSARY,
  },
  ADULT: {
    label: 'Adult',
    short: '18 to 64 years old.',
    definition: 'From 18 to 64 years old.',
    source: ADAPTED_FROM_GLOSSARY,
  },
  OLDER_ADULT: {
    label: 'Older adult',
    short: '65 years old and over.',
    definition: '65 years old and over.',
    source: ADAPTED_FROM_GLOSSARY,
  },
});

const sex = vocabulary<Sex>({
  ALL: { label: 'All', short: 'Open to people of any sex.', definition: null, source: null },
  FEMALE: { label: 'Female', short: 'Open only to females.', definition: null, source: null },
  MALE: { label: 'Male', short: 'Open only to males.', definition: null, source: null },
});

const interventionType = vocabulary<InterventionType>({
  DRUG: {
    label: 'Drug',
    short: 'A medicine, including a placebo, which is an inactive look-alike.',
    definition: 'A drug, including a placebo.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  BIOLOGICAL: {
    label: 'Biological',
    short: 'A product made from living cells, such as a vaccine, an antibody or a cell therapy.',
    definition: 'A biological product, including a vaccine.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  GENETIC: {
    label: 'Genetic',
    short: 'A treatment that works through genes or cells, such as gene transfer or stem cells.',
    definition: 'A genetic intervention, including gene transfer, stem cell and recombinant DNA.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  RADIATION: {
    label: 'Radiation',
    short: 'Treatment with radiation, such as radiation therapy for cancer.',
    definition: 'Radiation, for example radiation therapy.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  PROCEDURE: {
    label: 'Procedure',
    short: 'A procedure or surgery, such as a transplant, a biopsy or a blood draw.',
    definition: 'A procedure or surgery.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  DEVICE: {
    label: 'Device',
    short: 'A medical device, including a sham device used for comparison.',
    definition: 'A medical device, including a sham.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  BEHAVIORAL: {
    label: 'Behavioral',
    short: 'Support that changes behavior, such as counseling, therapy or coaching on lifestyle.',
    definition: 'A behavioral intervention, for example psychotherapy or lifestyle counseling.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  DIETARY_SUPPLEMENT: {
    label: 'Dietary supplement',
    short: 'A supplement such as a vitamin or a mineral.',
    definition: 'A dietary supplement, for example vitamins or minerals.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  COMBINATION_PRODUCT: {
    label: 'Combination product',
    short: 'A product that combines a drug, a device or a biological product, such as a drug given by a device.',
    definition:
      'A product that combines a drug and a device, a biological product and a device, a drug and a biological ' +
      'product, or all three.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  DIAGNOSTIC_TEST: {
    label: 'Diagnostic test',
    short: 'A test that finds or measures a disease, such as a scan or a laboratory test.',
    definition: 'A diagnostic test, for example imaging or an in vitro test.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  OTHER: {
    label: 'Other',
    short: 'An intervention that fits none of the other types, such as collecting samples or questionnaires.',
    definition: 'An intervention that fits none of the other types.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
});

const armType = vocabulary<ArmType>({
  EXPERIMENTAL: {
    label: 'Experimental',
    short: 'This group gets the treatment being tested.',
    definition:
      'An arm type in which a group of participants receives the intervention/treatment that is the focus of the ' +
      'clinical trial.',
    source: FROM_GLOSSARY,
  },
  ACTIVE_COMPARATOR: {
    label: 'Active comparator',
    short: 'This group gets a treatment already known to work, for comparison.',
    definition:
      'An arm type in which a group of participants receives an intervention/treatment considered to be effective ' +
      '(or active) by health care providers.',
    source: FROM_GLOSSARY,
  },
  PLACEBO_COMPARATOR: {
    label: 'Placebo comparator',
    short: 'This group gets a placebo, an inactive look-alike, for comparison.',
    definition: 'An arm type in which a group of participants receives a placebo during a clinical trial.',
    source: FROM_GLOSSARY,
  },
  SHAM_COMPARATOR: {
    label: 'Sham comparator',
    short: 'This group gets a fake procedure or device that looks real, for comparison.',
    definition:
      'An arm type in which a group of participants receives a procedure or device that appears to be the same as ' +
      'the actual procedure or device being studied but does not contain active processes or components.',
    source: FROM_GLOSSARY,
  },
  NO_INTERVENTION: {
    label: 'No intervention',
    short: 'This group gets no study treatment.',
    definition:
      'An arm type in which a group of participants does not receive any intervention/treatment during the ' +
      'clinical trial.',
    source: FROM_GLOSSARY,
  },
  OTHER: {
    label: 'Other',
    short: 'This group has a role that fits none of the other types.',
    definition: 'An arm whose role fits none of the other arm types.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
});

const allocation = vocabulary<Allocation>({
  RANDOMIZED: {
    label: 'Randomized',
    short: 'Participants are placed into groups by chance, like a coin toss.',
    definition:
      'A type of allocation strategy in which participants are assigned to the arms of a clinical trial by chance.',
    source: FROM_GLOSSARY,
  },
  NON_RANDOMIZED: {
    label: 'Non-randomized',
    short: "Participants are placed into groups by a method other than chance, such as a doctor's choice.",
    definition:
      'Participants are expressly assigned to intervention groups through a non-random method, such as physician ' +
      'choice.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  NA: {
    label: 'Not applicable (one group)',
    short: 'Everyone in the study gets the same treatment, so there are no groups to assign people to.',
    definition: 'Used for a single-arm trial, in which there is only one group.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
});

const interventionModel = vocabulary<InterventionModel>({
  SINGLE_GROUP: {
    label: 'Single group',
    short: 'Everyone in the study gets the same treatment.',
    definition:
      'A type of intervention model describing a clinical trial in which all participants receive the same ' +
      'intervention/treatment.',
    source: FROM_GLOSSARY,
  },
  PARALLEL: {
    label: 'Parallel',
    short: 'Two or more groups get different treatments at the same time.',
    definition:
      'A type of intervention model describing a clinical trial in which two or more groups of participants ' +
      'receive different interventions. For example, a two-arm parallel assignment involves two groups of ' +
      'participants. One group receives drug A, and the other group receives drug B. So during the trial, ' +
      'participants in one group receive drug A "in parallel" to participants in the other group, who receive drug B.',
    source: FROM_GLOSSARY,
  },
  CROSSOVER: {
    label: 'Crossover',
    short: 'Each group gets two or more treatments one after the other, in a different order.',
    definition:
      'A type of intervention model describing a clinical trial in which groups of participants receive two or ' +
      'more interventions in a specific order. For example, two-by-two cross-over assignment involves two groups of ' +
      'participants. One group receives drug A during the initial phase of the trial, followed by drug B during a ' +
      'later phase. The other group receives drug B during the initial phase, followed by drug A. So during the ' +
      'trial, participants "cross over" to the other drug. All participants receive drug A and drug B at some point ' +
      'during the trial but in a different order, depending on the group to which they are assigned.',
    source: FROM_GLOSSARY,
  },
  FACTORIAL: {
    label: 'Factorial',
    short: 'Groups get different combinations of two or more treatments.',
    definition:
      'A type of intervention model describing a clinical trial in which groups of participants receive one of ' +
      'several combinations of interventions. For example, two-by-two factorial assignment involves four groups of ' +
      'participants. Each group receives one of the following pairs of interventions: (1) drug A and drug B, (2) ' +
      'drug A and a placebo, (3) a placebo and drug B, or (4) a placebo and a placebo. So during the trial, all ' +
      'possible combinations of the two drugs (A and B) and the placebos are given to different groups of ' +
      'participants.',
    source: FROM_GLOSSARY,
  },
  SEQUENTIAL: {
    label: 'Sequential',
    short: 'Groups start one after another, for example at higher doses once a lower dose has proved safe.',
    definition:
      'Groups of participants are assigned to receive interventions based on prior milestones being reached in ' +
      'the study, such as in some dose escalation and adaptive design studies.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
});

const masking = vocabulary<Masking>({
  NONE: {
    label: 'None (open label)',
    short: 'Everyone involved, including the participants, knows which treatment each participant gets.',
    definition: 'No one involved in the trial is prevented from knowing which intervention each participant receives.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  SINGLE: {
    label: 'Single',
    short: 'One party, often the participants, does not know who gets which treatment.',
    definition:
      'One of the parties the registry lists (participant, care provider, investigator, outcomes assessor) does ' +
      'not know which intervention each participant receives.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  DOUBLE: {
    label: 'Double',
    short: 'Two parties, often the participants and the investigators, do not know who gets which treatment.',
    definition:
      'Two of the parties the registry lists (participant, care provider, investigator, outcomes assessor) do not ' +
      'know which intervention each participant receives.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  TRIPLE: {
    label: 'Triple',
    short: 'Three parties, for example participants, investigators and assessors, do not know who gets which treatment.',
    definition:
      'Three of the parties the registry lists (participant, care provider, investigator, outcomes assessor) do ' +
      'not know which intervention each participant receives.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  QUADRUPLE: {
    label: 'Quadruple',
    short: 'Participants, care providers, investigators and assessors: none of them know who gets which treatment.',
    definition:
      'All four parties the registry lists (participant, care provider, investigator, outcomes assessor) do not ' +
      'know which intervention each participant receives.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
});

const maskedParty = vocabulary<MaskedParty>({
  PARTICIPANT: {
    label: 'Participant',
    short: 'The people taking part in the study.',
    definition: null,
    source: null,
  },
  CARE_PROVIDER: {
    label: 'Care provider',
    short: 'The doctors and nurses who treat the participants.',
    definition: null,
    source: null,
  },
  INVESTIGATOR: {
    label: 'Investigator',
    short: 'The researchers who run the study.',
    definition: null,
    source: null,
  },
  OUTCOMES_ASSESSOR: {
    label: 'Outcomes assessor',
    short: 'The person who measures the results.',
    definition: 'The individual who evaluates the outcome(s) of interest.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
});

const primaryPurpose = vocabulary<PrimaryPurpose>({
  TREATMENT: {
    label: 'Treatment',
    short: 'Tests ways to treat a disease or condition.',
    definition:
      'One or more interventions are being evaluated for treating a disease, syndrome, or condition.',
    source: FROM_DEFINITIONS,
  },
  PREVENTION: {
    label: 'Prevention',
    short: 'Tests ways to keep a disease or health condition from developing.',
    definition:
      'One or more interventions are being assessed for preventing the development of a specific disease or ' +
      'health condition.',
    source: FROM_DEFINITIONS,
  },
  DIAGNOSTIC: {
    label: 'Diagnostic',
    short: 'Tests ways to find out whether someone has a disease or condition.',
    definition: 'One or more interventions are being evaluated for identifying a disease or health condition.',
    source: FROM_DEFINITIONS,
  },
  SUPPORTIVE_CARE: {
    label: 'Supportive care',
    short: 'Tests ways to improve comfort, reduce side effects or keep up health during illness or treatment.',
    definition:
      'One or more interventions are evaluated for maximizing comfort, minimizing side effects, or mitigating ' +
      "against a decline in the participant's health or function.",
    source: FROM_DEFINITIONS,
  },
  SCREENING: {
    label: 'Screening',
    short: 'Tests ways to find a condition, or its risk factors, in people not known to have it.',
    definition:
      'One or more interventions are assessed or examined for identifying a condition, or risk factors for a ' +
      'condition, in people who are not yet known to have the condition or risk factor.',
    source: FROM_DEFINITIONS,
  },
  HEALTH_SERVICES_RESEARCH: {
    label: 'Health services research',
    short: 'Studies how health care is delivered, organized or paid for.',
    definition:
      'One or more interventions for evaluating the delivery, processes, management, organization, or financing ' +
      'of healthcare.',
    source: FROM_DEFINITIONS,
  },
  BASIC_SCIENCE: {
    label: 'Basic science',
    short: 'Studies how a treatment works in the body, rather than whether it helps patients.',
    definition:
      'One or more interventions for examining the basic mechanism of action (for example, physiology or ' +
      'biomechanics of an intervention).',
    source: FROM_DEFINITIONS,
  },
  DEVICE_FEASIBILITY: {
    label: 'Device feasibility',
    short: 'A small, early test of whether a medical device works as designed.',
    definition:
      'An intervention of a device product is being evaluated in a small clinical trial (generally fewer than 10 ' +
      'participants) to determine the feasibility of the product; or a clinical trial to test a prototype device ' +
      'for feasibility and not health outcomes. Such studies are conducted to confirm the design and operating ' +
      'specifications of a device before beginning a full clinical trial.',
    source: FROM_DEFINITIONS,
  },
  ECT: {
    label: 'Education, counseling or training',
    short: 'Tests ways of teaching, counseling or training people.',
    definition: 'One or more interventions for education, counseling or training. Older records use this purpose.',
    source: WRITTEN_FOR_PROJECT,
  },
  OTHER: {
    label: 'Other',
    short: 'A purpose that fits none of the other types.',
    definition: 'None of the other options applies.',
    source: FROM_DEFINITIONS,
  },
});

const observationalModel = vocabulary<ObservationalModel>({
  COHORT: {
    label: 'Cohort',
    short: 'Follows a group of people who share something, such as a condition, over time.',
    definition:
      'Group of individuals, initially defined and composed, with common characteristics (for example, condition, ' +
      'birth year), who are examined or traced over a given time period.',
    source: FROM_DEFINITIONS,
  },
  CASE_CONTROL: {
    label: 'Case-control',
    short: 'Compares people who have a condition with similar people who do not.',
    definition:
      'Group of individuals with specific characteristics (for example, conditions or exposures) compared to ' +
      'group(s) with different characteristics, but otherwise similar.',
    source: FROM_DEFINITIONS,
  },
  CASE_ONLY: {
    label: 'Case-only',
    short: 'Studies one group of people who all have the condition.',
    definition: 'Single group of individuals with specific characteristics.',
    source: FROM_DEFINITIONS,
  },
  CASE_CROSSOVER: {
    label: 'Case-crossover',
    short: 'Compares each person shortly before a health event with the same person at an earlier time.',
    definition:
      'Characteristics of case immediately prior to disease onset (sometimes called the hazard period) compared to ' +
      'characteristics of same case at a prior time (that is, control period).',
    source: FROM_DEFINITIONS,
  },
  ECOLOGIC_OR_COMMUNITY: {
    label: 'Ecologic or community',
    short: 'Compares whole populations, such as countries or regions, rather than individual people.',
    definition:
      'Geographically defined populations, such as countries or regions within a country, compared on a variety of ' +
      'environmental (for example, air pollution intensity, hours of sunlight) and/or global measures not reducible ' +
      'to individual level characteristics (for example, healthcare system, laws or policies median income, ' +
      'average fat intake, disease rate).',
    source: FROM_DEFINITIONS,
  },
  FAMILY_BASED: {
    label: 'Family-based',
    short: 'Studies members of the same families, for example in genetic studies or studies of twins.',
    definition:
      'Studies conducted among family members, such as genetic studies within families or twin studies and studies ' +
      'of family environment.',
    source: FROM_DEFINITIONS,
  },
  DEFINED_POPULATION: {
    label: 'Defined population',
    short: 'Studies everyone in a population defined in advance. Older records use this design.',
    definition: 'A population defined in advance, such as the residents of one area. Older records use this design.',
    source: WRITTEN_FOR_PROJECT,
  },
  NATURAL_HISTORY: {
    label: 'Natural history',
    short: 'Follows how a condition develops over time. Older records use this design.',
    definition: 'People with a condition followed over time to learn how it develops. Older records use this design.',
    source: WRITTEN_FOR_PROJECT,
  },
  OTHER: {
    label: 'Other',
    short: 'A design that fits none of the other types. The study description explains it.',
    definition: 'A design that fits none of the other types. The detailed description of the study explains it.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
});

const timePerspective = vocabulary<TimePerspective>({
  RETROSPECTIVE: {
    label: 'Retrospective',
    short: 'Looks back at information collected before people joined the study.',
    definition: 'Looks back using observations collected mostly before participants were selected and enrolled.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  PROSPECTIVE: {
    label: 'Prospective',
    short: 'Follows people forward in time after they join.',
    definition: 'Looks forward using observations collected regularly, mostly after participants enroll.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  CROSS_SECTIONAL: {
    label: 'Cross-sectional',
    short: 'Measures things at a single point in time, usually when people join.',
    definition: 'Observations or measurements made at a single point in time, usually when participants enroll.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
  OTHER: {
    label: 'Other',
    short: 'A time frame that fits none of the other types.',
    definition: 'A time frame that fits none of the other types. The detailed description of the study explains it.',
    source: ADAPTED_FROM_DEFINITIONS,
  },
});

const dataNote = vocabulary<DataNote>({
  START_ESTIMATE_PASSED: {
    label: 'Estimated start date has passed',
    short: 'The start date is still marked as estimated, but it has passed. The record may be out of date.',
    definition:
      'The start date is marked as estimated, and its month ended before the data was copied. A recruiting study ' +
      'has usually started, so the record has probably not been updated. Dates are compared by month, so a date in ' +
      'the month of the copy is not flagged.',
    source: WRITTEN_FOR_PROJECT,
  },
  PRIMARY_COMPLETION_ESTIMATE_PASSED: {
    label: 'Estimated primary completion date has passed',
    short: 'The date for collecting the main results is still estimated, but it has passed. The record may be out of date.',
    definition:
      'The primary completion date is marked as estimated, and its month ended before the data was copied. Either ' +
      'the study has collected its main data and the record has not been updated, or the study is running later ' +
      'than planned. Dates are compared by month, so a date in the month of the copy is not flagged.',
    source: WRITTEN_FOR_PROJECT,
  },
  STATUS_NOT_VERIFIED_12_MONTHS: {
    label: 'Not confirmed in the past 12 months',
    short: 'The sponsor has not confirmed this record for over a year, so its status and dates may be out of date.',
    definition:
      'The month in which the sponsor last confirmed the record is more than 12 months before the month the data ' +
      'was copied. The registry itself shows a recruiting study as unknown status only after 2 years.',
    source: WRITTEN_FOR_PROJECT,
  },
  ENROLLMENT_PLACEHOLDER: {
    label: 'Enrollment is likely a placeholder',
    short: 'The planned number of participants, such as 99,999, looks like a placeholder rather than a real target.',
    definition:
      'The enrollment count is 9,999 or more and made only of nines. Sponsors enter such numbers when a study, ' +
      'such as a registry, has no fixed size. The count is kept as entered but should not be added up or compared.',
    source: WRITTEN_FOR_PROJECT,
  },
});

export const VOCABULARIES: Record<VocabularyKey, VocabularyValue[]> = {
  studyType,
  phase,
  status,
  conditionGroup,
  conditionGroupSource,
  agencyClass,
  dateType,
  ageGroup,
  sex,
  interventionType,
  armType,
  allocation,
  interventionModel,
  masking,
  maskedParty,
  primaryPurpose,
  observationalModel,
  timePerspective,
  dataNote,
};
