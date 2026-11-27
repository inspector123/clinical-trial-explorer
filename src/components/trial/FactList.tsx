import { Icon } from '@/components/ui/Icon';
import { NotReported } from '@/components/ui/NotReported';
import { glossaryHref } from '@/lib/glossary';
import type { Fact } from '@/lib/trial-facts';
import { GlossaryLink } from './GlossaryLink';
import styles from './trial.module.css';

function FactValue({ value }: { value: Fact['value'] }) {
  if (value === null) return <NotReported />;
  if (typeof value === 'string') return <span className={styles.value}>{value}</span>;
  if (value.length === 1) return <span className={styles.value}>{value[0]}</span>;
  return (
    <ul className={styles.valueList}>
      {value.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

/**
 * Facts as a description list. Each value has its plain-language explanation
 * underneath and a link to the glossary, so no term needs hover or a tap to
 * be explained. A value the record leaves out prints "Not reported".
 */
export function FactList({ facts }: { facts: readonly Fact[] }) {
  return (
    <dl className={styles.facts}>
      {facts.map((fact) => (
        <div key={fact.id} className={styles.fact}>
          <dt>{fact.label}</dt>
          <dd>
            <div>
              <FactValue value={fact.value} />
              {fact.qualifier && <span className={styles.qualifier}> {fact.qualifier}</span>}
            </div>
            {fact.notes.map((note) => (
              <p key={note.anchor} className={styles.factNote}>
                <Icon name="warning" />
                <span>
                  <strong>{note.label}.</strong> {note.short}
                </span>
              </p>
            ))}
            {fact.explanation && (
              <p className={styles.explanation}>
                {fact.explanation}{' '}
                <GlossaryLink id={`more-${fact.id}`} href={glossaryHref(fact.more.anchor)}>
                  More about {fact.more.label}
                </GlossaryLink>
              </p>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
