import type { NctId } from '@shared/contract';

/**
 * The site is served under a sub-path on GitHub Pages and at the domain root
 * behind CloudFront. Both values are inlined at build time.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
const siteOrigin = process.env.NEXT_PUBLIC_SITE_ORIGIN ?? 'http://localhost:4173';

/**
 * Adds the base path to a path that Next.js does not handle itself: fetch()
 * calls and plain <a> links to the JSON files. next/link adds it on its own.
 */
export function withBasePath(path: string): string {
  return `${basePath}${path}`;
}

/** The full URL of a page, for the sitemap, robots.txt and metadata. */
export function absoluteUrl(path: string): string {
  return `${siteOrigin}${basePath}${path}`;
}

export function trialPath(id: NctId): string {
  return `/trials/${id}/`;
}

/** The JSON file behind one trial page. */
export function trialDataPath(id: NctId): string {
  return withBasePath(`/data/trials/${id}.json`);
}
