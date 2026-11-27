import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Glossary, TrialSummary } from '@shared/contract';
import { EDGE_SUMMARIES } from './__fixtures__/edge-trials';
import { buildFacets, FACET_IDS, facetValues, type FacetId, type FacetOption } from './facets';
import { facetCounts, filterTrials, indexTrials, NO_FILTERS, type FilterState } from './filters';

/**
 * The chart must agree with the list: the checked bars, or all bars when
 * none is checked, add up to the number of trials listed. These tests check
 * that for every combination of phases, against the published data and
 * against hand-written edge cases.
 */

const PUBLISHED = JSON.parse(readFileSync('public/data/trials.json', 'utf8')) as TrialSummary[];
const GLOSSARY = JSON.parse(readFileSync('public/data/glossary.json', 'utf8')) as Glossary;

const AGE_SELECTIONS = [[], ['child'], ['older-adult'], ['child', 'adult']];
const QUERIES = ['', 'lung', 'leukemia', 'zzzz'];

/** One option per id that the trials count under. Labels play no part in counting. */
function optionsFrom(trials: readonly TrialSummary[], facet: FacetId): FacetOption[] {
  const ids = [...new Set(trials.flatMap((trial) => facetValues(facet, trial)))];
  return ids.map((id) => ({ id, label: id, definition: null }));
}

function allSubsets<T>(items: readonly T[]): T[][] {
  return items.reduce<T[][]>((subsets, item) => [...subsets, ...subsets.map((subset) => [...subset, item])], [[]]);
}

describe.each([
  ['public/data/trials.json', PUBLISHED],
  ['the edge fixture', EDGE_SUMMARIES],
])('chart and list agree for %s', (_, trials) => {
  const rows = indexTrials(trials);
  const phaseOptions = optionsFrom(trials, 'phase');

  it('puts each trial in exactly one phase bar, so the bars add up to every trial', () => {
    for (const trial of trials) expect(facetValues('phase', trial)).toHaveLength(1);
    const counts = facetCounts(rows, NO_FILTERS, 'phase', phaseOptions);
    expect(counts.reduce((total, option) => total + option.count, 0)).toBe(trials.length);
  });

  it('gives checked bars, or all bars when none is checked, that add up to the trials listed', () => {
    for (const phase of allSubsets(phaseOptions.map((option) => option.id))) {
      for (const age of AGE_SELECTIONS) {
        for (const q of QUERIES) {
          const state: FilterState = { q, phase, area: [], age };
          const counts = facetCounts(rows, state, 'phase', phaseOptions);
          const counted = counts
            .filter((option) => phase.length === 0 || option.checked)
            .reduce((total, option) => total + option.count, 0);
          expect(counted, JSON.stringify(state)).toBe(filterTrials(rows, state).length);
        }
      }
    }
  });

  it('gives each option the count of trials listed when only that option is selected', () => {
    for (const facet of FACET_IDS) {
      const options = optionsFrom(trials, facet);
      for (const option of options) {
        const state: FilterState = { ...NO_FILTERS, [facet]: [option.id] };
        const count = facetCounts(rows, state, facet, options).find((counted) => counted.id === option.id)?.count;
        expect(count, `${facet}=${option.id}`).toBe(filterTrials(rows, state).length);
      }
    }
  });
});

describe('filters built from the glossary', () => {
  it('offer exactly the options that the published trials count under', () => {
    const facets = buildFacets(GLOSSARY, PUBLISHED);
    for (const facet of FACET_IDS) {
      const offered = facets[facet].options.map((option) => option.id);
      expect(new Set(offered), facet).toEqual(new Set(optionsFrom(PUBLISHED, facet).map((option) => option.id)));
    }
  });
});
