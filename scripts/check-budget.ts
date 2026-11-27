/**
 * Checks what a reader downloads against fixed gzip budgets. Next.js 16 no
 * longer prints the first-load JavaScript of each page, so this script
 * measures the export directly: it gzips every script that a page's HTML
 * references, the largest trial page's HTML, and the trial list data.
 *
 * Run after a build: pnpm check:budget. Exits 1 when a budget is exceeded.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const OUT_DIR = path.resolve('out');
const KB = 1000;

// The framework alone (an empty page with Next.js 16.4.6 and React 19.3)
// measured 135 KB of gzipped JavaScript on 2026-11-27. The JavaScript budgets
// allow the site 35 KB on top of that for the overview and 10 KB for a trial page.
const BUDGETS = {
  overviewScripts: 170 * KB,
  trialPageScripts: 145 * KB,
  largestTrialPageHtml: 60 * KB,
  trialsJson: 120 * KB,
};

function gzipSize(file: string): number {
  return gzipSync(readFileSync(file)).length;
}

/**
 * The scripts a page loads: every <script src> except nomodule scripts,
 * which modern browsers skip. Sources carry the base path, so each one is
 * mapped back into out/ from its /_next/ part.
 */
function scriptFiles(htmlFile: string): string[] {
  const html = readFileSync(htmlFile, 'utf8');
  const tags = html.match(/<script\b[^>]*\bsrc="[^"]+"[^>]*>/g) ?? [];
  return tags
    .filter((tag) => !/\bnoModule\b|\bnomodule\b/.test(tag))
    .map((tag) => /\bsrc="([^"]+)"/.exec(tag)?.[1] ?? '')
    .map((src) => path.join(OUT_DIR, src.slice(src.indexOf('/_next/')).split('?')[0] ?? ''));
}

function scriptsSize(htmlFile: string): number {
  return [...new Set(scriptFiles(htmlFile))].reduce((total, file) => total + gzipSize(file), 0);
}

/** The trial page whose HTML is largest, which is the worst case for every trial page budget. */
function largestTrialPage(): string {
  const pages = readdirSync(path.join(OUT_DIR, 'trials')).map((id) => path.join(OUT_DIR, 'trials', id, 'index.html'));
  return pages.reduce((largest, page) => (statSync(page).size > statSync(largest).size ? page : largest));
}

const trialPage = largestTrialPage();
const rows = [
  { name: 'JavaScript for out/index.html', bytes: scriptsSize(path.join(OUT_DIR, 'index.html')), limit: BUDGETS.overviewScripts },
  { name: `JavaScript for ${path.relative(OUT_DIR, trialPage)}`, bytes: scriptsSize(trialPage), limit: BUDGETS.trialPageScripts },
  { name: `HTML of ${path.relative(OUT_DIR, trialPage)} (largest)`, bytes: gzipSize(trialPage), limit: BUDGETS.largestTrialPageHtml },
  { name: 'out/data/trials.json', bytes: gzipSize(path.join(OUT_DIR, 'data', 'trials.json')), limit: BUDGETS.trialsJson },
];

console.table(
  rows.map((row) => ({
    'Measured (gzip)': row.name,
    'Size KB': (row.bytes / KB).toFixed(1),
    'Budget KB': (row.limit / KB).toFixed(0),
    Result: row.bytes <= row.limit ? 'within budget' : 'OVER BUDGET',
  })),
);

if (rows.some((row) => row.bytes > row.limit)) {
  console.error('At least one file is over its budget.');
  process.exit(1);
}
