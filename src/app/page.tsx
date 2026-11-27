import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { preload } from 'react-dom';
import { Explorer } from '@/components/explorer/Explorer';
import { ExplorerSkeleton } from '@/components/explorer/ExplorerSkeleton';
import { buildExplorerConfig } from '@/lib/explorer-config';
import { formatCount, formatDate } from '@/lib/format';
import { dataDate } from '@/lib/freshness';
import { withBasePath } from '@/lib/paths';
import { getFileEntry, getGlossary, getManifest, getSummaries } from '@/lib/server/data';
import styles from './page.module.css';

export function generateMetadata(): Metadata {
  const { cohort } = getManifest();
  return {
    title: cohort.title,
    description: cohort.definition,
    // Every filter combination is the same page, so search engines index one URL.
    alternates: { canonical: '/' },
  };
}

export default function OverviewPage() {
  const manifest = getManifest();
  const config = buildExplorerConfig(manifest, getGlossary(), getSummaries(), getFileEntry('trials.json'));
  // Start downloading the trial list while the browser is still reading the page.
  preload(config.dataUrl, { as: 'fetch', crossOrigin: 'anonymous' });

  return (
    <div className={`container ${styles.page}`}>
      <div className={styles.intro}>
        <h1>{manifest.cohort.title}</h1>
        <p className={styles.lead}>
          {formatCount(config.total, 'study is', 'studies are')} looking for participants. See how far along in testing
          they are, then narrow the list to the ones worth a closer look.
        </p>
        <p className={styles.definition}>
          <strong>Included:</strong> {manifest.cohort.definition} Data from ClinicalTrials.gov as of{' '}
          {formatDate(dataDate(manifest.source.dataTimestamp))}. <Link href="/about/">About the data</Link>
        </p>
      </div>
      <noscript>
        <p className={styles.noscript}>
          The chart and the trial list need JavaScript. Every trial also has its own page that works without it; the{' '}
          <a href={withBasePath('/sitemap.xml')}>sitemap</a> lists them all.
        </p>
      </noscript>
      {/* The explorer reads the URL, which the static HTML cannot know, so the HTML holds the skeleton. */}
      <Suspense fallback={<ExplorerSkeleton config={config} />}>
        <Explorer config={config} />
      </Suspense>
    </div>
  );
}
