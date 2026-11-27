'use client';

import type { FacetId, Facets } from '@/lib/facets';
import { FacetChart, type ChartRow } from './FacetChart';
import { FilterPanel } from './FilterPanel';
import { PhaseChart } from './PhaseChart';
import { SearchBox } from './SearchBox';
import styles from './Explorer.module.css';

/**
 * Search, the phase chart and the condition and age filters. The loading
 * skeleton renders this same form, disabled and without counts, so nothing
 * moves when the data arrives.
 */
export function SearchForm({
  facets,
  rows,
  query,
  onQueryChange,
  onToggle,
  loading,
  otherFiltersActive,
  absentPhases,
  disabled = false,
}: {
  facets: Facets;
  rows: Record<FacetId, readonly ChartRow[]>;
  query: string;
  onQueryChange: (text: string) => void;
  onToggle: (facet: FacetId, id: string) => void;
  loading: boolean;
  otherFiltersActive: boolean;
  absentPhases: string | null;
  disabled?: boolean;
}) {
  const selectedMore = [...rows.area, ...rows.age].filter((row) => row.checked).length;

  return (
    <form
      role="search"
      aria-label="Search and filter trials"
      className={styles.filters}
      onSubmit={(event) => event.preventDefault()}
    >
      <SearchBox value={query} onChange={onQueryChange} disabled={disabled} />
      <PhaseChart
        facet={facets.phase}
        rows={rows.phase}
        loading={loading}
        otherFiltersActive={otherFiltersActive}
        absentPhases={absentPhases}
        disabled={disabled}
        onToggle={(id) => onToggle('phase', id)}
      />
      <FilterPanel selectedCount={selectedMore}>
        <FacetChart
          name="area"
          legend={facets.area.legend}
          note="A trial can be in more than one group."
          rows={rows.area}
          compact
          disabled={disabled}
          onToggle={(id) => onToggle('area', id)}
        />
        <FacetChart
          name="age"
          legend={facets.age.legend}
          note="A trial can be in more than one age group."
          rows={rows.age}
          compact
          disabled={disabled}
          onToggle={(id) => onToggle('age', id)}
        />
      </FilterPanel>
    </form>
  );
}
