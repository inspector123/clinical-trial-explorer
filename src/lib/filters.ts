import type { TrialSummary } from '@shared/contract';
import { FACET_IDS, facetValues, type FacetId, type FacetOption } from './facets';
import { queryWords, searchText } from './search';

/**
 * What the reader asked the list to show. It lives in the URL, so Back and a
 * shared link reproduce the same view.
 */
export interface FilterState extends Record<FacetId, string[]> {
  /** Search text: trimmed, inner spaces collapsed, at most 100 characters. */
  q: string;
}

export const NO_FILTERS: FilterState = { q: '', phase: [], area: [], age: [] };

/** The option ids of each facet in display order: the values a URL may hold. */
export type FacetOptionIds = Record<FacetId, readonly string[]>;

const MAX_QUERY_LENGTH = 100;

export function normalizeQuery(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY_LENGTH).trim();
}

/**
 * Reads filters from a query string. Unknown keys, unknown values and repeats
 * are dropped, and values come back in display order, so each view has one URL.
 */
export function parseFilters(search: string, optionIds: FacetOptionIds): FilterState {
  const params = new URLSearchParams(search);
  const known = (facet: FacetId) => optionIds[facet].filter((id) => params.getAll(facet).includes(id));
  return { q: normalizeQuery(params.get('q') ?? ''), phase: known('phase'), area: known('area'), age: known('age') };
}

/** "?q=lung&phase=2&phase=3", or "" when nothing is filtered. */
export function serializeFilters(state: FilterState): string {
  const params = new URLSearchParams();
  if (state.q) params.append('q', state.q);
  for (const facet of FACET_IDS) {
    for (const id of state[facet]) params.append(facet, id);
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

/** Checks or unchecks one option and keeps the selection in display order. */
export function toggleOption(state: FilterState, facet: FacetId, id: string, optionIds: FacetOptionIds): FilterState {
  const selected = state[facet].includes(id) ? state[facet].filter((value) => value !== id) : [...state[facet], id];
  return { ...state, [facet]: optionIds[facet].filter((value) => selected.includes(value)) };
}

/** One removable filter: the search text (facet 'q') or one checked option. */
export interface ActiveFilter {
  facet: FacetId | 'q';
  id: string;
}

/** Every active filter in URL order: the search first, then each checked option. */
export function activeFilters(state: FilterState): ActiveFilter[] {
  const checked = FACET_IDS.flatMap((facet) => state[facet].map((id) => ({ facet, id })));
  return state.q ? [{ facet: 'q', id: state.q }, ...checked] : checked;
}

export function withoutFilter(state: FilterState, filter: ActiveFilter): FilterState {
  if (filter.facet === 'q') return { ...state, q: '' };
  return { ...state, [filter.facet]: state[filter.facet].filter((id) => id !== filter.id) };
}

/** A trial with what filtering needs, computed once after loading. */
export interface IndexedTrial {
  trial: TrialSummary;
  /** Folded text that search words are matched against. */
  text: string;
  /** The option ids the trial counts under, per facet. Never empty. */
  values: Record<FacetId, readonly string[]>;
}

/** Indexes the trials in list order. Filtering keeps that order. */
export function indexTrials(trials: readonly TrialSummary[]): IndexedTrial[] {
  return [...trials].sort(defaultOrder).map((trial) => ({
    trial,
    text: searchText(trial),
    values: { phase: facetValues('phase', trial), area: facetValues('area', trial), age: facetValues('age', trial) },
  }));
}

/**
 * Whether a trial contains every search word and matches every facet except
 * `ignored`. Options combine with OR inside a facet; facets combine with AND.
 */
function matches(row: IndexedTrial, words: string[], state: FilterState, ignored: FacetId | null): boolean {
  if (!words.every((word) => row.text.includes(word))) return false;
  return FACET_IDS.every(
    (facet) => facet === ignored || state[facet].length === 0 || row.values[facet].some((id) => state[facet].includes(id)),
  );
}

export function filterTrials(rows: readonly IndexedTrial[], state: FilterState): TrialSummary[] {
  const words = queryWords(state.q);
  return rows.filter((row) => matches(row, words, state, null)).map((row) => row.trial);
}

export interface FacetCount extends FacetOption {
  count: number;
  checked: boolean;
  /** An empty row cannot be checked, but a checked row can always be cleared. */
  disabled: boolean;
}

/**
 * Counts for each option of one facet. A count covers the trials that match
 * the search and every other facet, so checking an option leaves the other
 * options' counts in place and the reader can add more of them.
 */
export function facetCounts(
  rows: readonly IndexedTrial[],
  state: FilterState,
  facet: FacetId,
  options: readonly FacetOption[],
): FacetCount[] {
  const words = queryWords(state.q);
  const pool = rows.filter((row) => matches(row, words, state, facet));
  return options.map((option) => {
    const count = pool.filter((row) => row.values[facet].includes(option.id)).length;
    const checked = state[facet].includes(option.id);
    return { ...option, count, checked, disabled: count === 0 && !checked };
  });
}

export interface RemovalSuggestion {
  filter: ActiveFilter;
  /** How many trials the list shows without this filter. */
  count: number;
}

/** For each active filter, how many trials removing it would show. The empty state offers these. */
export function removalSuggestions(rows: readonly IndexedTrial[], state: FilterState): RemovalSuggestion[] {
  return activeFilters(state).map((filter) => ({
    filter,
    count: filterTrials(rows, withoutFilter(state, filter)).length,
  }));
}

/**
 * List order: trials recruiting at the Fred Hutch site first, because a
 * reader near Seattle can act on those now; then the most recently updated;
 * then the NCT id, so the order never depends on the order of the file.
 */
export function defaultOrder(a: TrialSummary, b: TrialSummary): number {
  const recruitingFirst = Number(b.fredHutchSiteStatus === 'RECRUITING') - Number(a.fredHutchSiteStatus === 'RECRUITING');
  if (recruitingFirst !== 0) return recruitingFirst;
  if (a.lastUpdatePosted !== b.lastUpdatePosted) return a.lastUpdatePosted < b.lastUpdatePosted ? 1 : -1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}
