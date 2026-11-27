import type { Metadata } from 'next';
import Link from 'next/link';
import styles from './status-page.module.css';

export const metadata: Metadata = {
  title: 'Page not found',
};

export default function NotFound() {
  return (
    <div className={`container ${styles.page}`}>
      <h1>Page not found</h1>
      <p>
        There is no page at this address. If you followed a link to a trial, that trial may have stopped recruiting: the
        site lists only recruiting studies, so a trial’s page goes away at the next data refresh after it closes.
      </p>
      <ul className={styles.links}>
        <li>
          <Link href="/">See the trials that are recruiting now</Link>
        </li>
        <li>
          <a href="https://clinicaltrials.gov/search">Search every study on ClinicalTrials.gov</a>
        </li>
      </ul>
    </div>
  );
}
