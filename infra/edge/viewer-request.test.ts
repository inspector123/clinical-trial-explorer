import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

// A CloudFront Function is a script, not a module: it imports the runtime's
// 'cloudfront' module and declares handler() without exporting it. The tests
// therefore read the source, drop the import line and evaluate the rest with a
// stand-in for cf whose key value store returns whatever each test needs.

const IMPORT_LINE = "import cf from 'cloudfront';";
const source = readFileSync(new URL('./viewer-request.js', import.meta.url), 'utf8');

const RELEASE_ID = '20261127T160412Z-1a2b3c4';

type QueryEntry = { value: string; multiValue?: { value: string }[] };
type Querystring = Record<string, QueryEntry>;

interface ViewerRequest {
  method: string;
  uri: string;
  querystring: Querystring;
  headers: Record<string, { value: string }>;
  cookies: Record<string, { value: string }>;
}

interface GeneratedResponse {
  statusCode: number;
  statusDescription: string;
  headers?: Record<string, { value: string }>;
}

type Handler = (event: { request: ViewerRequest }) => Promise<ViewerRequest | GeneratedResponse>;

function loadHandler(get: (key: string) => Promise<string>): Handler {
  const body = source.replace(IMPORT_LINE, '');
  const factory = new Function('cf', `${body}\nreturn handler;`) as (cf: unknown) => Handler;
  return factory({ kvs: () => ({ get }) });
}

function viewerRequest(uri: string, querystring: Querystring = {}): { request: ViewerRequest } {
  return { request: { method: 'GET', uri, querystring, headers: {}, cookies: {} } };
}

function liveRelease() {
  return vi.fn(async (key: string) => {
    if (key !== 'release') throw new Error(`unexpected key ${key}`);
    return RELEASE_ID;
  });
}

describe('viewer-request function', () => {
  it('starts with the import that the CloudFront runtime expects', () => {
    expect(source.split('\n')).toContain(IMPORT_LINE);
  });

  it('maps the home page to index.html inside the live release', async () => {
    const handler = loadHandler(liveRelease());
    const result = await handler(viewerRequest('/'));
    expect(result).toMatchObject({ uri: `/releases/${RELEASE_ID}/index.html` });
  });

  it('maps a trial page with a trailing slash to its index.html', async () => {
    const handler = loadHandler(liveRelease());
    const result = await handler(viewerRequest('/trials/NCT01234567/'));
    expect(result).toMatchObject({
      uri: `/releases/${RELEASE_ID}/trials/NCT01234567/index.html`,
    });
  });

  it('redirects a page path without a trailing slash and keeps a repeated query parameter', async () => {
    const get = liveRelease();
    const handler = loadHandler(get);
    const result = await handler(
      viewerRequest('/trials/NCT01234567', {
        q: { value: 'lung' },
        phase: { value: '2', multiValue: [{ value: '2' }, { value: '3' }] },
      }),
    );
    expect(result).toEqual({
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: { location: { value: '/trials/NCT01234567/?q=lung&phase=2&phase=3' } },
    });
    // A redirect needs no release, so it costs no key value store read.
    expect(get).not.toHaveBeenCalled();
  });

  it('redirects without a query string when the request has none', async () => {
    const handler = loadHandler(liveRelease());
    const result = await handler(viewerRequest('/glossary'));
    expect(result).toMatchObject({
      statusCode: 301,
      headers: { location: { value: '/glossary/' } },
    });
  });

  it('copies percent-encoded values and parameters without a value unchanged', async () => {
    const handler = loadHandler(liveRelease());
    const result = await handler(
      viewerRequest('/about', { q: { value: 'non-small%20cell' }, print: { value: '' } }),
    );
    expect(result).toMatchObject({
      headers: { location: { value: '/about/?q=non-small%20cell&print' } },
    });
  });

  it('only prefixes the data file and leaves its query string alone', async () => {
    const handler = loadHandler(liveRelease());
    const querystring = { v: { value: '3f9a1c0d2b7e' } };
    const result = await handler(viewerRequest('/data/trials.json', querystring));
    expect(result).toMatchObject({
      uri: `/releases/${RELEASE_ID}/data/trials.json`,
      querystring,
    });
  });

  it('only prefixes the payload that client-side navigation fetches', async () => {
    const handler = loadHandler(liveRelease());
    const result = await handler(viewerRequest('/trials/NCT01234567/index.txt'));
    expect(result).toMatchObject({
      uri: `/releases/${RELEASE_ID}/trials/NCT01234567/index.txt`,
    });
  });

  it('only prefixes /release.json, which the health check requests', async () => {
    const handler = loadHandler(liveRelease());
    const result = await handler(viewerRequest('/release.json'));
    expect(result).toMatchObject({ uri: `/releases/${RELEASE_ID}/release.json` });
  });

  it('answers 404 instead of redirecting a path that starts with //', async () => {
    const get = liveRelease();
    const handler = loadHandler(get);
    const result = await handler(viewerRequest('//evil.example/x'));
    // A 301 to //evil.example/x/ would send the browser to another site.
    expect(result).toEqual({ statusCode: 404, statusDescription: 'Not Found' });
    expect(get).not.toHaveBeenCalled();
  });

  it('answers 404 for a path that contains a backslash', async () => {
    const handler = loadHandler(liveRelease());
    const result = await handler(viewerRequest('/\\evil.example/x'));
    expect(result).toEqual({ statusCode: 404, statusDescription: 'Not Found' });
  });

  it('returns 503 when the pointer key is missing', async () => {
    const handler = loadHandler(async () => {
      throw new Error('Key not found');
    });
    const result = await handler(viewerRequest('/'));
    expect(result).toEqual({ statusCode: 503, statusDescription: 'Service Unavailable' });
  });

  it('returns 503 before the first release is published', async () => {
    const handler = loadHandler(async () => 'none');
    const result = await handler(viewerRequest('/trials/NCT01234567/'));
    expect(result).toMatchObject({ statusCode: 503 });
  });

  // Node runs this file in the tests and `node --check` checks its syntax, but
  // both accept syntax that the CloudFront 2.0 runtime rejects. for...of is the
  // one its statement list leaves out that a loop over arrays tends to gain.
  it('uses no for...of loop, which the CloudFront 2.0 runtime does not support', () => {
    expect(source).not.toMatch(/\bfor\s*\(\s*(?:const|let|var)?\s*[\w$]+\s+of\b/);
  });
});
