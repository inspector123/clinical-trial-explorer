'use client';

import { useCallback, useEffect, useState } from 'react';
import type { TrialSummary } from '@shared/contract';

export type LoadFailure = 'offline' | 'network' | 'http' | 'timeout' | 'format';

/** Data that loaded but may not match the pages around it. */
export type DataWarning = { kind: 'count'; expected: number; received: number } | { kind: 'checksum' };

export type TrialData =
  | { status: 'loading' }
  | { status: 'error'; cause: LoadFailure; httpStatus: number | null }
  | { status: 'ready'; trials: TrialSummary[]; warning: DataWarning | null };

type Ready = Extract<TrialData, { status: 'ready' }>;

const TIMEOUT_MS = 15_000;

/**
 * Loads kept for the life of the page, so the list renders in its first
 * frame when the reader comes back from a trial page.
 */
const loaded = new Map<string, Ready>();

/** Lowercase hex SHA-256, or null where the browser offers no hashing (pages not served over HTTPS). */
async function sha256Hex(bytes: ArrayBuffer): Promise<string | null> {
  if (!globalThis.crypto?.subtle) return null;
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Says why a request that got no usable answer failed. */
function failure(error: unknown): TrialData {
  if (error instanceof DOMException && error.name === 'TimeoutError') return { status: 'error', cause: 'timeout', httpStatus: null };
  return { status: 'error', cause: navigator.onLine ? 'network' : 'offline', httpStatus: null };
}

/**
 * Fetches trials.json, checks that it is an array, and compares it with the
 * manifest the page was built with. A different count or checksum means the
 * site was updated while the reader had this page open.
 */
async function fetchTrials(url: string, expectedCount: number, expectedSha256: string, signal: AbortSignal, reload: boolean): Promise<TrialData> {
  let bytes: ArrayBuffer;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
      cache: reload ? 'reload' : 'default',
    });
    if (!response.ok) return { status: 'error', cause: 'http', httpStatus: response.status };
    bytes = await response.arrayBuffer();
  } catch (error) {
    if (signal.aborted) throw error;
    return failure(error);
  }

  let trials: unknown;
  try {
    trials = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return { status: 'error', cause: 'format', httpStatus: null };
  }
  if (!Array.isArray(trials)) return { status: 'error', cause: 'format', httpStatus: null };

  const checksum = await sha256Hex(bytes);
  let warning: DataWarning | null = null;
  if (trials.length !== expectedCount) warning = { kind: 'count', expected: expectedCount, received: trials.length };
  else if (checksum !== null && checksum !== expectedSha256) warning = { kind: 'checksum' };
  // The pipeline validated every record against the contract before publishing.
  return { status: 'ready', trials: trials as TrialSummary[], warning };
}

/**
 * The overview's data. `retry` fetches again past the browser cache; while it
 * runs, `retrying` is true and the last result stays on screen.
 */
export function useTrialData(url: string, expectedCount: number, expectedSha256: string) {
  const [data, setData] = useState<TrialData>(() => loaded.get(url) ?? { status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (attempt === 0 && loaded.has(url)) return;
    const controller = new AbortController();
    fetchTrials(url, expectedCount, expectedSha256, controller.signal, attempt > 0).then(
      (result) => {
        if (result.status === 'ready') loaded.set(url, result);
        setData(result);
        setRetrying(false);
      },
      // Rejected only when this effect was cleaned up, so nobody needs the result.
      () => {},
    );
    return () => controller.abort();
  }, [url, expectedCount, expectedSha256, attempt]);

  const retry = useCallback(() => {
    setRetrying(true);
    setAttempt((count) => count + 1);
  }, []);

  return { data, attempt, retrying, retry };
}
