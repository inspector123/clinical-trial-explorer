import { describe, expect, it } from 'vitest';
import { GLOSSARY } from '../build-dataset';
import { FIXTURES, normalizeFixture } from '../test-fixtures/index';
import { ConditionGroupIdSchema } from '../validate/schemas';
import { assignConditionGroups } from './condition-groups';

/** The groups of a trial with these conditions and no MeSH terms. */
function groupsFromText(...conditions: string[]): string[] {
  const grouping = assignConditionGroups(conditions, [], []);
  expect(grouping.source).toBe('text');
  return grouping.groups;
}

function groupsOf(nctId: string): string[] {
  return normalizeFixture(nctId).conditionGroups;
}

describe('condition groups of real trials', () => {
  it('NCT05303519: a glioma trial is in brain-spine and keeps the lymphoma group the registry matched', () => {
    expect(groupsOf(FIXTURES.gliomaMatchedToLymphoma)).toEqual(['lymphoma', 'brain-spine']);
  });

  it('NCT06814496: a basket trial with glioblastoma and medullary thyroid cancer is in brain-spine and head-neck', () => {
    expect(groupsOf(FIXTURES.basketWithGlioblastoma)).toEqual(
      expect.arrayContaining(['brain-spine', 'head-neck', 'lung', 'urologic', 'skin']),
    );
  });

  it('NCT07936266: a B-cell ALL trial the registry matched to Burkitt lymphoma is in leukemia too', () => {
    expect(groupsOf(FIXTURES.leukemiaMatchedToLymphoma)).toEqual(['leukemia', 'lymphoma']);
  });

  it('NCT06524544: urothelial carcinoma is a urologic cancer', () => {
    expect(groupsOf(FIXTURES.urothelialCarcinoma)).toEqual(['urologic']);
  });

  it('NCT07673341: cholangiocarcinoma is a digestive cancer', () => {
    expect(groupsOf(FIXTURES.cholangiocarcinoma)).toEqual(['digestive']);
  });

  it('NCT06075953: ductal carcinoma in situ is a breast cancer', () => {
    expect(groupsOf(FIXTURES.ductalCarcinomaInSitu)).toEqual(['breast']);
  });

  it('NCT06657222: lung cancers listed only as NSCLC and SCLC are in lung', () => {
    expect(groupsOf(FIXTURES.lungCancerAbbreviations)).toEqual(['breast', 'lung', 'head-neck']);
  });

  it('NCT05107674: a basket trial is in every group its conditions name, melanoma and prostate included', () => {
    expect(groupsOf(FIXTURES.basketTrial)).toEqual([
      'lymphoma',
      'breast',
      'lung',
      'prostate',
      'digestive',
      'gynecologic',
      'urologic',
      'skin',
      'head-neck',
    ]);
  });

  it('NCT06088888: chronic myeloid leukemia is in leukemia and, as MeSH files it, myeloproliferative', () => {
    expect(groupsOf(FIXTURES.chronicMyeloidLeukemia)).toEqual(['leukemia', 'mds-mpn']);
  });

  it('NCT07304154: autoimmune nerve diseases with a paraneoplastic MeSH heading are not a cancer group', () => {
    expect(groupsOf(FIXTURES.paraneoplasticHeading)).toEqual(['other-condition']);
  });

  it('NCT04083183: a "Non-Malignant Neoplasm" is not cancer', () => {
    expect(groupsOf(FIXTURES.nonMalignantNeoplasm)).toEqual(['unclassified']);
  });

  it("NCT00288119: Barrett's esophagus and esophageal cancer are in digestive and head-neck, as MeSH files them", () => {
    expect(groupsOf(FIXTURES.barrettsEsophagus)).toEqual(['digestive', 'head-neck']);
  });

  it('NCT06253871: brain metastases put a trial in brain-spine', () => {
    expect(groupsOf(FIXTURES.doubleEncodedEntity)).toContain('brain-spine');
  });

  it('NCT04585750: gall bladder cancer is digestive, not urologic', () => {
    expect(groupsOf(FIXTURES.gallBladderCancer)).toContain('digestive');
    expect(groupsOf(FIXTURES.gallBladderCancer)).not.toContain('urologic');
  });

  it('NCT06765109: "Anaplastic Lymphoma Kinase" does not make a lung cancer trial a lymphoma trial', () => {
    expect(groupsOf(FIXTURES.anaplasticLymphomaKinase)).toEqual(['lung']);
  });

  it('NCT06580314: ovarian carcinosarcoma is gynecologic, not sarcoma', () => {
    expect(groupsOf(FIXTURES.carcinosarcoma)).toEqual(['gynecologic']);
  });

  it('NCT05874297: a trial without MeSH terms is grouped from its condition text alone', () => {
    const trial = normalizeFixture(FIXTURES.textGroupedBreast);
    expect(trial.conditionGroupSource).toBe('text');
    expect(trial.conditionGroups).toEqual(['breast']);
  });

  it('NCT07722741: a liver cancer named only "HCC" is digestive', () => {
    expect(groupsOf(FIXTURES.hccStartPassedSiteNotYetRecruiting)).toEqual(['digestive']);
  });

  it('NCT06922188: an Alzheimer disease trial is in "other condition"', () => {
    expect(groupsOf(FIXTURES.htmlEntity)).toEqual(['other-condition']);
  });

  it('NCT05416307: a trial that matches no rule stays visible as "unclassified"', () => {
    expect(groupsOf(FIXTURES.unclassified)).toEqual(['unclassified']);
  });
});

describe('the text rule', () => {
  it('counts an organ word only together with a cancer word', () => {
    expect(groupsFromText('Breast Cancer')).toEqual(['breast']);
    expect(groupsFromText('Breast Feeding')).toEqual(['unclassified']);
  });

  it('matches abbreviations case-sensitively as whole words', () => {
    expect(groupsFromText('Relapsed ALL')).toEqual(['leukemia']);
    expect(groupsFromText('All Patients Undergoing Surgery')).toEqual(['unclassified']);
  });

  it('matches organ words from the start of a word', () => {
    expect(groupsFromText('Behavioral Symptoms in Cancer Survivors')).toEqual(['several-or-unspecified-cancers']);
    expect(groupsFromText('Adrenal Cancer')).toEqual(['several-or-unspecified-cancers']);
    expect(groupsFromText('Renal Cell Carcinoma')).toEqual(['urologic']);
    expect(groupsFromText('GI Cancers')).toEqual(['digestive']);
    expect(groupsFromText('GI Bleeding')).toEqual(['unclassified']);
  });

  it('does not take gall bladder, a gene name or a mixed tumor for another group', () => {
    expect(groupsFromText('Gall Bladder Cancer')).toEqual(['digestive']);
    expect(groupsFromText('Anaplastic Lymphoma Kinase-positive')).toEqual(['unclassified']);
    expect(groupsFromText('Carcinosarcoma')).not.toContain('sarcoma');
  });

  it('does not count a condition that says it is non-malignant as cancer', () => {
    expect(groupsFromText('Non-Malignant Neoplasm')).toEqual(['unclassified']);
    expect(groupsFromText('Nonmalignant Breast Tumor')).toEqual(['unclassified']);
  });

  it('lists the groups in vocabulary order', () => {
    expect(groupsFromText('Prostate Cancer', 'Lung Cancer', 'Leukemia')).toEqual(['leukemia', 'lung', 'prostate']);
  });
});

describe('conditionGroup vocabulary', () => {
  it('lists every group of the contract once, in contract order', () => {
    expect(GLOSSARY.vocabularies.conditionGroup.map((value) => value.code)).toEqual(ConditionGroupIdSchema.options);
  });
});
