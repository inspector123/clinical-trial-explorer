import type { Glossary, TrialDetail } from '@shared/contract';
import { NotReported } from '@/components/ui/NotReported';
import { formatAgeRange } from '@/lib/format';
import { codeEntry, fieldTerm } from '@/lib/glossary';
import { Markdown } from './Markdown';
import styles from './trial.module.css';

/** Criteria longer than this sit in a disclosure, so the sections after them stay in reach. */
const COLLAPSE_AFTER_CHARACTERS = 1200;

/** "about 420 words", rounded to tens, because Markdown syntax makes an exact count meaningless. */
function aboutWords(text: string): string {
  const words = text.split(/\s+/).filter(Boolean).length;
  return `about ${Math.max(10, Math.round(words / 10) * 10)} words`;
}

/** Who can join: the age, sex and healthy-volunteer limits in one line, then the full criteria. */
export function Eligibility({ trial, glossary }: { trial: TrialDetail; glossary: Glossary }) {
  const criteria = trial.eligibilityCriteria;
  const volunteers = trial.acceptsHealthyVolunteers;

  return (
    <>
      <ul role="list" className={styles.limits}>
        <li>
          <span className={styles.limitLabel}>{fieldTerm(glossary, 'minimumAge').label}:</span>{' '}
          {formatAgeRange(trial.minimumAge, trial.maximumAge)}
        </li>
        <li>
          <span className={styles.limitLabel}>{fieldTerm(glossary, 'sex').label}:</span>{' '}
          {trial.sex === null ? <NotReported /> : codeEntry(glossary, 'sex', trial.sex).short}
        </li>
        <li>
          <span className={styles.limitLabel}>{fieldTerm(glossary, 'acceptsHealthyVolunteers').label}:</span>{' '}
          {volunteers === null ? <NotReported /> : volunteers ? 'Yes' : 'No'}
        </li>
      </ul>

      {criteria === null && (
        <p>
          <NotReported />. The record does not include eligibility criteria; ask the study team who can join.
        </p>
      )}
      {criteria !== null && criteria.length <= COLLAPSE_AFTER_CHARACTERS && <Markdown text={criteria} />}
      {criteria !== null && criteria.length > COLLAPSE_AFTER_CHARACTERS && (
        <details className={styles.disclosure}>
          <summary>Read the full eligibility criteria ({aboutWords(criteria)})</summary>
          <Markdown text={criteria} />
        </details>
      )}
    </>
  );
}
