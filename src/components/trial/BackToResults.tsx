'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { Icon } from '@/components/ui/Icon';
import { PLACE_KEY, readSession, RESULTS_KEY } from '@/lib/place';
import styles from './trial.module.css';

// The stored values do not change while this page is open.
const subscribe = () => () => {};

/**
 * Returns to the list the reader came from, with its filters. The static
 * HTML links to the unfiltered list; after hydration the link takes the
 * stored query string. When the reader opened this page from a card, the
 * list restores its own scroll position, so this link does not scroll.
 */
export function BackToResults() {
  const search = useSyncExternalStore(
    subscribe,
    () => readSession(RESULTS_KEY) ?? '',
    () => '',
  );
  const returning = useSyncExternalStore(
    subscribe,
    () => readSession(PLACE_KEY) !== null,
    () => false,
  );

  return (
    <Link href={`/${search}`} scroll={!returning} className={styles.back}>
      <Icon name="back" />
      Back to the trial list
    </Link>
  );
}
