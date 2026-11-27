'use client';

import { useEffect, useRef, useState } from 'react';

const ANNOUNCE_DELAY_MS = 500;

/**
 * The words the results status region gives screen readers: set 500 ms after
 * the reader's last change to the view, and never on first load, when the
 * heading already says how many trials there are.
 */
export function useResultAnnouncement(message: string | null, view: string): string {
  const [announcement, setAnnouncement] = useState('');
  const firstLoadSeen = useRef(false);

  useEffect(() => {
    if (message === null) return;
    if (!firstLoadSeen.current) {
      firstLoadSeen.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      // A repeated message gets a trailing no-break space, so the region changes and is announced again.
      setAnnouncement((previous) => (previous === message ? `${message}\u00a0` : message));
    }, ANNOUNCE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [message, view]);

  return announcement;
}
