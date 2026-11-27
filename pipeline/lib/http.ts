/**
 * GET a JSON document with a timeout, retries and backoff.
 *
 * Network errors, HTTP 429 and HTTP 5xx are retried, because they are usually
 * temporary. Any other 4xx fails at once and shows the response body, because
 * it means the request itself is wrong and repeating it cannot help.
 */
import { FETCH_LIMITS } from '../config';

export type FetchFunction = (url: string, init: { signal: AbortSignal }) => Promise<Response>;

export interface HttpOptions {
  /** Replaced by a fake in tests, so tests never touch the network. */
  fetch?: FetchFunction;
  log?: (message: string) => void;
  timeoutMs?: number;
  retryWaitsMs?: readonly number[];
  maxRetryAfterMs?: number;
}

export class HttpError extends Error {
  constructor(
    message: string,
    /** The HTTP status, or null when no response arrived. */
    readonly status: number | null,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

/** The outcome of one attempt that did not return a document. */
interface FailedAttempt {
  error: Error;
  retryable: boolean;
  /** The wait the server asked for with Retry-After, if it asked. */
  retryAfterMs: number | null;
}

export async function getJson(url: string, options: HttpOptions = {}): Promise<unknown> {
  const retryWaitsMs = options.retryWaitsMs ?? FETCH_LIMITS.retryWaitsMs;
  const maxRetryAfterMs = options.maxRetryAfterMs ?? FETCH_LIMITS.maxRetryAfterMs;
  const log = options.log ?? (() => {});

  for (let attempt = 0; ; attempt += 1) {
    const result = await attemptGet(url, options);
    if (!('error' in result)) return result.body;

    const plannedWaitMs = retryWaitsMs[attempt];
    if (!result.retryable || plannedWaitMs === undefined) throw result.error;

    const waitMs = Math.max(plannedWaitMs, Math.min(result.retryAfterMs ?? 0, maxRetryAfterMs));
    log(`${result.error.message}. Retrying in ${waitMs / 1000} s.`);
    await sleep(waitMs);
  }
}

async function attemptGet(url: string, options: HttpOptions): Promise<{ body: unknown } | FailedAttempt> {
  const fetchFunction = options.fetch ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? FETCH_LIMITS.requestTimeoutMs;

  try {
    // The timeout covers reading the body too, which is most of the time for an 8 MB page.
    const response = await fetchFunction(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (response.ok) return { body: await response.json() };

    const text = (await response.text()).slice(0, 500);
    const error = new HttpError(`GET ${url} returned HTTP ${response.status}: ${text}`, response.status);
    const retryable = response.status === 429 || response.status >= 500;
    return { error, retryable, retryAfterMs: parseRetryAfter(response.headers.get('retry-after')) };
  } catch (cause) {
    // No response arrived, or it broke off part way through: usually temporary.
    const reason = cause instanceof Error ? cause.message : String(cause);
    return { error: new HttpError(`GET ${url} failed: ${reason}`, null), retryable: true, retryAfterMs: null };
  }
}

/** Retry-After is either a number of seconds or an HTTP date. */
function parseRetryAfter(value: string | null): number | null {
  if (value === null) return null;
  if (/^\d+$/.test(value.trim())) return Number(value.trim()) * 1000;
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
