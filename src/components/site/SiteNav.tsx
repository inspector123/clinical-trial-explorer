'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './site.module.css';

const LINKS = [
  { href: '/', label: 'Explore' },
  { href: '/glossary/', label: 'Glossary' },
  { href: '/about/', label: 'About the data' },
];

/** The same three links in the same place on every page; the current page is marked in words and with an underline. */
export function SiteNav() {
  // usePathname gives the path without the base path, with or without the trailing slash.
  const current = usePathname().replace(/\/?$/, '/');

  return (
    <nav aria-label="Site">
      <ul role="list" className={styles.navList}>
        {LINKS.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className={styles.navLink} aria-current={current === link.href ? 'page' : undefined}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
