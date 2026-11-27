import type { NextConfig } from 'next';

// The site is hosted under a sub-path on GitHub Pages and at the domain root
// behind CloudFront, so the base path comes from the environment at build time.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
if (basePath && (!basePath.startsWith('/') || basePath.endsWith('/'))) {
  throw new Error('NEXT_PUBLIC_BASE_PATH must look like /name');
}

const config: NextConfig = {
  // A fully static export: every page is an HTML file, with no server at runtime.
  output: 'export',
  basePath,
  // Export each route as <route>/index.html, which S3, CloudFront and GitHub Pages all serve.
  trailingSlash: true,
  images: { unoptimized: true },
};

export default config;
