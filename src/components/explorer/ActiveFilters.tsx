'use client';

import { Icon } from '@/components/ui/Icon';
import { optionLabel, type Facets } from '@/lib/facets';
import type { ActiveFilter } from '@/lib/filters';
import styles from './Explorer.module.css';

/** The element id of a chip, so focus can move to a neighbor after a removal. */
export function chipId(filter: ActiveFilter): string {
  return filter.facet === 'q' ? 'chip-q' : `chip-${filter.facet}-${filter.id}`;
}

export function filterLabel(facets: Facets, filter: ActiveFilter): string {
  return filter.facet === 'q' ? `“${filter.id}”` : optionLabel(facets, filter.facet, filter.id);
}

/** One button per active filter, plus Clear all. Each chip is one way out of an empty result. */
export function ActiveFilters({
  filters,
  facets,
  onRemove,
  onClearAll,
}: {
  filters: readonly ActiveFilter[];
  facets: Facets;
  onRemove: (filter: ActiveFilter) => void;
  onClearAll: () => void;
}) {
  if (filters.length === 0) return null;

  return (
    <div className={styles.active}>
      <ul role="list" className={styles.chips} aria-label="Active filters">
        {filters.map((filter) => (
          <li key={chipId(filter)}>
            <button type="button" id={chipId(filter)} className={styles.chip} onClick={() => onRemove(filter)}>
              <span className="visually-hidden">Remove filter: </span>
              {filter.facet === 'q' && <span className="visually-hidden">search </span>}
              {filterLabel(facets, filter)}
              <Icon name="close" className={styles.chipIcon} />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className={styles.clearAll} onClick={onClearAll}>
        Clear all filters
      </button>
    </div>
  );
}
