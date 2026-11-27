import type { MetadataRoute } from 'next';
import { absoluteUrl, trialPath } from '@/lib/paths';
import { getSummaries } from '@/lib/server/data';

// A static export renders route handlers once, at build time.
export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: absoluteUrl('/') },
    { url: absoluteUrl('/glossary/') },
    { url: absoluteUrl('/about/') },
    ...getSummaries().map((trial) => ({
      url: absoluteUrl(trialPath(trial.id)),
      lastModified: trial.lastUpdatePosted,
    })),
  ];
}
