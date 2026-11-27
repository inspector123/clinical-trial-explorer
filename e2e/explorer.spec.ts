import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe';

/**
 * The main reader flow at 1280 px. Counts are read from the page, never
 * hard-coded, so the tests keep passing when the data is refreshed.
 */

const heading = (page: Page) => page.locator('#results-heading');
const cards = (page: Page) => page.locator('section[aria-labelledby="results-heading"] article');
const phaseBox = (page: Page, label: string) =>
  page.getByRole('group', { name: 'Filter by phase' }).getByRole('checkbox', { name: new RegExp(`^${label} \\d+ trials?$`) });

async function waitForList(page: Page) {
  await expect(heading(page)).not.toHaveText('Loading trials');
}

/** The count a chart row shows, read from the element that names the checkbox. */
async function barCount(box: Locator): Promise<number> {
  const ids = (await box.getAttribute('aria-labelledby'))?.split(' ') ?? [];
  const text = await box.page().locator(`[id="${ids[1]}"]`).textContent();
  return Number.parseInt(text ?? '', 10);
}

async function totalTrials(page: Page): Promise<number> {
  return Number.parseInt((await heading(page).textContent())?.replace(/\D+/g, ' ').trim() ?? '', 10);
}

test('filter with the chart, search, remove a filter, open a trial and come back', async ({ page }) => {
  await page.goto('');
  await waitForList(page);
  await expectNoAxeViolations(page);
  const total = await totalTrials(page);
  await expect(cards(page)).toHaveCount(total);

  // Checking a bar filters the list to exactly the trials it counts.
  const phase3 = phaseBox(page, 'Phase 3');
  const inPhase3 = await barCount(phase3);
  await phase3.check();
  await expect(page).toHaveURL(/\/\?phase=3$/);
  await expect(heading(page)).toHaveText(`${inPhase3} of ${total} trials`);
  await expect(cards(page)).toHaveCount(inPhase3);

  // Searching narrows the list, and the checked bar still equals the list.
  await page.getByRole('searchbox', { name: 'Search trials' }).fill('lung');
  await expect(page).toHaveURL(/\?q=lung&phase=3$/);
  const lungInPhase3 = await barCount(phase3);
  await expect(cards(page)).toHaveCount(lungInPhase3);
  await expect(heading(page)).toHaveText(`${lungInPhase3} of ${total} trials`);

  // Removing a chip with the keyboard moves focus to the next chip.
  await page.getByRole('button', { name: 'Remove filter: search “lung”' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/\?phase=3$/);
  await expect(page.getByRole('button', { name: 'Remove filter: Phase 3' })).toBeFocused();
  await expect(cards(page)).toHaveCount(inPhase3);

  // Open the second trial and check its page in both themes with every disclosure open.
  const link = cards(page).nth(1).getByRole('link');
  const title = (await link.textContent()) ?? '';
  await link.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  await page.evaluate(() => document.querySelectorAll('details').forEach((details) => (details.open = true)));
  await expectNoAxeViolations(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expectNoAxeViolations(page);
  await page.emulateMedia({ colorScheme: 'light' });

  // Back returns to the same view, with the opened trial focused and in view.
  await page.goBack();
  await expect(page).toHaveURL(/\/\?phase=3$/);
  await expect(cards(page)).toHaveCount(inPhase3);
  const returned = page.getByRole('link', { name: title, exact: true });
  await expect(returned).toBeFocused();
  await expect(returned).toBeInViewport();

  // The trial page's own link back does the same.
  await returned.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  await page.getByRole('link', { name: 'Back to the trial list' }).click();
  await expect(page).toHaveURL(/\/\?phase=3$/);
  await expect(cards(page)).toHaveCount(inPhase3);
  await expect(page.getByRole('link', { name: title, exact: true })).toBeFocused();
  await expect(page.getByRole('link', { name: title, exact: true })).toBeInViewport();
});

test('a search with no matches offers a way back, and focus lands on the results heading', async ({ page }) => {
  await page.goto('?q=zzzz');
  await expect(page.getByText('No trials match all of these filters.')).toBeVisible();
  await expect(heading(page)).toHaveText(/^0 of \d+ trials$/);
  await expectNoAxeViolations(page);
  await page.getByRole('button', { name: /^Clear search \(shows \d+ trials\)$/ }).click();
  await expect(heading(page)).toBeFocused();
  await expect(page).toHaveURL(/\/clinical-trial-explorer\/$/);
  expect(await cards(page).count()).toBeGreaterThan(0);
});

test('a failed load shows an alert with Try again, and trying again loads the list', async ({ page }) => {
  await page.route('**/data/trials.json*', (route) => route.fulfill({ status: 503, body: 'Service Unavailable' }));
  await page.goto('');
  // Next.js keeps its own empty alert region for route announcements, so match by text.
  const alert = page.getByRole('alert').filter({ hasText: 'trial list' });
  await expect(alert).toContainText('the server answered 503');
  await page.unroute('**/data/trials.json*');
  await page.getByRole('button', { name: 'Try again' }).click();
  await waitForList(page);
  await expect(heading(page)).toBeFocused();
  expect(await cards(page).count()).toBeGreaterThan(0);
});

test('a glossary link from a trial page gets focus back after Back', async ({ page }) => {
  await page.goto('');
  await waitForList(page);
  await cards(page).first().getByRole('link').click();
  const more = page.getByRole('link', { name: /^More about / }).last();
  const name = (await more.textContent()) ?? '';
  await more.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Glossary' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('link', { name, exact: true }).last()).toBeFocused();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the glossary, About and not-found pages have no accessibility violations in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('glossary/');
    await expect(page.getByRole('heading', { level: 1, name: 'Glossary' })).toBeVisible();
    await expectNoAxeViolations(page);
    await page.goto('about/');
    await expect(page.getByRole('heading', { level: 1, name: 'About the data' })).toBeVisible();
    await expectNoAxeViolations(page);
    const response = await page.goto('no-such-page/');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expectNoAxeViolations(page);
  });
}

test('the overview has no accessibility violations in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('');
  await waitForList(page);
  await expectNoAxeViolations(page);
});
