'use client';

import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import styles from './Explorer.module.css';

/**
 * The condition and age filters. On narrow screens they sit behind a
 * disclosure, so the chart and the results stay near the top; changes apply
 * at once, so there is no Apply step. From 64em the panel is always open
 * beside the results and the toggle is hidden.
 */
export function FilterPanel({ selectedCount, children }: { selectedCount: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <section className={styles.more} aria-labelledby="more-filters-heading">
      <h2 id="more-filters-heading" className={styles.moreHeading}>
        <button
          type="button"
          className={styles.moreToggle}
          aria-expanded={open}
          aria-controls="more-filters"
          onClick={() => setOpen(!open)}
        >
          <span>
            More filters
            {selectedCount > 0 && <span className={styles.selectedCount}> ({selectedCount} selected)</span>}
          </span>
          <Icon name="chevron" className={styles.chevron} />
        </button>
        <span className={styles.moreTitle}>More filters</span>
      </h2>
      <div id="more-filters" className={styles.morePanel} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
