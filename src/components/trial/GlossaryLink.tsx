'use client';

import Link from 'next/link';
import { useEffect, type ReactNode } from 'react';
import { readSession, writeSession } from '@/lib/place';

/** The glossary link a reader followed from a trial page, so focus can return to it. */
const GLOSSARY_RETURN_KEY = 'cte:glossary-return';

/** A "More about" link that remembers itself, so Back from the glossary returns keyboard focus to it. */
export function GlossaryLink({ id, href, children }: { id: string; href: string; children: ReactNode }) {
  return (
    <Link
      id={id}
      href={href}
      onClick={() => writeSession(GLOSSARY_RETURN_KEY, JSON.stringify({ path: window.location.pathname, id }))}
    >
      {children}
    </Link>
  );
}

/** On return from the glossary, focuses the link the reader followed, so the next Tab continues from there. */
export function ReturnFocusFromGlossary() {
  useEffect(() => {
    const stored = readSession(GLOSSARY_RETURN_KEY);
    if (stored === null) return;
    writeSession(GLOSSARY_RETURN_KEY, null);
    const { path, id } = JSON.parse(stored) as { path: string; id: string };
    // The browser has already restored the scroll position, so focusing must not move it.
    if (path === window.location.pathname) document.getElementById(id)?.focus({ preventScroll: true });
  }, []);
  return null;
}
