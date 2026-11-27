'use client';

import { useCallback, useEffect } from 'react';
import { cardLinkId, PLACE_KEY, readSession, RESULTS_KEY, writeSession, type Place } from '@/lib/place';

/**
 * Keeps the reader's place in the list. Browser scroll restoration runs
 * before the list has loaded and never restores focus, so the list does it
 * itself: when the reader comes back to the same view, it scrolls to where
 * they were and focuses the trial they opened.
 *
 * Returns the function a card link calls when the reader opens it.
 */
export function usePlaceMemory(search: string, listShown: boolean): (nctId: string) => void {
  // The trial page's back link returns to this view.
  useEffect(() => {
    writeSession(RESULTS_KEY, search);
  }, [search]);

  useEffect(() => {
    if (!listShown) return;
    const stored = readSession(PLACE_KEY);
    if (stored === null) return;
    writeSession(PLACE_KEY, null);
    const place = JSON.parse(stored) as Place;
    if (place.search !== window.location.search) return;
    window.scrollTo({ top: place.scrollY, behavior: 'instant' });
    // The page above the list can be shorter than before (More filters remounts
    // closed on phones), so focus may scroll the link into view; it scrolls only if needed.
    document.getElementById(cardLinkId(place.nctId))?.focus();
  }, [listShown]);

  return useCallback((nctId: string) => {
    const place: Place = { search: window.location.search, nctId, scrollY: window.scrollY };
    writeSession(PLACE_KEY, JSON.stringify(place));
  }, []);
}
