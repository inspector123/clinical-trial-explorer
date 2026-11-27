import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/paths';

export const dynamic = 'force-static';

// Crawlers read robots.txt only at a domain root, so under the GitHub Pages
// sub-path this file has no effect; behind CloudFront it does.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
