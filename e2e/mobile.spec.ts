import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expectNoAxeViolations } from './axe';

/** Runs at 360 x 740 and 320 x 640 (see playwright.config.ts). */

async function expectNoSideways(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
}

test('the overview fits the screen, and More filters opens the condition and age filters', async ({ page }) => {
  await page.goto('');
  await expect(page.locator('#results-heading')).not.toHaveText('Loading trials');
  await expectNoSideways(page);

  const toggle = page.getByRole('button', { name: /^More filters/ });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('group', { name: 'Condition group' })).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('group', { name: 'Condition group' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Age groups' })).toBeVisible();
  await expectNoSideways(page);
  await expectNoAxeViolations(page);
});

test('the longest trial page fits the screen', async ({ page }) => {
  const trials = JSON.parse(readFileSync('public/data/trials.json', 'utf8')) as { id: string }[];
  const longest = trials
    .map((trial) => ({ id: trial.id, bytes: readFileSync(`public/data/trials/${trial.id}.json`).length }))
    .reduce((largest, trial) => (trial.bytes > largest.bytes ? trial : largest));
  await page.goto(`trials/${longest.id}/`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('details').forEach((details) => (details.open = true)));
  await expectNoSideways(page);
});
