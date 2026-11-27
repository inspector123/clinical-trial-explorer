import type { Metadata } from 'next';
import Link from 'next/link';
import type { GlossarySource, TermKey, VocabularyKey } from '@shared/contract';
import { FIELDS } from '@shared/fields';
import { termAnchor, valueAnchor } from '@/lib/glossary';
import { getGlossary } from '@/lib/server/data';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'Glossary',
  description: 'Plain explanations of the terms in clinical trial records: phases, recruitment status, masking, allocation and more.',
  alternates: { canonical: '/glossary/' },
};

const FIELD_ENTRIES: { term: TermKey; vocabulary?: VocabularyKey }[] = Object.values(FIELDS);

/**
 * Each code list is shown under the first term that uses it in shared/fields.ts,
 * so the values of "Phase" sit right below the explanation of phase.
 */
function vocabularyOwners(): Map<VocabularyKey, TermKey> {
  const owners = new Map<VocabularyKey, TermKey>();
  for (const entry of FIELD_ENTRIES) {
    if (entry.vocabulary && !owners.has(entry.vocabulary)) owners.set(entry.vocabulary, entry.term);
  }
  return owners;
}

/** Terms whose fields use a code list that another term owns, such as Fred Hutch site status. */
function sharedVocabularies(owners: Map<VocabularyKey, TermKey>): Map<TermKey, VocabularyKey> {
  const shared = new Map<TermKey, VocabularyKey>();
  for (const entry of FIELD_ENTRIES) {
    if (entry.vocabulary && owners.get(entry.vocabulary) !== entry.term) shared.set(entry.term, entry.vocabulary);
  }
  return shared;
}

/** Headings for the two terms that have a second code list. */
const SECOND_LIST_TITLES: Partial<Record<VocabularyKey, string>> = {
  conditionGroupSource: 'Where a trial’s groups come from',
  maskedParty: 'Who can be masked',
};

function Source({ source }: { source: GlossarySource | null }) {
  if (source === null) return null;
  const words = {
    ctgov: 'From the ClinicalTrials.gov glossary',
    'ctgov-adapted': 'Adapted from ClinicalTrials.gov',
    project: 'Written for this site',
  }[source.kind];
  return <p className={styles.source}>{source.url ? <a href={source.url}>{words}</a> : words}</p>;
}

export default function GlossaryPage() {
  const glossary = getGlossary();
  const owners = vocabularyOwners();
  const shared = sharedVocabularies(owners);
  const terms = Object.entries(glossary.terms) as [TermKey, (typeof glossary.terms)[TermKey]][];

  return (
    <div className={`container ${styles.page}`}>
      <h1>Glossary</h1>
      <p className={styles.intro}>
        Plain explanations of the words in trial records and on this site. Each entry starts with a one-line summary.
        Most of the fuller definitions come from ClinicalTrials.gov, word for word or shortened; the rest were written for
        this site. Each entry says which.
      </p>

      <nav aria-label="Terms on this page" className={styles.index}>
        <p className={styles.indexTitle}>Terms on this page</p>
        <ul role="list">
          {terms.map(([key, term]) => (
            <li key={key}>
              <a href={`#${termAnchor(key)}`}>{term.label}</a>
            </li>
          ))}
        </ul>
      </nav>

      {terms.map(([key, term]) => {
        const lists = [...owners].filter(([, owner]) => owner === key).map(([vocabulary]) => vocabulary);
        const sharedList = shared.get(key);
        const sharedOwner = sharedList ? owners.get(sharedList) : undefined;
        return (
          <section key={key} className={styles.term} aria-labelledby={termAnchor(key)}>
            <h2 id={termAnchor(key)}>{term.label}</h2>
            <p className={styles.short}>{term.short}</p>
            {term.definition !== term.short && <p className={styles.definition}>{term.definition}</p>}
            <Source source={term.source} />
            {sharedOwner && (
              <p className={styles.definition}>
                Its values are the same as those of{' '}
                <Link href={`#${termAnchor(sharedOwner)}`}>{glossary.terms[sharedOwner].label}</Link>.
              </p>
            )}
            {lists.map((vocabulary, index) => (
              <div key={vocabulary} className={styles.values}>
                <h3>{index === 0 ? 'Values' : (SECOND_LIST_TITLES[vocabulary] ?? 'More values')}</h3>
                <dl>
                  {glossary.vocabularies[vocabulary].map((value) => (
                    <div key={value.code} id={valueAnchor(vocabulary, value.code)} className={styles.value}>
                      <dt>{value.label}</dt>
                      <dd>
                        {value.short && <p>{value.short}</p>}
                        {value.definition && value.definition !== value.short && (
                          <p className={styles.definition}>{value.definition}</p>
                        )}
                        <Source source={value.source} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
