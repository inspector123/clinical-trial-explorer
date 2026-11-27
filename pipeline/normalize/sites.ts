import type { FredHutchSite, SiteStatus } from '@shared/contract';
import { FRED_HUTCH_FACILITY } from '../config';
import { compareCodeUnits } from '../lib/text';

/** A location row after its text has been cleaned. */
export interface Location {
  facility: string | null;
  city: string;
  state: string | null;
  country: string;
  status: SiteStatus | null;
}

/**
 * How open each status is, most open first: someone can join a recruiting
 * site today, and a withdrawn site never enrolled anyone. AVAILABLE is the
 * expanded-access counterpart of RECRUITING.
 */
const OPENNESS: Readonly<Record<SiteStatus, number>> = {
  RECRUITING: 0,
  AVAILABLE: 1,
  ENROLLING_BY_INVITATION: 2,
  NOT_YET_RECRUITING: 3,
  ACTIVE_NOT_RECRUITING: 4,
  SUSPENDED: 5,
  COMPLETED: 6,
  TERMINATED: 7,
  WITHDRAWN: 8,
};

/** Facility names are matched as entered and never rewritten. */
export function isFredHutchFacility(facility: string): boolean {
  return FRED_HUTCH_FACILITY.test(facility);
}

export function toFredHutchSites(locations: readonly Location[]): FredHutchSite[] {
  return locations.flatMap(({ facility, city, state, status }) =>
    facility !== null && isFredHutchFacility(facility) ? [{ facility, city, state, status }] : [],
  );
}

/** The most open status among the Fred Hutch sites, or null when none of them reports a status. */
export function mostOpenStatus(sites: readonly FredHutchSite[]): SiteStatus | null {
  const statuses = sites.flatMap((site) => (site.status === null ? [] : [site.status]));
  statuses.sort((a, b) => OPENNESS[a] - OPENNESS[b]);
  return statuses[0] ?? null;
}

/** Site counts per country, largest first, then by country name. The counts sum to the number of locations. */
export function countSitesByCountry(locations: readonly Location[]): { country: string; siteCount: number }[] {
  const counts = new Map<string, number>();
  for (const { country } of locations) counts.set(country, (counts.get(country) ?? 0) + 1);
  return [...counts]
    .map(([country, siteCount]) => ({ country, siteCount }))
    .sort((a, b) => b.siteCount - a.siteCount || compareCodeUnits(a.country, b.country));
}
