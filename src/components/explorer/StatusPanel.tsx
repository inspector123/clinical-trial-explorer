'use client';

import { Notice } from '@/components/ui/Notice';
import uiStyles from '@/components/ui/ui.module.css';
import type { DataWarning, LoadFailure } from './useTrialData';

function failureMessage(cause: LoadFailure, httpStatus: number | null): string {
  switch (cause) {
    case 'offline':
      return 'You seem to be offline, so the trial list could not load. Check your connection and try again.';
    case 'network':
      return 'The trial list could not load because the server did not answer. Try again in a moment.';
    case 'http':
      return `The trial list could not load (the server answered ${httpStatus}). Try again in a moment.`;
    case 'timeout':
      return 'The trial list took too long to load. Try again.';
    case 'format':
      return 'The trial list arrived in a form this page cannot read. Reload the page to get the current version of the site.';
  }
}

/**
 * Keeps focus on the button while the request runs: aria-disabled, unlike
 * the disabled attribute, does not drop focus to the page.
 */
function RetryButton({ retrying, onRetry }: { retrying: boolean; onRetry: () => void }) {
  return (
    <button type="button" className={uiStyles.button} aria-disabled={retrying} onClick={retrying ? undefined : onRetry}>
      {retrying ? 'Trying again…' : 'Try again'}
    </button>
  );
}

function ReloadButton() {
  return (
    <button type="button" className={uiStyles.button} onClick={() => window.location.reload()}>
      Reload page
    </button>
  );
}

/** Replaces the chart and the list when the data cannot load. */
export function LoadError({
  cause,
  httpStatus,
  attempt,
  retrying,
  onRetry,
}: {
  cause: LoadFailure;
  httpStatus: number | null;
  attempt: number;
  retrying: boolean;
  onRetry: () => void;
}) {
  return (
    <Notice tone="danger" role="alert">
      <p>
        {failureMessage(cause, httpStatus)}
        {/* New words make screen readers announce a repeated failure. */}
        {attempt > 0 && ` Tried ${attempt + 1} times.`}
      </p>
      <div>{cause === 'format' ? <ReloadButton /> : <RetryButton retrying={retrying} onRetry={onRetry} />}</div>
    </Notice>
  );
}

/** Shown above the list when the data loaded but may not match the pages around it. */
export function DataWarningBanner({
  warning,
  retrying,
  onRetry,
}: {
  warning: DataWarning;
  retrying: boolean;
  onRetry: () => void;
}) {
  if (warning.kind === 'count' && warning.received < warning.expected) {
    return (
      <Notice tone="warn" role="status">
        <p>
          Only {warning.received} of the {warning.expected} trials loaded. The chart and list count only these.
        </p>
        <div>
          <RetryButton retrying={retrying} onRetry={onRetry} />
        </div>
      </Notice>
    );
  }
  return (
    <Notice tone="warn" role="status">
      <p>This list may not match the trial pages because the site changed while you were reading.</p>
      <div>
        <ReloadButton />
      </div>
    </Notice>
  );
}
