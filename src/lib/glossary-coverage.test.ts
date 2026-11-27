import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Glossary, TermKey, TrialDetail, VocabularyKey } from '@shared/contract';
import { FIELDS, type FieldPath } from '@shared/fields';
import { vocabularyOf } from './glossary';
import { PHASE_CATEGORY_WORDING } from './phase';
import { dateFacts, designFacts, keyFacts } from './trial-facts';

/** The interface takes its labels from the glossary, so every entry it looks up must exist. */

const GLOSSARY = JSON.parse(readFileSync('public/data/glossary.json', 'utf8')) as Glossary;
const DETAILS = readdirSync('public/data/trials').map(
  (file) => JSON.parse(readFileSync(`public/data/trials/${file}`, 'utf8')) as TrialDetail,
);

describe('glossary coverage', () => {
  it('has the term and the vocabulary of every field in shared/fields.ts', () => {
    for (const field of Object.keys(FIELDS) as FieldPath[]) {
      const entry: { term: TermKey; vocabulary?: VocabularyKey } = FIELDS[field];
      expect(GLOSSARY.terms[entry.term], field).toBeDefined();
      if (entry.vocabulary) expect(GLOSSARY.vocabularies[entry.vocabulary], field).toBeDefined();
    }
  });

  it('has a label and a one-line explanation for every value the phase chart takes from it', () => {
    for (const [category, wording] of Object.entries(PHASE_CATEGORY_WORDING)) {
      if (wording.from !== 'glossary') continue;
      const value = GLOSSARY.vocabularies[vocabularyOf('phase')].find((entry) => entry.code === wording.code);
      expect(value?.label, category).toBeTruthy();
      expect(value?.short, category).toBeTruthy();
    }
  });

  it('explains every coded value on every published trial page', () => {
    expect(DETAILS.length).toBeGreaterThan(0);
    for (const trial of DETAILS) {
      expect(() => [keyFacts(trial, GLOSSARY), designFacts(trial, GLOSSARY), dateFacts(trial, GLOSSARY)], trial.id).not.toThrow();
    }
  });
});
