/**
 * Condition groups: a fixed, small vocabulary that lets a reader filter 345
 * trials with about 900 distinct condition strings.
 *
 * A trial's groups come from the MeSH terms the registry assigned to its
 * conditions. Only when the registry assigned none does a text rule read the
 * condition strings. The two sources are never mixed within one trial.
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
  /** Text patterns that count only when the same condition also contains a cancer word. */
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

/** CANCER_WORD in words, for the glossary. */
export const CANCER_WORDS_DESCRIPTION =
  'A cancer word is cancer, carcinoma, neoplasm, tumor (or tumour), or a word that starts with malignan or metasta.';

/** The heading above every cancer in MeSH. */
export const NEOPLASMS: MeshHeading = { id: 'D009369', term: 'Neoplasms' };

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
    matchAlone: [/lymphoma/i],
    matchWithCancerWord: [],
    textRule: 'lymphoma',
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
    mesh: [{ id: 'D001943', term: 'Breast Neoplasms' }],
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
    mesh: [{ id: 'D004067', term: 'Digestive System Neoplasms' }],
    matchAlone: [/\bHCC\b/],
    matchWithCancerWord: [
      /\b(?:colorectal|colon|rectal|anal|liver|hepatocellular|gastric|stomach|gastrointestinal|biliary)\b/i,
      /\b(?:pancrea|esophag|cholangio)/i,
      /\bGI\b/,
    ],
    textRule:
      'colorectal, colon, rectal, anal, pancreas or pancreatic, liver, hepatocellular, gastric, stomach, ' +
      'esophagus or esophageal, gastrointestinal, GI, biliary or cholangiocarcinoma together with a cancer word, ' +
      'or the abbreviation HCC',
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
    mesh: [{ id: 'D014571', term: 'Urologic Neoplasms' }],
    matchAlone: [],
    matchWithCancerWord: [/\b(?:bladder|urothelial|renal|kidney)\b/i, /\bureter/i],
    textRule: 'bladder, urothelial, renal, kidney, ureter or ureteral together with a cancer word',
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
    id: 'head-neck',
    label: 'Head and neck cancers',
    short: 'Cancers of the mouth, throat, voice box, nose, salivary glands or thyroid.',
    mesh: [{ id: 'D006258', term: 'Head and Neck Neoplasms' }],
    matchAlone: [],
    matchWithCancerWord: [
      /\b(?:head and neck|oral cavity|thyroid|salivary)\b/i,
      /\b(?:oropharyn|laryn|nasopharyn)/i,
    ],
    textRule:
      'head and neck, oral cavity, oropharynx, larynx, nasopharynx, thyroid or salivary together with a cancer word',
  },
  {
    id: 'brain-spine',
    label: 'Brain and spinal cord tumors',
    short: 'Tumors that start in the brain or spinal cord, such as glioma and glioblastoma.',
    mesh: [{ id: 'D016543', term: 'Central Nervous System Neoplasms' }],
    matchAlone: [/glioma|glioblastoma|astrocytoma|medulloblastoma|ependymoma/i],
    matchWithCancerWord: [/\b(?:brain|spinal cord)\b/i, /\bCNS\b/],
    textRule:
      'glioma, glioblastoma, astrocytoma, medulloblastoma or ependymoma, or brain, spinal cord or CNS ' +
      'together with a cancer word',
  },
  {
    id: 'sarcoma',
    label: 'Sarcoma',
    short: 'Cancers that start in bone or in soft tissues such as muscle, fat and blood vessels.',
    mesh: [{ id: 'D012509', term: 'Sarcoma' }],
    matchAlone: [/sarcoma/i],
    matchWithCancerWord: [],
    textRule: 'sarcoma',
  },
];

/** The groups used when no specific group matched. Their definitions state when each applies. */
export const FALLBACK_GROUPS: readonly { id: FallbackGroupId; label: string; short: string; definition: string }[] = [
  {
    id: 'several-or-unspecified-cancers',
    label: 'Several or unspecified cancers',
    short: 'Studies open to people with many kinds of cancer, or that do not name one type of cancer.',
    definition:
      'Grouped by MeSH: the registry mapped a condition to "Neoplasms" (D009369) or a narrower heading, but to ' +
      'none of the groups above. Grouped from the condition text, only when the registry assigned no MeSH terms: ' +
      `a condition contains a cancer word, and no group above matched. ${CANCER_WORDS_DESCRIPTION}`,
  },
  {
    id: 'other-condition',
    label: 'Conditions other than cancer',
    short: 'Studies of conditions that are not cancer, such as infections or memory loss.',
    definition:
      'The registry assigned MeSH terms to the conditions, but none of them is "Neoplasms" (D009369), a heading ' +
      'below it, or a heading of the groups above.',
  },
  {
    id: 'unclassified',
    label: 'Not grouped',
    short: 'No group could be assigned from the conditions listed. These studies are counted here, never hidden.',
    definition:
      'The registry assigned no MeSH terms, and no condition matched the text rule of any group. The conditions ' +
      'are shown as the sponsor entered them.',
  },
];

export interface ConditionGrouping {
  groups: ConditionGroupId[];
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
  if (assignedMesh.length === 0) return { groups: groupsFromText(conditions), source: 'text' };
  const headingIds = new Set([...assignedMesh, ...meshAncestors].map((heading) => heading.id));
  return { groups: groupsFromMesh(headingIds), source: 'mesh' };
}

function groupsFromMesh(headingIds: ReadonlySet<string>): ConditionGroupId[] {
  const matched = SPECIFIC_GROUPS.filter((group) => group.mesh.some((heading) => headingIds.has(heading.id)));
  if (matched.length > 0) return matched.map((group) => group.id);
  return headingIds.has(NEOPLASMS.id) ? ['several-or-unspecified-cancers'] : ['other-condition'];
}

function groupsFromText(conditions: readonly string[]): ConditionGroupId[] {
  const matched = SPECIFIC_GROUPS.filter((group) => conditions.some((condition) => textMatches(group, condition)));
  if (matched.length > 0) return matched.map((group) => group.id);
  return conditions.some((condition) => CANCER_WORD.test(condition))
    ? ['several-or-unspecified-cancers']
    : ['unclassified'];
}

function textMatches(group: SpecificGroup, condition: string): boolean {
  if (group.matchAlone.some((pattern) => pattern.test(condition))) return true;
  return CANCER_WORD.test(condition) && group.matchWithCancerWord.some((pattern) => pattern.test(condition));
}
