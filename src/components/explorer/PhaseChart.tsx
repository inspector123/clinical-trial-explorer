'use client';

import type { FacetDefinition } from '@/lib/facets';
import { formatCount } from '@/lib/format';
import { FacetChart, type ChartRow } from './FacetChart';
import styles from './Explorer.module.css';

/** The same counts as the chart, as a table, for readers who prefer numbers in rows. */
function PhaseTable({ rows }: { rows: readonly ChartRow[] }) {
  const someChecked = rows.some((row) => row.checked);
  const counted = someChecked ? rows.filter((row) => row.checked) : rows;
  const total = counted.reduce((sum, row) => sum + (row.count ?? 0), 0);
  const share = (count: number | null) => (count === null || total === 0 ? '–' : `${Math.round((count / total) * 100)}%`);

  return (
    <details className={styles.tableToggle}>
      <summary>Show the numbers as a table</summary>
      <table className={styles.table}>
        <caption>
          Trials by phase{someChecked ? ', for the checked phases' : ''}. Each trial is counted once.
        </caption>
        <thead>
          <tr>
            <th scope="col">Phase</th>
            <th scope="col">Trials</th>
            <th scope="col">Share of these trials</th>
          </tr>
        </thead>
        <tbody>
          {counted.map((row) => (
            <tr key={row.id}>
              <th scope="row">{row.label}</th>
              <td>{row.count ?? '–'}</td>
              <td>{share(row.count)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td>{rows.some((row) => row.count === null) ? '–' : total}</td>
            <td>{total === 0 ? '–' : '100%'}</td>
          </tr>
        </tfoot>
      </table>
    </details>
  );
}

/**
 * The visualization: how far along in testing the trials are. Its bars are
 * the phase filter, and every trial counts in exactly one bar, so the
 * checked bars always add up to the trials listed.
 */
export function PhaseChart({
  facet,
  rows,
  loading,
  otherFiltersActive,
  absentPhases,
  disabled = false,
  onToggle,
}: {
  facet: FacetDefinition;
  rows: readonly ChartRow[];
  loading: boolean;
  otherFiltersActive: boolean;
  absentPhases: string | null;
  disabled?: boolean;
  onToggle: (id: string) => void;
}) {
  // Every trial is in exactly one bar, so the bars add up to the trials that match the other filters.
  const counted = rows.reduce((sum, row) => sum + (row.count ?? 0), 0);
  const nothingToCount = !loading && counted === 0;

  return (
    <section className={styles.chartSection} aria-labelledby="phase-chart-heading" aria-busy={loading}>
      <h2 id="phase-chart-heading">How far along in testing are these trials?</h2>
      <p className={styles.caption}>
        {loading ? (
          'Each trial is counted once.'
        ) : (
          <>
            <strong className={styles.total}>{formatCount(counted, 'trial', 'trials')}</strong>, each counted once.
          </>
        )}{' '}
        Check phases to narrow the list.
        {otherFiltersActive && ' Counts include only trials that match your search and other filters.'}
      </p>
      {nothingToCount && (
        <p className={styles.caption}>No trials match your search and other filters, so there is nothing to count.</p>
      )}
      <FacetChart name="phase" legend={facet.legend} legendHidden rows={rows} disabled={disabled} onToggle={onToggle} />
      {absentPhases && <p className={styles.caption}>{absentPhases}</p>}
      <PhaseTable rows={rows} />
    </section>
  );
}
