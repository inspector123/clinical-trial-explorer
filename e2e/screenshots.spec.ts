import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/**
 * Saves screenshots of every kind of page at three widths in both color
 * themes, for reviewing the layout by eye. Runs only with SCREENSHOTS=1 (see
 * playwright.config.ts). Output: test-results/screenshots.
 */

const LONGEST_RECORD = (() => {
  const trials = JSON.parse(readFileSync('public/data/trials.json', 'utf8')) as { id: string }[];
  // The largest detail file has the most text to lay out.
  const sizes = trials.map((trial) => ({ id: trial.id, bytes: readFileSync(`public/data/trials/${trial.id}.json`).length }));
  return sizes.reduce((largest, trial) => (trial.bytes > largest.bytes ? trial : largest)).id;
})();

const PAGES = [
  { name: 'overview', path: '' },
  { name: 'filtered', path: '?q=lung&phase=3' },
  { name: 'empty', path: '?q=zzzz&phase=3' },
  { name: 'record', path: `trials/${LONGEST_RECORD}/` },
  { name: 'glossary', path: 'glossary/' },
  { name: 'about', path: 'about/' },
  { name: 'not-found', path: 'no-such-page/' },
];
const WIDTHS = [360, 768, 1280];
const THEMES = ['light', 'dark'] as const;
/** Long pages are cut at this height; the top of each page shows its layout. */
const MAX_HEIGHT = 3000;

async function settle(page: Page) {
  const heading = page.locator('#results-heading');
  if ((await heading.count()) > 0) await expect(heading).not.toHaveText('Loading trials');
}

for (const theme of THEMES) {
  for (const width of WIDTHS) {
    for (const target of PAGES) {
      test(`${target.name} at ${width}px in ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(target.path);
        await settle(page);
        const height = Math.min(MAX_HEIGHT, await page.evaluate(() => document.documentElement.scrollHeight));
        await page.screenshot({
          path: `test-results/screenshots/${target.name}-${width}-${theme}.png`,
          fullPage: true,
          clip: { x: 0, y: 0, width, height },
        });
      });
    }
  }
}
