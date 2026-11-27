'use client';

import uiStyles from '@/components/ui/ui.module.css';
import styles from './status-page.module.css';

/**
 * Catches a rendering bug in a page, so the reader sees a way forward
 * instead of a blank screen. retry() renders the page again.
 */
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className={`container ${styles.page}`} role="alert">
      <h1>Something went wrong while showing the trials.</h1>
      <p>Try again. If the problem stays, reload the page.</p>
      <p>
        <button type="button" className={uiStyles.button} onClick={() => retry()}>
          Try again
        </button>
      </p>
    </div>
  );
}
