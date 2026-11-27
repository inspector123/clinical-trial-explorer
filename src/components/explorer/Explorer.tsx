'use client';

import { useMemo, type ReactNode } from 'react';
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
import { useFocusAfterChange } from './useFocusAfterChange';
import { usePlaceMemory } from './usePlaceMemory';
import { useResultAnnouncement } from './useResultAnnouncement';
import { useTrialData } from './useTrialData';
import styles from './Explorer.module.css';

/**
 * The overview's interactive part: search, the phase chart, the condition
 * and age filters, and the list. The chart and the list are both computed
 * here from the one array in trials.json and the same filter value, so a
 * count always equals the number of records behind it.
 */
export function Explorer({ config }: { config: ExplorerConfig }) {
  const { facets, labels } = config;
  const optionIds = useMemo<FacetOptionIds>(
    () => ({
      phase: facets.phase.options.map((option) => option.id),
      area: facets.area.options.map((option) => option.id),
      age: facets.age.options.map((option) => option.id),
    }),
    [facets],
  );

  const { data, attempt, retrying, retry } = useTrialData(config.dataUrl, config.total, config.expectedSha256);
  const { filters, typed, setTyped, search, commit } = useFilterUrl(optionIds);

  const rows = useMemo(() => (data.status === 'ready' ? indexTrials(data.trials) : null), [data]);
  const shown = useMemo(() => (rows ? filterTrials(rows, filters) : null), [rows, filters]);
  const chartRows = useMemo(() => {
    const rowsFor = (facet: FacetId): ChartRow[] =>
      rows ? facetCounts(rows, filters, facet, facets[facet].options) : loadingRows(facets[facet], filters[facet]);
    return { phase: rowsFor('phase'), area: rowsFor('area'), age: rowsFor('age') };
  }, [rows, filters, facets]);
  // After a partial load, every count covers only the records that arrived.
  const total = rows?.length ?? config.total;

  const rememberPlace = usePlaceMemory(search, shown !== null);
  const chips = activeFilters(filters);
  const announcement = useResultAnnouncement(
    shown === null ? null : shown.length === 0 ? 'No trials match these filters.' : `${shown.length} of ${total} trials match.`,
    serializeFilters(filters),
  );
  const { focusAfterChange, focusAfterRetry } = useFocusAfterChange(filters, data);

  function retryLoading() {
    focusAfterRetry();
    retry();
  }

  // Removing a chip moves focus to the next chip, else the previous one, else the results heading.
  function removeChip(filter: ActiveFilter) {
    const index = chips.findIndex((chip) => chip.facet === filter.facet && chip.id === filter.id);
    const neighbor = chips[index + 1] ?? chips[index - 1];
    focusAfterChange(neighbor ? chipId(neighbor) : RESULTS_HEADING_ID);
    commit(withoutFilter(filters, filter));
  }

  function removeSuggested(filter: ActiveFilter) {
    focusAfterChange(RESULTS_HEADING_ID);
    commit(withoutFilter(filters, filter));
  }

  function clearAll() {
    focusAfterChange(RESULTS_HEADING_ID);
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
        suggestions={removalSuggestions(rows, filters)}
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
          filtered={chips.length > 0}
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
