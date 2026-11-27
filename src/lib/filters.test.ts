import { describe, expect, it } from 'vitest';
import { EDGE_SUMMARIES } from './__fixtures__/edge-trials';
import {
  activeFilters,
  defaultOrder,
  facetCounts,
  filterTrials,
  indexTrials,
  NO_FILTERS,
  normalizeQuery,
  parseFilters,
  removalSuggestions,
  serializeFilters,
  toggleOption,
  withoutFilter,
  type FacetOptionIds,
} from './filters';

const OPTION_IDS: FacetOptionIds = {
  phase: ['early-1', '1', '1-2', '2', '2-3', '3', '4', 'no-phase', 'observational', 'not-reported', 'other'],
  area: ['leukemia', 'lymphoma', 'breast', 'lung', 'prostate', 'unclassified'],
  age: ['child', 'adult', 'older-adult', 'not-reported'],
};

const rows = indexTrials(EDGE_SUMMARIES);
const ids = (state: typeof NO_FILTERS) => filterTrials(rows, state).map((trial) => trial.id);

describe('URL state', () => {
  it('serializes no filters as an empty string', () => {
    expect(serializeFilters(NO_FILTERS)).toBe('');
    expect(parseFilters('', OPTION_IDS)).toEqual(NO_FILTERS);
  });

  it('writes keys in a fixed order and values in display order', () => {
    const state = parseFilters('?age=child&phase=3&q=lung&phase=1&area=lung', OPTION_IDS);
    expect(serializeFilters(state)).toBe('?q=lung&phase=1&phase=3&area=lung&age=child');
  });

  it('drops unknown keys, unknown values and repeats', () => {
    const state = parseFilters('?phase=3&phase=3&phase=9&area=nowhere&sort=new&age=adult', OPTION_IDS);
    expect(state).toEqual({ q: '', phase: ['3'], area: [], age: ['adult'] });
  });

  it('is idempotent: parsing a serialized state gives the same string again', () => {
    const inputs = ['?q=+lung++cancer+&phase=2-3&phase=1', '?area=unclassified&age=not-reported', '?q=Sj%C3%B6gren'];
    for (const input of inputs) {
      const once = serializeFilters(parseFilters(input, OPTION_IDS));
      expect(serializeFilters(parseFilters(once, OPTION_IDS))).toBe(once);
    }
  });

  it('trims the search text, collapses spaces and keeps at most 100 characters', () => {
    expect(normalizeQuery('  lung   cancer ')).toBe('lung cancer');
    expect(normalizeQuery('a'.repeat(150))).toHaveLength(100);
  });

  it('keeps a toggled selection in display order', () => {
    const first = toggleOption(NO_FILTERS, 'phase', '3', OPTION_IDS);
    const second = toggleOption(first, 'phase', '1', OPTION_IDS);
    expect(second.phase).toEqual(['1', '3']);
    expect(toggleOption(second, 'phase', '3', OPTION_IDS).phase).toEqual(['1']);
  });

  it('lists active filters with the search first, and removes one at a time', () => {
    const state = { q: 'lung', phase: ['3'], area: ['lung'], age: [] };
    const filters = activeFilters(state);
    expect(filters).toEqual([
      { facet: 'q', id: 'lung' },
      { facet: 'phase', id: '3' },
      { facet: 'area', id: 'lung' },
    ]);
    expect(withoutFilter(state, { facet: 'q', id: 'lung' }).q).toBe('');
    expect(withoutFilter(state, { facet: 'phase', id: '3' }).phase).toEqual([]);
  });
});

describe('filtering', () => {
  it('combines options of one facet with OR', () => {
    expect(ids({ ...NO_FILTERS, phase: ['3', '4'] })).toEqual(expect.arrayContaining(['NCT90000005', 'NCT90000007']));
    expect(ids({ ...NO_FILTERS, phase: ['3', '4'] })).toHaveLength(2);
  });

  it('combines different facets with AND', () => {
    expect(ids({ ...NO_FILTERS, area: ['lung'], age: ['child'] })).toEqual(['NCT90000002']);
  });

  it('matches search words regardless of case and accents', () => {
    expect(ids({ ...NO_FILTERS, q: 'sjogren' })).toEqual(['NCT90000003']);
    expect(ids({ ...NO_FILTERS, q: 'SJÖGREN' })).toEqual(['NCT90000003']);
  });

  it('requires every search word to match', () => {
    expect(ids({ ...NO_FILTERS, q: 'lung breast' })).toEqual(['NCT90000002']);
    expect(ids({ ...NO_FILTERS, q: 'lung zzzz' })).toEqual([]);
  });

  it('searches MeSH terms, keywords, sponsors and trial numbers', () => {
    expect(ids({ ...NO_FILTERS, q: 'non-small-cell' })).toEqual(['NCT90000002']);
    expect(ids({ ...NO_FILTERS, q: 'immunotherapy' })).toEqual(['NCT90000005']);
    expect(ids({ ...NO_FILTERS, q: 'nct90000011' })).toEqual(['NCT90000011']);
    expect(filterTrials(rows, { ...NO_FILTERS, q: 'hutchinson' })).toHaveLength(EDGE_SUMMARIES.length);
  });

  it('counts a trial without age groups under "not reported", so no filter hides it', () => {
    expect(ids({ ...NO_FILTERS, age: ['not-reported'] })).toEqual(['NCT90000009', 'NCT90000010']);
  });
});

describe('facet counts', () => {
  const options = OPTION_IDS.phase.map((id) => ({ id, label: id, definition: null }));

  it('ignores the facet being counted, so checked bars keep the other counts', () => {
    const counts = facetCounts(rows, { ...NO_FILTERS, phase: ['3'] }, 'phase', options);
    expect(counts.find((count) => count.id === '1')).toMatchObject({ count: 1, checked: false, disabled: false });
    expect(counts.find((count) => count.id === '3')).toMatchObject({ count: 1, checked: true, disabled: false });
  });

  it('disables an empty option unless it is checked', () => {
    const state = { ...NO_FILTERS, q: 'prostate', phase: ['3'] };
    const counts = facetCounts(rows, state, 'phase', options);
    expect(counts.find((count) => count.id === '1')).toMatchObject({ count: 0, disabled: true });
    expect(counts.find((count) => count.id === '3')).toMatchObject({ count: 0, checked: true, disabled: false });
  });

  it('says how many trials removing each filter would show', () => {
    const suggestions = removalSuggestions(rows, { ...NO_FILTERS, q: 'prostate', phase: ['3'] });
    expect(suggestions).toEqual([
      { filter: { facet: 'q', id: 'prostate' }, count: 1 },
      { filter: { facet: 'phase', id: '3' }, count: 1 },
    ]);
  });
});

describe('default order', () => {
  it('lists trials recruiting at Fred Hutch first, then the most recently updated, then by NCT id', () => {
    const order = [...EDGE_SUMMARIES].sort(defaultOrder).map((trial) => trial.id);
    expect(order[0]).toBe('NCT90000002');
    expect(order.slice(-3)).toEqual(['NCT90000004', 'NCT90000010', 'NCT90000011']);
    expect(order.indexOf('NCT90000001')).toBeLessThan(order.indexOf('NCT90000003'));
  });
});
