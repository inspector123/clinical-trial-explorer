import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { DataFreshness } from '@/components/site/DataFreshness';
import { SiteFooter } from '@/components/site/SiteFooter';
import { SiteHeader } from '@/components/site/SiteHeader';
import { formatDate } from '@/lib/format';
import { dataDate } from '@/lib/freshness';
import { absoluteUrl } from '@/lib/paths';
import { getManifest } from '@/lib/server/data';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(absoluteUrl('/')),
  title: { default: 'Clinical Trial Explorer', template: '%s | Clinical Trial Explorer' },
  description:
    'Explore the clinical trials recruiting at Fred Hutch: how far along in testing they are, who can join, and what each record leaves out.',
  openGraph: { siteName: 'Clinical Trial Explorer', type: 'website', locale: 'en_US' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#111418' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const date = dataDate(getManifest().source.dataTimestamp);

  return (
    // Next.js turns smooth scrolling off during route changes when this attribute is set.
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <SiteHeader />
        <main id="main" tabIndex={-1}>
          <DataFreshness dataDate={date} dataDateText={formatDate(date)} />
          {children}
        </main>
        <SiteFooter dataDate={formatDate(date)} />
      </body>
    </html>
  );
}
