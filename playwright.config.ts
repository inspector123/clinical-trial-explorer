import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against the static export built with the GitHub Pages
 * base path and served by scripts/serve-static.ts, so a base-path mistake
 * fails here. Build first: pnpm build:subpath, then pnpm e2e.
 *
 * SCREENSHOTS=1 adds a project that saves every page at three widths in both
 * color themes to test-results/screenshots, for reviewing the layout by eye.
 */
const BASE_PATH = '/clinical-trial-explorer';
const PORT = 4173;
const chrome = devices['Desktop Chrome'];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}${BASE_PATH}/`,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm preview',
    url: `http://localhost:${PORT}${BASE_PATH}/`,
    reuseExistingServer: !process.env.CI,
    env: { BASE_PATH, PORT: String(PORT) },
  },
  projects: [
    { name: 'desktop', testMatch: 'explorer.spec.ts', use: { ...chrome, viewport: { width: 1280, height: 800 } } },
    { name: 'phone-360', testMatch: 'mobile.spec.ts', use: { ...chrome, viewport: { width: 360, height: 740 } } },
    { name: 'phone-320', testMatch: 'mobile.spec.ts', use: { ...chrome, viewport: { width: 320, height: 640 } } },
    ...(process.env.SCREENSHOTS ? [{ name: 'screenshots', testMatch: 'screenshots.spec.ts', use: chrome }] : []),
  ],
});
