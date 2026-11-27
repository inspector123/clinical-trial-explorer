'use client';

import { useId } from 'react';
import type { FacetCount } from '@/lib/filters';
import styles from './FacetChart.module.css';

/** One bar: an option with its count, or a null count while the data loads. */
export type ChartRow = Omit<FacetCount, 'count'> & { count: number | null };

interface FacetChartProps {
  /** The checkbox name, which is also the URL key. */
  name: string;
  legend: string;
  /** Hide the legend when a visible heading above already names the chart. */
  legendHidden?: boolean;
  /** A visible line under the legend. */
  note?: string;
  rows: readonly ChartRow[];
  /** Compact rows leave out the definition line. */
  compact?: boolean;
  /** True in the static page before the script runs. */
  disabled?: boolean;
  onToggle: (id: string) => void;
}

/**
 * A bar chart whose bars are checkboxes. Each row is a native checkbox with
 * an accessible name such as "Phase 2 46 trials" and its definition as the
 * description, so the chart is also the filter, for every kind of input.
 * Bar length is the count divided by the largest count shown.
 */
export function FacetChart({
  name,
  legend,
  legendHidden = false,
  note,
  rows,
  compact = false,
  disabled = false,
  onToggle,
}: FacetChartProps) {
  const baseId = useId();
  const largest = Math.max(1, ...rows.map((row) => row.count ?? 0));
  const someChecked = rows.some((row) => row.checked);

  return (
    <fieldset className={compact ? `${styles.chart} ${styles.compact}` : styles.chart} disabled={disabled}>
      <legend className={legendHidden ? 'visually-hidden' : styles.legend}>{legend}</legend>
      {note && <p className={styles.note}>{note}</p>}
      <div className={styles.rows}>
        {rows.map((row) => {
          const id = `${baseId}${name}-${row.id}`;
          const showDefinition = !compact && row.definition !== null;
          const share = (row.count ?? 0) / largest;
          // With some rows checked, the unchecked bars turn into outlines, so the selection shows without color.
          const fillClass = someChecked && !row.checked ? `${styles.fill} ${styles.outlined}` : styles.fill;
          return (
            <label key={row.id} className={row.disabled ? `${styles.row} ${styles.empty}` : styles.row}>
              <input
                type="checkbox"
                name={name}
                value={row.id}
                checked={row.checked}
                disabled={row.disabled}
                aria-labelledby={`${id}-name ${id}-count`}
                aria-describedby={showDefinition ? `${id}-definition` : undefined}
                onChange={() => onToggle(row.id)}
              />
              <span id={`${id}-name`} className={styles.name}>
                {row.label}
              </span>
              <span id={`${id}-count`} className={styles.count}>
                {row.count === null ? '–' : row.count}
                {row.count !== null && (
                  <>
                    {' '}
                    <span className="visually-hidden">{row.count === 1 ? 'trial' : 'trials'}</span>
                  </>
                )}
              </span>
              {showDefinition && (
                <span id={`${id}-definition`} className={styles.definition}>
                  {row.definition}
                </span>
              )}
              <span className={styles.bar} aria-hidden="true">
                <span className={fillClass} style={{ width: `${(share * 100).toFixed(2)}%` }} />
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
