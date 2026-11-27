'use client';

import type { ExplorerConfig } from '@/lib/explorer-config';
import type { FacetDefinition } from '@/lib/facets';
import type { ChartRow } from './FacetChart';
import { LoadingCards, ResultsHeading } from './Results';
import { SearchForm } from './SearchForm';
import styles from './Explorer.module.css';

/** Chart rows with their real labels and no counts yet, for the loading state. */
export function loadingRows(facet: FacetDefinition, selected: readonly string[]): ChartRow[] {
  return facet.options.map((option) => ({ ...option, count: null, checked: selected.includes(option.id), disabled: false }));
}

function ignore() {}

/**
 * What the static HTML shows before the script runs and reads the URL: the
 * real phase labels and definitions with empty bars, so the page has its
 * final layout and nothing shifts when the counts arrive.
 */
export function ExplorerSkeleton({ config }: { config: ExplorerConfig }) {
  const { facets } = config;
  const rows = { phase: loadingRows(facets.phase, []), area: loadingRows(facets.area, []), age: loadingRows(facets.age, []) };

  return (
    <div className={styles.explorer}>
      <SearchForm
        facets={facets}
        rows={rows}
        query=""
        onQueryChange={ignore}
        onToggle={ignore}
        loading
        otherFiltersActive={false}
        absentPhases={config.absentPhases}
        disabled
      />
      <section className={styles.results} aria-labelledby="results-heading">
        <ResultsHeading loading shown={0} total={config.total} filtered={false} announcement="" />
        <LoadingCards />
      </section>
    </div>
  );
}
