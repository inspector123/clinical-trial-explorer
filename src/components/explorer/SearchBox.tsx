'use client';

import { Icon } from '@/components/ui/Icon';
import styles from './Explorer.module.css';

export function SearchBox({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (text: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className={styles.search}>
      <label htmlFor="trial-search" className={styles.searchLabel}>
        Search trials
      </label>
      <p id="trial-search-hint" className={styles.hint}>
        Searches titles, conditions, treatments, sponsors and NCT numbers.
      </p>
      <div className={styles.searchField}>
        <Icon name="search" className={styles.searchIcon} />
        <input
          id="trial-search"
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby="trial-search-hint"
          maxLength={100}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          disabled={disabled}
        />
      </div>
    </div>
  );
}
