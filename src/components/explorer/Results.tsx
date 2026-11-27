'use client';

import type { Ref } from 'react';
import type { TrialSummary } from '@shared/contract';
import uiStyles from '@/components/ui/ui.module.css';
import type { CardLabels } from '@/lib/explorer-config';
import type { Facets } from '@/lib/facets';
import type { ActiveFilter, RemovalSuggestion } from '@/lib/filters';
import { formatCount } from '@/lib/format';
import { filterLabel } from './ActiveFilters';
import { TrialCard } from './TrialCard';
import styles from './Explorer.module.css';

export const RESULTS_HEADING_ID = 'results-heading';

/**
 * The results heading, which also receives focus after Clear all and after a
 * retry, and the status line that screen readers announce after changes.
 */
export function ResultsHeading({
  headingRef,
  loading,
  shown,
  total,
  filtered,
  announcement,
}: {
  headingRef?: Ref<HTMLHeadingElement>;
  loading: boolean;
  shown: number;
  total: number;
  filtered: boolean;
  announcement: string;
}) {
  let heading = `All ${total} trials`;
  if (loading) heading = 'Loading trials';
  else if (filtered) heading = `${shown} of ${total} trials`;

  return (
    <div className={styles.resultsHeader}>
      <h2 id={RESULTS_HEADING_ID} ref={headingRef} tabIndex={-1}>
        {heading}
      </h2>
      <p className="visually-hidden" role="status">
        {loading ? 'Loading trials.' : announcement}
      </p>
      <p className={styles.order}>Trials recruiting at the Fred Hutch site come first, then the most recently updated.</p>
    </div>
  );
}

/** Placeholder cards that hold the list's place while the data loads. */
export function LoadingCards() {
  return (
    <ul role="list" className={styles.list} aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <li key={index} className={styles.placeholder}>
          <span />
          <span />
          <span />
        </li>
      ))}
    </ul>
  );
}

/** No trial matches: one button per filter, each saying how many trials removing it would show. */
export function EmptyState({
  suggestions,
  facets,
  total,
  onRemove,
  onClearAll,
}: {
  suggestions: readonly RemovalSuggestion[];
  facets: Facets;
  total: number;
  onRemove: (filter: ActiveFilter) => void;
  onClearAll: () => void;
}) {
  const helpful = suggestions.filter((suggestion) => suggestion.count > 0);

  return (
    <div className={styles.empty}>
      <p className={styles.emptyTitle}>No trials match all of these filters.</p>
      <p>Remove a filter to see more trials.</p>
      <ul role="list" className={styles.suggestions}>
        {helpful.map(({ filter, count }) => (
          <li key={`${filter.facet}-${filter.id}`}>
            <button type="button" className={uiStyles.button} onClick={() => onRemove(filter)}>
              {filter.facet === 'q' ? 'Clear search' : `Remove ${filterLabel(facets, filter)}`} (shows{' '}
              {formatCount(count, 'trial', 'trials')})
            </button>
          </li>
        ))}
        {suggestions.length > 1 && (
          <li>
            <button type="button" className={uiStyles.button} onClick={onClearAll}>
              Clear all filters (shows {formatCount(total, 'trial', 'trials')})
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}

export function TrialList({
  trials,
  labels,
  onOpen,
}: {
  trials: readonly TrialSummary[];
  labels: CardLabels;
  onOpen: (nctId: string) => void;
}) {
  return (
    <ul role="list" className={styles.list}>
      {trials.map((trial) => (
        <li key={trial.id}>
          <TrialCard trial={trial} labels={labels} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  );
}
