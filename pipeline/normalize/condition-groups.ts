/**
 * Condition groups: a fixed, small vocabulary that lets a reader filter 345
 * trials with about 900 distinct condition strings.
 *
 * A trial's groups are the union of two sources, and both are read for every
 * trial:
 * - the MeSH terms the registry assigned, with the broader headings above
 *   them. The registry matches the conditions and keywords to MeSH terms
 *   automatically, so it can add a group that the condition text does not
 *   name.
 * - the words of the conditions as the sponsor entered them, which catch
 *   groups the registry's matching missed, as when it matched neither
 *   "NSCLC" nor "SCLC" in a trial that lists both lung cancers.
 * When neither source names a specific group, a fallback group says whether
 * the trial is about cancer at all.
 */
import type { ConditionGroupId } from '@shared/contract';

export interface MeshHeading {
  id: string;
  term: string;
}

/** A group of one cancer type or one condition, with the rules that place a trial in it. */
export interface SpecificGroup {
  id: Exclude<ConditionGroupId, FallbackGroupId>;
  label: string;
  /** Plain language for the interface, at most 120 characters. */
  short: string;
  /** A trial matches when the registry assigned one of these headings or a narrower one. */
  mesh: readonly MeshHeading[];
  /** Text patterns that place a condition in the group on their own. */
  matchAlone: readonly RegExp[];
  /** Text patterns that count only when the same condition also mentions cancer. */
  matchWithCancerWord: readonly RegExp[];
  /** The text rule in words, for the glossary. */
  textRule: string;
}

type FallbackGroupId = 'several-or-unspecified-cancers' | 'other-condition' | 'unclassified';

/**
 * A cancer word. Organ words such as "breast" count only together with one,
 * so "Breast Feeding" does not land in the breast cancer group.
 */
const CANCER_WORD = /cancer|carcinoma|neoplasm|tumou?r|malignan|metasta/i;

/** "Non-Malignant Neoplasm" and "nonmalignant" say that a condition is not cancer. */
const NOT_MALIGNANT = /\bnon-?\s*malignan/i;

/** CANCER_WORD and NOT_MALIGNANT in words, for the glossary. */
export const CANCER_WORDS_DESCRIPTION =
  'A cancer word is cancer, carcinoma, neoplasm, tumor (or tumour), or a word that starts with malignan or ' +
  'metasta. A condition that says it is non-malignant does not count.';

/** The heading above every cancer in MeSH. */
export const NEOPLASMS: MeshHeading = { id: 'D009369', term: 'Neoplasms' };

/**
 * MeSH also files paraneoplastic syndromes under Neoplasms. They are immune
 * conditions that a cancer elsewhere can trigger, and the registry attaches
 * them to autoimmune diseases such as myasthenia gravis, so this heading
 * cancels "Neoplasms" as evidence that a trial is about cancer.
 */
export const PARANEOPLASTIC_SYNDROMES: MeshHeading = { id: 'D010257', term: 'Paraneoplastic Syndromes' };

// Abbreviations are matched case-sensitively as whole words, so "ALL" matches
// and "all patients" does not. Organ words start at a word boundary, so
// "adrenal" does not match "renal" and "Behavioral" does not match "oral".
export const SPECIFIC_GROUPS: readonly SpecificGroup[] = [
  {
    id: 'leukemia',
    label: 'Leukemia',
    short: 'Cancers of the blood-forming cells in the bone marrow, such as AML, ALL, CLL and CML.',
    mesh: [{ id: 'D007938', term: 'Leukemia' }],
    matchAlone: [/leuka?emia/i, /\b(?:AML|ALL|CLL|CML)\b/],
    matchWithCancerWord: [],
    textRule: 'leukemia (or leukaemia), or the abbreviation AML, ALL, CLL or CML',
  },
  {
    id: 'lymphoma',
    label: 'Lymphoma',
    short: 'Cancers that start in lymphocytes, white blood cells of the immune system found in lymph nodes.',
    mesh: [{ id: 'D008223', term: 'Lymphoma' }],
    // "Anaplastic Lymphoma Kinase" names a gene, not a lymphoma.
    matchAlone: [/lymphoma(?!\s+kinase)/i],
    matchWithCancerWord: [],
    textRule: 'lymphoma, other than in the gene name "anaplastic lymphoma kinase"',
  },
  {
    id: 'myeloma',
    label: 'Myeloma and plasma cell disorders',
    short: 'Multiple myeloma and related conditions of plasma cells, the white blood cells that make antibodies.',
    mesh: [
      { id: 'D009101', term: 'Multiple Myeloma' },
      { id: 'D054219', term: 'Neoplasms, Plasma Cell' },
      { id: 'D010265', term: 'Paraproteinemias' },
    ],
    matchAlone: [/myeloma|plasma cell|gammopathy|amyloidosis/i],
    matchWithCancerWord: [],
    textRule: 'myeloma, plasma cell, gammopathy or amyloidosis',
  },
  {
    id: 'mds-mpn',
    label: 'Myelodysplastic and myeloproliferative neoplasms',
    short: 'Bone marrow diseases in which blood cells form abnormally or in excess. Some can turn into leukemia.',
    mesh: [
      { id: 'D009190', term: 'Myelodysplastic Syndromes' },
      { id: 'D009196', term: 'Myeloproliferative Disorders' },
    ],
    matchAlone: [/myelodysplas|myeloproliferative|myelofibrosis/i, /\b(?:MDS|MPN)\b/],
    matchWithCancerWord: [],
    textRule: 'myelodysplasia, myeloproliferative or myelofibrosis, or the abbreviation MDS or MPN',
  },
  {
    id: 'gvhd',
    label: 'Graft-versus-host disease',
    short: "A complication of a donor stem cell transplant in which the donor's immune cells attack the patient's body.",
    mesh: [{ id: 'D006086', term: 'Graft vs Host Disease' }],
    matchAlone: [/graft.{0,3}(?:versus|vs).{0,3}host/i, /\bGVHD\b/],
    matchWithCancerWord: [],
    textRule: 'graft versus host (or graft-vs-host), or the abbreviation GVHD',
  },
  {
    id: 'breast',
    label: 'Breast cancer',
    short: 'Cancer that starts in the breast.',
    mesh: [
      { id: 'D001943', term: 'Breast Neoplasms' },
      { id: 'D000071960', term: 'Breast Carcinoma In Situ' },
    ],
    matchAlone: [],
    matchWithCancerWord: [/\bbreast/i],
    textRule: 'breast together with a cancer word',
  },
  {
    id: 'lung',
    label: 'Lung cancer',
    short: 'Cancer that starts in the lungs, including non-small cell and small cell lung cancer.',
    mesh: [{ id: 'D008175', term: 'Lung Neoplasms' }],
    matchAlone: [/\b(?:NSCLC|SCLC)\b/],
    matchWithCancerWord: [/\blung/i],
    textRule: 'lung together with a cancer word, or the abbreviation NSCLC or SCLC',
  },
  {
    id: 'prostate',
    label: 'Prostate cancer',
    short: 'Cancer that starts in the prostate, a gland below the bladder in men.',
    mesh: [{ id: 'D011471', term: 'Prostatic Neoplasms' }],
    matchAlone: [],
    matchWithCancerWord: [/\bprostat/i],
    textRule: 'prostate or prostatic together with a cancer word',
  },
  {
    id: 'digestive',
    label: 'Digestive system cancers',
    short: 'Cancers of the digestive system, such as colon, rectal, stomach, esophageal, liver and pancreatic cancer.',
    mesh: [
      { id: 'D004067', term: 'Digestive System Neoplasms' },
      { id: 'D018281', term: 'Cholangiocarcinoma' },
    ],
    matchAlone: [/\bHCC\b/],
    matchWithCancerWord: [
      /\b(?:colorectal|colon|rectal|anal|liver|hepatocellular|gastric|stomach|gastrointestinal|biliary|gall ?bladder)\b/i,
      /\b(?:pancrea|o?esophag|cholangio)/i,
      /\bGI\b/,
    ],
    textRule:
      'colorectal, colon, rectal, anal, pancreas or pancreatic, liver, hepatocellular, gastric, stomach, ' +
      'esophagus or esophageal, gastrointestinal, GI, biliary, gallbladder or cholangiocarcinoma together with a ' +
      'cancer word, or the abbreviation HCC',
  },
  {
    id: 'gynecologic',
    label: 'Gynecologic cancers',
    short: 'Cancers of the female reproductive organs, such as ovarian, uterine, endometrial and cervical cancer.',
    mesh: [{ id: 'D005833', term: 'Genital Neoplasms, Female' }],
    matchAlone: [],
    matchWithCancerWord: [
      /\b(?:ovar|endometri|cervi|uter|vulv|vagin)/i,
      /\b(?:fallopian|peritoneal|female reproductive)\b/i,
    ],
    textRule:
      'ovary or ovarian, endometrium or endometrial, cervix or cervical, uterus or uterine, fallopian, ' +
      'peritoneal, vulva or vulvar, vagina or vaginal, or female reproductive together with a cancer word',
  },
  {
    id: 'urologic',
    label: 'Bladder, kidney and urinary tract cancers',
    short: 'Cancers of the bladder, kidneys and the tubes that carry urine.',
    mesh: [
      { id: 'D014571', term: 'Urologic Neoplasms' },
      { id: 'D002295', term: 'Carcinoma, Transitional Cell' },
    ],
    matchAlone: [],
    // The gall bladder belongs to the digestive system.
    matchWithCancerWord: [/\b(?:(?<!gall )bladder|urothelial|renal|kidney)\b/i, /\bureter/i],
    textRule:
      'bladder (but not gall bladder), urothelial, renal, kidney, ureter or ureteral together with a cancer word',
  },
  {
    id: 'skin',
    label: 'Melanoma and skin cancers',
    short: 'Melanoma, wherever it starts, and other cancers that start in the skin.',
    mesh: [
      { id: 'D012878', term: 'Skin Neoplasms' },
      { id: 'D008545', term: 'Melanoma' },
    ],
    matchAlone: [/melanoma|merkel/i],
    matchWithCancerWord: [/\b(?:skin|cutaneous)\b/i],
    textRule: 'melanoma or Merkel, or skin or cutaneous together with a cancer word',
  },
  {
    // MeSH files esophageal cancer under head and neck cancers as well as
    // under digestive system cancers, and the text rule does the same.
    id: 'head-neck',
    label: 'Head and neck cancers',
    short: 'Cancers of the mouth, throat, voice box, nose, salivary glands, thyroid or esophagus.',
    mesh: [{ id: 'D006258', term: 'Head and Neck Neoplasms' }],
    matchAlone: [],
    matchWithCancerWord: [
      /\b(?:head and neck|oral cavity|thyroid|salivary)\b/i,
      /\b(?:oropharyn|laryn|nasopharyn|o?esophag)/i,
    ],
    textRule:
      'head and neck, oral cavity, oropharynx, larynx, nasopharynx, thyroid, salivary, or esophagus or ' +
      'esophageal together with a cancer word',
  },
  {
    id: 'brain-spine',
    label: 'Brain and spinal cord tumors',
    short: 'Tumors in the brain or spinal cord, including gliomas and cancers that have spread there.',
    mesh: [
      { id: 'D016543', term: 'Central Nervous System Neoplasms' },
      { id: 'D005910', term: 'Glioma' },
    ],
    matchAlone: [/glioma|glioblastoma|astrocytoma|medulloblastoma|ependymoma/i],
    matchWithCancerWord: [/\b(?:brain|spinal cord)\b/i, /\bCNS\b/],
    textRule:
      'glioma, glioblastoma, astrocytoma, medulloblastoma or ependymoma, or brain, spinal cord or CNS ' +
      'together with a cancer word, which includes cancer that has spread to the brain',
  },
  {
    id: 'sarcoma',
    label: 'Sarcoma',
    short: 'Cancers that start in bone or in soft tissues such as muscle, fat and blood vessels.',
    mesh: [{ id: 'D012509', term: 'Sarcoma' }],
    // A carcinosarcoma is a mixed tumor, filed with the organ it starts in.
    matchAlone: [/(?<!carcino)sarcoma/i],
    matchWithCancerWord: [],
    textRule: 'sarcoma, but not carcinosarcoma',
  },
];

/** The groups used when no specific group matched. Their definitions state when each applies. */
export const FALLBACK_GROUPS: readonly { id: FallbackGroupId; label: string; short: string; definition: string }[] = [
  {
    id: 'several-or-unspecified-cancers',
    label: 'Several or unspecified cancers',
    short: 'Cancer studies that name no type covered by the other groups, such as studies open to any solid tumor.',
    definition:
      'No group above matched, and the study is about cancer: the registry assigned "Neoplasms" (D009369) or a ' +
      'narrower heading, or a condition contains a cancer word. MeSH also files paraneoplastic syndromes under ' +
      'Neoplasms, so a study whose headings include "Paraneoplastic Syndromes" (D010257) counts here only through ' +
      `its condition text. ${CANCER_WORDS_DESCRIPTION}`,
  },
  {
    id: 'other-condition',
    label: 'Conditions other than cancer',
    short: 'Studies of conditions that are not cancer, such as infections or memory loss.',
    definition:
      'The registry assigned MeSH terms, no group above matched, and neither the MeSH headings nor the condition ' +
      'text show that the study is about cancer.',
  },
  {
    id: 'unclassified',
    label: 'Not grouped',
    short: 'No group could be assigned from the conditions listed. These studies are counted here, never hidden.',
    definition:
      'The registry assigned no MeSH terms, no condition matched the text rule of any group, and no condition ' +
      'contains a cancer word. The conditions are shown as the sponsor entered them.',
  },
];

export interface ConditionGrouping {
  groups: ConditionGroupId[];
  /** 'text': the registry assigned no MeSH terms, so the groups come from the condition text alone. */
  source: 'mesh' | 'text';
}

/**
 * The groups of one trial, in vocabulary order. `assignedMesh` holds the MeSH
 * terms the registry assigned, and `meshAncestors` the broader headings above them.
 */
export function assignConditionGroups(
  conditions: readonly string[],
  assignedMesh: readonly MeshHeading[],
  meshAncestors: readonly MeshHeading[],
): ConditionGrouping {
  const headingIds = new Set([...assignedMesh, ...meshAncestors].map((heading) => heading.id));
  const source = assignedMesh.length > 0 ? 'mesh' : 'text';

  const matched = SPECIFIC_GROUPS.filter(
    (group) =>
      group.mesh.some((heading) => headingIds.has(heading.id)) ||
      conditions.some((condition) => textMatches(group, condition)),
  );
  if (matched.length > 0) return { groups: matched.map((group) => group.id), source };

  const aboutCancer =
    (headingIds.has(NEOPLASMS.id) && !headingIds.has(PARANEOPLASTIC_SYNDROMES.id)) || conditions.some(mentionsCancer);
  if (aboutCancer) return { groups: ['several-or-unspecified-cancers'], source };
  return { groups: [source === 'mesh' ? 'other-condition' : 'unclassified'], source };
}

function textMatches(group: SpecificGroup, condition: string): boolean {
  if (group.matchAlone.some((pattern) => pattern.test(condition))) return true;
  return mentionsCancer(condition) && group.matchWithCancerWord.some((pattern) => pattern.test(condition));
}

function mentionsCancer(condition: string): boolean {
  return CANCER_WORD.test(condition) && !NOT_MALIGNANT.test(condition);
}
