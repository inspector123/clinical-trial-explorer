import type { FredHutchSite, SiteStatus } from '@shared/contract';
import { describe, expect, it } from 'vitest';
import { FIXTURES, normalizeFixture } from '../test-fixtures/index';
import { countSitesByCountry, isFredHutchFacility, mostOpenStatus, type Location } from './sites';

function site(status: SiteStatus | null): FredHutchSite {
  return { facility: 'Fred Hutch/University of Washington Cancer Consortium', city: 'Seattle', state: 'Washington', status };
}

function location(country: string): Location {
  return { facility: 'A hospital', city: 'A city', state: null, country, status: 'RECRUITING' };
}

describe('isFredHutchFacility', () => {
  it('matches the spellings found in the registry', () => {
    expect(isFredHutchFacility('Fred Hutch/University of Washington Cancer Consortium')).toBe(true);
    expect(isFredHutchFacility("Fred Hutch/University of Washington/Seattle Children's Cancer Consortium")).toBe(true);
    expect(isFredHutchFacility('Fred Hutchinson Cancer Centre')).toBe(true);
    expect(isFredHutchFacility('Fred Hutchinson Cancer Center ( Site 0013)')).toBe(true);
    expect(isFredHutchFacility('Univesity of Washington (UW) / Fred Hutchinson Cancer Center (FHCC)')).toBe(true);
    expect(isFredHutchFacility('FredHutch')).toBe(true);
  });

  it('does not match other institutions named Hutchinson', () => {
    expect(isFredHutchFacility('Montefiore Medical Center (Hutchinson Campus Tower 1)')).toBe(false);
    expect(isFredHutchFacility('Seattle Cancer Care Alliance')).toBe(false);
  });
});

describe('mostOpenStatus', () => {
  it('takes the most open status among several Fred Hutch sites', () => {
    expect(mostOpenStatus([site('COMPLETED'), site('RECRUITING')])).toBe('RECRUITING');
    expect(mostOpenStatus([site('ACTIVE_NOT_RECRUITING'), site('NOT_YET_RECRUITING')])).toBe('NOT_YET_RECRUITING');
    expect(mostOpenStatus([site('WITHDRAWN'), site('TERMINATED'), site('SUSPENDED')])).toBe('SUSPENDED');
  });

  it('gives null when no Fred Hutch site reports a status', () => {
    expect(mostOpenStatus([site(null)])).toBeNull();
    expect(mostOpenStatus([])).toBeNull();
  });
});

describe('countSitesByCountry', () => {
  it('orders by count, largest first, then by country name', () => {
    const locations = ['United States', 'Canada', 'United States', 'Australia', 'United States'].map(location);
    expect(countSitesByCountry(locations)).toEqual([
      { country: 'United States', siteCount: 3 },
      { country: 'Australia', siteCount: 1 },
      { country: 'Canada', siteCount: 1 },
    ]);
  });

  it('adds up to the number of sites of a real trial with sites in many countries', () => {
    const trial = normalizeFixture(FIXTURES.phase2And3ManySites);
    const total = trial.sitesByCountry.reduce((sum, entry) => sum + entry.siteCount, 0);
    expect(trial.siteCount).toBe(117);
    expect(total).toBe(trial.siteCount);
    expect(trial.countryCount).toBe(trial.sitesByCountry.length);
  });
});

describe('Fred Hutch sites of real trials', () => {
  it('keeps every Fred Hutch site of a trial that lists four', () => {
    const trial = normalizeFixture(FIXTURES.fourFredHutchSites);
    expect(trial.fredHutchSites).toHaveLength(4);
    expect(trial.fredHutchSites.every((fredHutchSite) => isFredHutchFacility(fredHutchSite.facility))).toBe(true);
  });

  it('reports a Fred Hutch site that has closed while the trial recruits elsewhere', () => {
    const trial = normalizeFixture(FIXTURES.fredHutchSiteCompleted);
    expect(trial.overallStatus).toBe('RECRUITING');
    expect(trial.fredHutchSiteStatus).toBe('COMPLETED');
  });
});
