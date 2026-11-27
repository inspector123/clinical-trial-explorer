'use client';

import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ExplorerConfig } from '@/lib/explorer-config';
import type { FacetId } from '@/lib/facets';
import {
  activeFilters,
  facetCounts,
  filterTrials,
  indexTrials,
  NO_FILTERS,
  removalSuggestions,
  serializeFilters,
  toggleOption,
  withoutFilter,
  type ActiveFilter,
  type FacetOptionIds,
} from '@/lib/filters';
import { ActiveFilters, chipId } from './ActiveFilters';
import { loadingRows } from './ExplorerSkeleton';
import type { ChartRow } from './FacetChart';
import { EmptyState, LoadingCards, ResultsHeading, RESULTS_HEADING_ID, TrialList } from './Results';
import { SearchForm } from './SearchForm';
import { DataWarningBanner, LoadError } from './StatusPanel';
import { useFilterUrl } from './useFilterUrl';
import { usePlaceMemory } from './usePlaceMemory';
import { useTrialData } from './useTrialData';
import styles from './Explorer.module.css';

const ANNOUNCE_DELAY_MS = 500;

/**
 * The words the status region gives screen readers: set 500 ms after the
 * reader's last change, so a burst of changes is announced once, and never
 * on first load, when the heading already says how many trials there are.
 */
function useResultAnnouncement(message: string | null, view: string): string {
  const [announcement, setAnnouncement] = useState('');
  const firstLoadSeen = useRef(false);

  useEffect(() => {
    if (message === null) return;
    if (!firstLoadSeen.current) {
      firstLoadSeen.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      // A repeated message gets a trailing no-break space, so the region changes and is announced again.
      setAnnouncement((previous) => (previous === message ? `${message}\u00a0` : message));
    }, ANNOUNCE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [message, view]);

  return announcement;
}

/**
 * The overview's interactive part: search, the phase chart, the condition
 * and age filters, and the list. The chart and the list are both computed
 * here from the one array in trials.json, so a count always equals the
 * number of records behind it.
 */
export function Explorer({ config }: { config: ExplorerConfig }) {
  const { facets, labels, total } = config;
  const optionIds = useMemo<FacetOptionIds>(
    () => ({
      phase: facets.phase.options.map((option) => option.id),
      area: facets.area.options.map((option) => option.id),
      age: facets.age.options.map((option) => option.id),
    }),
    [facets],
  );

  const { data, attempt, retrying, retry } = useTrialData(config.dataUrl, total, config.expectedSha256);
  const { filters, typed, setTyped, search, commit } = useFilterUrl(optionIds);
  // The list may lag a keystroke behind on a slow device; the search box and the chart never do.
  const listFilters = useDeferredValue(filters);

  const rows = useMemo(() => (data.status === 'ready' ? indexTrials(data.trials) : null), [data]);
  const shown = useMemo(() => (rows ? filterTrials(rows, listFilters) : null), [rows, listFilters]);
  const chartRows = useMemo(() => {
    const rowsFor = (facet: FacetId): ChartRow[] =>
      rows ? facetCounts(rows, filters, facet, facets[facet].options) : loadingRows(facets[facet], filters[facet]);
    return { phase: rowsFor('phase'), area: rowsFor('area'), age: rowsFor('age') };
  }, [rows, filters, facets]);

  const rememberPlace = usePlaceMemory(search, shown !== null);
  const chips = activeFilters(filters);
  const listFiltered = activeFilters(listFilters).length > 0;
  const announcement = useResultAnnouncement(
    shown === null ? null : shown.length === 0 ? 'No trials match these filters.' : `${shown.length} of ${total} trials match.`,
    serializeFilters(listFilters),
  );

  // Focus moves once the change it follows has rendered: to the next chip after a
  // chip is removed, or to the results heading after Clear all and the empty-state buttons.
  const pendingFocus = useRef<string | null>(null);
  useEffect(() => {
    const id = pendingFocus.current;
    if (id === null) return;
    pendingFocus.current = null;
    document.getElementById(id)?.focus();
  }, [filters]);

  // After a successful retry, focus moves to the results heading.
  const focusAfterRetry = useRef(false);
  useEffect(() => {
    if (data.status !== 'ready' || !focusAfterRetry.current) return;
    focusAfterRetry.current = false;
    document.getElementById(RESULTS_HEADING_ID)?.focus();
  }, [data]);

  function retryLoading() {
    focusAfterRetry.current = true;
    retry();
  }

  function removeChip(filter: ActiveFilter) {
    const index = chips.findIndex((chip) => chip.facet === filter.facet && chip.id === filter.id);
    const neighbor = chips[index + 1] ?? chips[index - 1];
    pendingFocus.current = neighbor ? chipId(neighbor) : RESULTS_HEADING_ID;
    commit(withoutFilter(filters, filter));
  }

  function removeSuggested(filter: ActiveFilter) {
    pendingFocus.current = RESULTS_HEADING_ID;
    commit(withoutFilter(filters, filter));
  }

  function clearAll() {
    pendingFocus.current = RESULTS_HEADING_ID;
    commit(NO_FILTERS);
  }

  if (data.status === 'error') {
    return (
      <section className={styles.failed} aria-labelledby={RESULTS_HEADING_ID}>
        <h2 id={RESULTS_HEADING_ID} tabIndex={-1}>
          The trial list could not load
        </h2>
        <LoadError
          cause={data.cause}
          httpStatus={data.httpStatus}
          attempt={attempt}
          retrying={retrying}
          onRetry={retryLoading}
        />
      </section>
    );
  }

  let list: ReactNode;
  if (shown === null || rows === null) list = <LoadingCards />;
  else if (shown.length === 0)
    list = (
      <EmptyState
        suggestions={removalSuggestions(rows, listFilters)}
        facets={facets}
        total={total}
        onRemove={removeSuggested}
        onClearAll={clearAll}
      />
    );
  else list = <TrialList trials={shown} labels={labels} onOpen={rememberPlace} />;

  return (
    <div className={styles.explorer}>
      <a href={`#${RESULTS_HEADING_ID}`} className={`skip-link ${styles.skipToResults}`}>
        Skip to results
      </a>
      <SearchForm
        facets={facets}
        rows={chartRows}
        query={typed}
        onQueryChange={setTyped}
        onToggle={(facet, id) => commit(toggleOption(filters, facet, id, optionIds))}
        loading={rows === null}
        otherFiltersActive={filters.q !== '' || filters.area.length > 0 || filters.age.length > 0}
        absentPhases={config.absentPhases}
      />
      <section className={styles.results} aria-labelledby={RESULTS_HEADING_ID}>
        <ResultsHeading
          loading={shown === null}
          shown={shown?.length ?? 0}
          total={total}
          filtered={listFiltered}
          announcement={announcement}
        />
        {shown !== null && (
          <ActiveFilters filters={chips} facets={facets} onRemove={removeChip} onClearAll={clearAll} />
        )}
        {data.status === 'ready' && data.warning && (
          <DataWarningBanner warning={data.warning} retrying={retrying} onRetry={retryLoading} />
        )}
        {list}
      </section>
    </div>
  );
}
