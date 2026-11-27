import type { Glossary, GlossaryTerm, TermKey, VocabularyKey, VocabularyValue } from '@shared/contract';
import { FIELDS, type FieldPath } from '@shared/fields';

/**
 * Lookups into public/data/glossary.json. The interface takes every field
 * label and every explanation of a coded value from the glossary, through
 * the field map in shared/fields.ts, so a label reads the same in the chart,
 * on the cards, on the trial pages and on the glossary page.
 */

/** A label with its one-line explanation and its place on the glossary page. */
export interface Explained {
  label: string;
  short: string | null;
  anchor: string;
}

export function termAnchor(key: TermKey): string {
  return `term-${key}`;
}

export function valueAnchor(vocabulary: VocabularyKey, code: string): string {
  return `${vocabulary}-${code}`;
}

export function glossaryHref(anchor: string): string {
  return `/glossary/#${anchor}`;
}

export function vocabularyOf(field: FieldPath): VocabularyKey {
  const entry: { term: TermKey; vocabulary?: VocabularyKey } = FIELDS[field];
  if (!entry.vocabulary) throw new Error(`The field ${field} has no code vocabulary in shared/fields.ts.`);
  return entry.vocabulary;
}

/** The glossary term that explains a field. */
export function fieldTerm(glossary: Glossary, field: FieldPath): GlossaryTerm {
  return glossary.terms[FIELDS[field].term];
}

/** A field's label and one-line explanation, linked to its glossary entry. */
export function explainField(glossary: Glossary, field: FieldPath): Explained {
  const key = FIELDS[field].term;
  const term = glossary.terms[key];
  return { label: term.label, short: term.short, anchor: termAnchor(key) };
}

/**
 * The glossary entry for one code of a coded field. The pipeline refuses to
 * publish a code that its vocabulary lacks, so a missing entry is a bug.
 */
export function codeEntry(glossary: Glossary, field: FieldPath, code: string): VocabularyValue {
  const vocabulary = vocabularyOf(field);
  const entry = glossary.vocabularies[vocabulary].find((value) => value.code === code);
  if (!entry) throw new Error(`The glossary vocabulary ${vocabulary} has no value ${code}.`);
  return entry;
}

/** A code's label and one-line explanation, linked to its glossary entry. */
export function explainCode(glossary: Glossary, field: FieldPath, code: string): Explained {
  const entry = codeEntry(glossary, field, code);
  return { label: entry.label, short: entry.short, anchor: valueAnchor(vocabularyOf(field), code) };
}
