import { afterEach, describe, expect, it, vi } from 'vitest';
import { getJson, HttpError, type FetchFunction } from './http';

const VERSION_URL = 'https://clinicaltrials.gov/api/v2/version';

function response(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers });
}

/** A fake fetch that answers with the given responses in turn and counts its calls. */
function fakeFetch(...answers: (Response | Error)[]): FetchFunction & { calls: number } {
  const fake = Object.assign(
    async () => {
      fake.calls += 1;
      const answer = answers.shift();
      if (answer === undefined) throw new Error('The fake fetch ran out of answers.');
      if (answer instanceof Error) throw answer;
      return answer;
    },
    { calls: 0 },
  );
  return fake;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('getJson', () => {
  it('retries a server error and returns the next good response', async () => {
    const fetch = fakeFetch(response(503, 'Service Unavailable'), response(200, { ok: true }));
    await expect(getJson(VERSION_URL, { fetch, retryWaitsMs: [1, 1, 1, 1] })).resolves.toEqual({ ok: true });
    expect(fetch.calls).toBe(2);
  });

  it('retries a network error', async () => {
    const fetch = fakeFetch(new TypeError('fetch failed'), response(200, { ok: true }));
    await expect(getJson(VERSION_URL, { fetch, retryWaitsMs: [1, 1, 1, 1] })).resolves.toEqual({ ok: true });
    expect(fetch.calls).toBe(2);
  });

  it('waits as long as Retry-After asks when that is longer than its own wait', async () => {
    vi.useFakeTimers();
    const fetch = fakeFetch(response(429, 'Too Many Requests', { 'Retry-After': '30' }), response(200, { ok: true }));
    const result = getJson(VERSION_URL, { fetch });

    await vi.advanceTimersByTimeAsync(29_999);
    expect(fetch.calls).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch.calls).toBe(2);
    await expect(result).resolves.toEqual({ ok: true });
  });

  it('caps a Retry-After wait at 60 seconds', async () => {
    vi.useFakeTimers();
    const fetch = fakeFetch(response(429, 'Too Many Requests', { 'Retry-After': '600' }), response(200, { ok: true }));
    const result = getJson(VERSION_URL, { fetch });

    await vi.advanceTimersByTimeAsync(59_999);
    expect(fetch.calls).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toEqual({ ok: true });
  });

  it('fails at once on a client error and shows the response body', async () => {
    const fetch = fakeFetch(response(400, 'Invalid value for filter.overallStatus'));
    const error = await getJson(VERSION_URL, { fetch }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).status).toBe(400);
    expect((error as HttpError).message).toContain('Invalid value for filter.overallStatus');
    expect(fetch.calls).toBe(1);
  });

  it('gives up after the last planned retry', async () => {
    const fetch = fakeFetch(...Array.from({ length: 5 }, () => response(502, 'Bad Gateway')));
    await expect(getJson(VERSION_URL, { fetch, retryWaitsMs: [1, 1, 1, 1] })).rejects.toThrow('HTTP 502');
    expect(fetch.calls).toBe(5);
  });
});
