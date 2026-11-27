'use client';

import { useSyncExternalStore } from 'react';
import { Notice } from '@/components/ui/Notice';
import { daysSince, STALE_AFTER_DAYS } from '@/lib/freshness';
import styles from './site.module.css';

// The reader's clock never changes while a page is open in a way that matters here.
const subscribe = () => () => {};

/**
 * Warns when the data is more than 30 days old by the reader's clock. The
 * server and the first client render both show nothing (the server snapshot
 * is null), so hydration never mismatches; the warning appears after that.
 */
export function DataFreshness({ dataDate, dataDateText }: { dataDate: string; dataDateText: string }) {
  const age = useSyncExternalStore(
    subscribe,
    () => daysSince(dataDate, new Date()),
    () => null,
  );
  if (age === null || age <= STALE_AFTER_DAYS) return null;

  return (
    <div className={`container ${styles.freshness}`}>
      <Notice tone="warn">
        <p>
          This data is from ClinicalTrials.gov as of {dataDateText}, {age} days ago. Recruitment may have changed, so
          check the study on ClinicalTrials.gov before contacting the team.
        </p>
      </Notice>
    </div>
  );
}
