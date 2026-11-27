import type { Arm, Glossary, Intervention, TrialDetail } from '@shared/contract';
import { codeEntry } from '@/lib/glossary';
import { Markdown } from './Markdown';
import styles from './trial.module.css';

/** Interventions grouped by type, in the order each type first appears in the record. */
function groupByType(interventions: readonly Intervention[]): Map<Intervention['type'], Intervention[]> {
  const groups = new Map<Intervention['type'], Intervention[]>();
  for (const intervention of interventions) {
    groups.set(intervention.type, [...(groups.get(intervention.type) ?? []), intervention]);
  }
  return groups;
}

function ArmType({ glossary, type }: { glossary: Glossary; type: NonNullable<Arm['type']> }) {
  const entry = codeEntry(glossary, 'arms.type', type);
  return (
    <p className={styles.meta}>
      <strong>{entry.label}.</strong> {entry.short}
    </p>
  );
}

/**
 * What participants receive, grouped by kind of intervention, and how they
 * are split into groups (arms). Each intervention names the arms that get it.
 */
export function Interventions({ trial, glossary }: { trial: TrialDetail; glossary: Glossary }) {
  if (trial.interventions.length === 0) {
    return <p>The record lists no interventions. Observational studies often list none, because they assign no treatment.</p>;
  }

  return (
    <>
      {[...groupByType(trial.interventions)].map(([type, interventions]) => {
        const kind = codeEntry(glossary, 'interventions.type', type);
        return (
          <div key={type} className={styles.group}>
            <h3>{kind.label}</h3>
            {kind.short && <p className={styles.explanation}>{kind.short}</p>}
            <ul role="list" className={styles.items}>
              {interventions.map((intervention, index) => (
                <li key={`${index}-${intervention.name}`} className={styles.item}>
                  <p className={styles.itemName}>{intervention.name}</p>
                  {intervention.otherNames.length > 0 && (
                    <p className={styles.meta}>Also called {intervention.otherNames.join(', ')}</p>
                  )}
                  {intervention.description && <Markdown text={intervention.description} />}
                  {intervention.armLabels.length > 0 && (
                    <p className={styles.meta}>Given in: {intervention.armLabels.join('; ')}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}

      {trial.arms.length > 0 && (
        <details className={styles.disclosure}>
          <summary>How participants are grouped ({trial.arms.length === 1 ? '1 group' : `${trial.arms.length} groups`})</summary>
          <ul role="list" className={styles.items}>
            {trial.arms.map((arm) => (
              <li key={arm.label} className={styles.item}>
                <p className={styles.itemName}>{arm.label}</p>
                {arm.type && <ArmType glossary={glossary} type={arm.type} />}
                {arm.description && <Markdown text={arm.description} />}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
