/**
 * The reader's place between the trial list and a trial page, kept in
 * sessionStorage, which lasts as long as the browser tab. Paths are stored
 * without the base path, because next/link adds it.
 */

/** The list's query string, for the trial page's "Back to the trial list" link. */
export const RESULTS_KEY = 'cte:results';

/** The query string, scroll position and trial of the card the reader opened. */
export const PLACE_KEY = 'cte:place';

export interface Place {
  search: string;
  nctId: string;
  scrollY: number;
}

// Storage access throws when the browser blocks it. The site then works
// without restoring the place, which is the best it can do.
export function readSession(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeSession(key: string, value: string | null): void {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
  } catch {
    // Storage is blocked; see above.
  }
}

/** The id of a card's title link, which the list focuses when the reader returns. */
export function cardLinkId(nctId: string): string {
  return `trial-link-${nctId}`;
}
