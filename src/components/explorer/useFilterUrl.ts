'use client';

/*
 * The filters live in the URL, and this hook keeps four pieces of state next to it:
 *
 * - selection: the checked phases, condition groups and age groups. A click
 *   changes it at once, so the checkbox never flickers; the URL follows.
 * - typed: the search box text exactly as typed, trailing space included.
 * - written: the search text this hook last wrote to the URL. When the URL's
 *   search text differs from it, the reader went Back or Forward, so the
 *   box takes the URL's text.
 * - seenSearch: the URL query string at the last render. When it changes
 *   without a click from this page (Back, Forward), selection is reset from it.
 *
 * The last two are set during render, which is React's documented way to
 * adjust state when an input changes, and avoids a second render with stale state.
 */

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FacetId } from '@/lib/facets';
import {
  normalizeQuery,
  parseFilters,
  serializeFilters,
  type FacetOptionIds,
  type FilterState,
} from '@/lib/filters';

const TYPING_DELAY_MS = 300;

type Selection = Record<FacetId, string[]>;

function writeUrl(state: FilterState, mode: 'push' | 'replace'): void {
  const url = `${window.location.pathname}${serializeFilters(state)}`;
  if (mode === 'push') window.history.pushState(null, '', url);
  else window.history.replaceState(null, '', url);
}

/**
 * Keeps the filters in the URL, so Back and a copied link reproduce the view.
 *
 * Checking a box or removing a filter adds a history entry. Typing updates
 * the results at once, and the URL follows 300 ms after the last keystroke
 * without a new entry, so Back undoes the last deliberate change rather than
 * one letter. Next.js documents that the native history methods update
 * useSearchParams; router.push would treat each change as a navigation.
 */
export function useFilterUrl(optionIds: FacetOptionIds) {
  const fromUrl = parseFilters(useSearchParams().toString(), optionIds);
  const search = serializeFilters(fromUrl);

  const [selection, setSelection] = useState<Selection>({ phase: fromUrl.phase, area: fromUrl.area, age: fromUrl.age });
  const [typed, setTyped] = useState(fromUrl.q);
  const [written, setWritten] = useState(fromUrl.q);
  const [seenSearch, setSeenSearch] = useState(search);
  if (search !== seenSearch) {
    setSeenSearch(search);
    setSelection({ phase: fromUrl.phase, area: fromUrl.area, age: fromUrl.age });
    if (fromUrl.q !== written) {
      setWritten(fromUrl.q);
      setTyped(fromUrl.q);
    }
  }

  // A pasted or hand-edited URL is rewritten once in its normal form, so each view has one URL.
  useEffect(() => {
    const normal = parseFilters(window.location.search, optionIds);
    if (serializeFilters(normal) !== window.location.search) writeUrl(normal, 'replace');
  }, [optionIds]);

  // Write the typed query to the URL once the reader pauses.
  const urlQuery = fromUrl.q;
  useEffect(() => {
    const query = normalizeQuery(typed);
    if (query === urlQuery) return;
    const timer = window.setTimeout(() => {
      setWritten(query);
      writeUrl({ ...parseFilters(window.location.search, optionIds), q: query }, 'replace');
    }, TYPING_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [typed, urlQuery, optionIds]);

  const filters = useMemo<FilterState>(() => ({ ...selection, q: normalizeQuery(typed) }), [selection, typed]);

  /** Applies a change the reader made on purpose, as a new history entry. */
  const commit = useCallback((next: FilterState) => {
    setSelection({ phase: next.phase, area: next.area, age: next.age });
    // Keep the box as typed (with a trailing space, say) unless the change removed or replaced the query.
    setTyped((current) => (normalizeQuery(current) === next.q ? current : next.q));
    setWritten(next.q);
    writeUrl(next, 'push');
  }, []);

  return { filters, typed, setTyped, search, commit };
}
