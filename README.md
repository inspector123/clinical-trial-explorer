# Clinical Trial Explorer

A small full-stack system that turns raw ClinicalTrials.gov records into a site for exploring the recruiting clinical trials that have a study site at Fred Hutch in Seattle. It has three parts:

1. **A data pipeline** that copies raw study records from the public registry, normalizes them, validates them and writes the JSON files the site reads.
2. **A static site** (Next.js, exported as plain files) with a chart of the trials by phase, filters, search and one readable page per trial.
3. **An AWS production plan** with Terraform for the core path: [docs/aws-production-plan.md](docs/aws-production-plan.md).

**Live demo:** https://inspector123.github.io/clinical-trial-explorer/

This is my submission for Option 2, the Clinical Trial Explorer. It is an independent demonstration and is not affiliated with Fred Hutch or ClinicalTrials.gov.

## What a reader can do

The intended reader is a patient, a family member, or a clinician advising them, with no research training. Registry records use terms like "Phase 1/Phase 2" and "quadruple masking", run to hundreds of words, and often have estimated dates and missing fields. The site answers three questions:

1. **What kinds of studies are open here, and how far along in testing are they?** The chart on the overview page shows one bar per phase, with a plain-language definition next to each phase.
2. **Which studies might fit me?** Search, the condition filter and the age filter narrow the list. Each card shows the conditions, what is being tested, the age range and whether the Fred Hutch site itself is recruiting.
3. **What does this one study involve, and what does its record leave out?** Each trial has its own page that explains terms where they appear and marks every missing value as "Not reported".

## How it fits together

```mermaid
flowchart LR
  api["ClinicalTrials.gov API v2"] -->|"pnpm data:fetch"| raw["data/raw/<br/>one file per study,<br/>exactly as received"]
  raw -->|"pnpm data:build<br/>normalize, validate"| emitted["public/data/<br/>manifest.json, trials.json,<br/>glossary.json, trials/NCT….json"]
  emitted -->|"read at build time"| pages["One static HTML page per trial,<br/>glossary and About pages"]
  emitted -->|"trials.json fetched<br/>by the browser"| explorer["Overview: chart, filters,<br/>search and list"]
```

The chart and the list are both computed from `trials.json`. A trial's card and its page both come from the same per-trial file. Each value is stored once, so the visualization and the records cannot disagree.

## Run it

Requirements: Node 22 and pnpm 11.

```bash
pnpm install
pnpm dev                # development server at http://localhost:3000

pnpm build:subpath      # static export in out/, built for the /clinical-trial-explorer sub-path
pnpm preview            # serves out/ at http://localhost:4173/clinical-trial-explorer/
```

The repository includes the data, so the site builds without network access. To refresh the data from the registry:

```bash
pnpm data:refresh       # fetch a new raw snapshot, then rebuild public/data
```

Checks:

```bash
pnpm typecheck
pnpm lint
pnpm test               # unit and component tests (pipeline, site, edge function)
pnpm data:check         # proves public/data is exactly what data/raw and the code produce
pnpm e2e                # Playwright flows with axe accessibility scans, against the built site
pnpm check:budget       # page weight budgets
pnpm infra:check        # terraform fmt and validate, edge function syntax, shellcheck
```

## The data

### Source and cohort

The data comes from the [ClinicalTrials.gov API v2](https://clinicaltrials.gov/data-api/api), which is public and needs no key. The cohort is every study whose overall status is Recruiting and that lists at least one site whose name contains "Fred Hutch" or "Fred Hutchinson": 345 studies on November 27, 2026.

A location search for "Fred Hutchinson" returns 238 studies and misses 62 of the 63 recruiting trials that Fred Hutch itself leads, because those records name their site "Fred Hutch/University of Washington Cancer Consortium". The registry spells this institution 60 different ways in this cohort. The pipeline matches sites with one documented pattern and keeps every facility name as entered.

The pipeline requests only the fields the site uses. It does not fetch, store or publish the names, phone numbers or email addresses of study staff. Contact details change often and a copy goes stale, so each trial page links to the official record for them.

### Files

| File | Contents | Size |
|---|---|---|
| `data/raw/studies/NCT….json` | One raw study per file, exactly as the API returned it. Committed, so builds and tests never need the network and every published value can be traced to its source. | 12 MB |
| `public/data/manifest.json` | Where the data came from (endpoint, query, registry data version, fetch time), record counts, rejected records with reasons, and a SHA-256 checksum of every other file. | 56 KB |
| `public/data/trials.json` | One summary record per trial, with the fields the overview uses for its chart, filters, search and list. | 600 KB, 99 KB gzipped |
| `public/data/trials/NCT….json` | One detail record per trial: every summary field unchanged, plus descriptions, eligibility criteria, design, arms, interventions, outcomes, sites and dates. | 11 KB median, 82 KB largest |
| `public/data/glossary.json` | Plain-language definitions for 36 fields and for every coded value that appears in the data. | 84 KB |

The types of every emitted file are in [shared/contract.ts](shared/contract.ts). The pipeline writes these shapes and the site imports them, so a change to the contract fails the type check on both sides.

### Why JSON

The records nest (a trial has many conditions, arms and sites), and the difference between "missing", "not applicable" and "no limit" matters in this domain. JSON represents both directly, the browser and Node parse it natively, and indented JSON is readable on GitHub and gives line-by-line diffs when the data is refreshed.

- **CSV** is flat. Conditions, arms and site counts would need extra files and join code, and an empty cell cannot distinguish `null` from "no limit".
- **Parquet** suits millions of rows. At 345 rows it would add a WebAssembly reader to the page and remove readable diffs, while gzipped JSON is already 99 KB.
- **SQLite in the browser** would ship about 1 MB of engine to answer filters that are a few lines of array code.
- **NDJSON** helps with streaming large files. The largest file here is parsed at once.

### Structure and relationships

- **Summary and detail.** `TrialDetail` extends `TrialSummary`. The pipeline builds the detail record first and derives the summary from it, and a validation rule re-reads both files and fails the build if any shared field differs.
- **Trial to sponsor and collaborators.** Organizations are stored inline as `{ id, name, class }`, where the id is a slug of the exact registry name. Equal names share an id. Different spellings are not merged, because merging "Genentech" into "Hoffmann-La Roche" would assert a relationship the registry does not state.
- **Trial to conditions.** Three layers: the free text as the sponsor entered it (898 distinct strings), the MeSH terms the registry matched to the study, and a fixed vocabulary of 18 condition groups used for filtering. A trial's groups are the union of two sources: the registry's MeSH terms with their ancestors, and a text rule on the sponsor's condition strings. Neither source is enough alone. 57 trials have no MeSH terms, and the MeSH tree files some cancers only by tumor type, so a urothelial carcinoma trial would miss the urologic group without the text rule. The registry's term matching is automatic and sometimes adds a group the condition text does not name; the glossary says so. 80 trials are in more than one group, and 4 that match no rule appear as "Not grouped" instead of being hidden.
- **Trial to arms and interventions.** Each intervention lists the labels of the arms that use it, which is the registry's own link.
- **Trial to sites.** A trial can have more than 1,200 sites. The detail record keeps the Fred Hutch sites in full and counts the other sites by country. The overall status and the status at the Fred Hutch site are separate fields, because 27 trials are recruiting overall but not at Fred Hutch.
- **Fields to glossary.** [shared/fields.ts](shared/fields.ts) maps each field to its glossary term and vocabulary. The site takes every label and definition from the glossary through this map, and the pipeline walks the same map to prove that every code in the data has an entry.

### Missing and unusual values

A missing value is `null`, not an empty string or "N/A". An empty array appears only where "none" is a real answer. Registry codes that mean "not applicable" stay as explicit codes.

| Case (count in this dataset) | In the files | The site shows |
|---|---|---|
| Interventional study with phase "Not Applicable" (33) | `phase: "NA"` | Its own chart bar, with the definition |
| Observational study, which has no phase field (20) | `phase: "NOT_COLLECTED"` | Its own chart bar |
| Two phases (78) | `"PHASE1_PHASE2"`, `"PHASE2_PHASE3"` | One combined category |
| Date with month precision only (85 primary completion dates) | `precision: "month"` | "March 2027", with no day |
| Estimated date or enrollment (all 345 enrollment counts) | `type: "ESTIMATED"` | "(estimated)" after the value |
| Estimated date that has already passed (8) | A data note on the record | A notice that the record may be out of date |
| Enrollment of 9,999 or 99,999 (2) | The count, plus a data note | "likely a placeholder, not a planned number" |
| No upper age limit (306) | `"NO_LIMIT"` | "18 years and older" |
| No detailed description (91) | `null` | "The study team did not provide a detailed description." |
| Status not verified by the sponsor for 12 months (11) | A data note | "Status last confirmed" with the date |

Data notes are computed in the pipeline, relative to the date of the snapshot. The site only displays them.

### Validation

`pnpm data:build` refuses to write anything unless every rule passes. Record rules reject a single study (for example an impossible date or a phase pair that is not adjacent) and list it with its reasons in the manifest. Dataset rules stop the build: the snapshot must be complete, every record must be recruiting, at most 1% of records may be rejected, the count must stay within set bounds, summaries must equal their detail files, and every code must have a glossary entry. A failed build leaves the previous `public/data/` in place, because files are written to a staging folder and swapped in only at the end.

The build is deterministic. It reads no clock, network or environment, so the same snapshot and code always produce byte-identical files, and CI runs `pnpm data:check` to prove the committed files match.

## The visualization

The chart answers "how far along in testing are these trials?" with one horizontal bar per phase category. Every trial is in exactly one category, so the bars add up to the list. The categories are the registry's own vocabulary, so the chart needs no grouping of my own. Phase is also the term readers are least likely to know, and each bar has its definition next to it.

Each bar is also a checkbox that filters the list. A bar's count is the number of trials that match the search and every other filter. The chart and the list are computed from the same filter state, so the sum of the checked bars equals the number of cards shown. A unit test checks this for every combination of phase selections against the real data. Trials with no phase have their own bars ("Not applicable", "No phase (observational study)"). The same numbers are available as a table under the chart.

The chart is HTML and CSS with native checkboxes and no chart library. Each bar has to be a real control with an accessible name, and labels have to wrap on a phone. The component is about 100 lines.

I rejected a chart of conditions by phase. A trial with several conditions would be counted in several bars, so the bars would no longer add up to the list. Condition groups are a filter with counts instead, and its legend says that a trial can appear in more than one group.

## Interface

- **State in the URL.** Search and filters live in the query string, so a view can be shared and the back button undoes the last change. Returning from a trial page restores the scroll position and focuses the link that was opened.
- **Interaction states.** Loading (a skeleton with the real phase labels), empty results (with one button per filter showing how many trials removing it would restore), load failure (a message by cause and a retry), stale data (a warning when the data is more than 30 days old), and "Not reported" for every missing field.
- **Terms explained in place.** Definitions are always visible next to the term, with a link to the glossary page. There are no hover tooltips, because they do not work on touch screens.
- **Accessibility.** WCAG 2.2 AA is the target: landmarks and one h1 per page, skip links, native controls, visible focus, a live region that announces result counts, color never used alone, reduced-motion and forced-colors support, and light and dark themes. Playwright runs axe on each page type and fails on any violation. I have not yet done a manual screen reader pass.
- **Responsive.** One column on a phone with filters in an inline disclosure, and the chart beside the list from 1024 pixels.
- **Static pages.** Each trial page is generated at build time, so it is complete HTML that works without JavaScript and can be indexed. Markdown from the registry is rendered at build time with raw HTML disabled.

### Measured

`pnpm check:budget` fails the build when a page outgrows its budget. Sizes are gzipped.

| Item | Measured | Budget |
|---|---|---|
| JavaScript loaded by the overview | 148.7 KB | 170 KB |
| JavaScript loaded by the largest trial page | 141.1 KB | 145 KB |
| HTML of the largest trial page | 34.1 KB | 60 KB |
| `trials.json` | 98.4 KB | 120 KB |

An empty Next.js 16 page loads 135.3 KB of framework JavaScript, so the site's own code adds 13.4 KB on the overview and 5.8 KB on a trial page.

Lighthouse 13.6 in its default mobile mode, run against the local static preview on November 27, 2026: the overview scored 100 for performance, accessibility, best practices and SEO (LCP 1.1 s, CLS 0.002, TBT 70 ms), and the largest trial page scored 97 for performance and 100 for the other three (LCP 2.1 s, CLS 0, TBT 40 ms).

## AWS production plan

The plan is in [docs/aws-production-plan.md](docs/aws-production-plan.md), with Terraform in [infra/](infra/). Nothing has been deployed: `pnpm infra:check` runs `terraform fmt -check` and `terraform validate`, and the Terraform has never been applied. In short:

- **Hosting:** a private S3 bucket behind CloudFront with origin access control. A small CloudFront Function resolves clean URLs.
- **Content updates:** a scheduled build fetches the registry twice a day, validates the data, rebuilds the site and uploads it to a new immutable release folder. One pointer write makes the release live, and one pointer write rolls it back.
- **Backend responsibilities:** ingestion, validation and publication on a schedule. Nothing runs per request, because 345 records that change twice a day do not need an API. The plan names the measurable triggers for adding search, accounts or server rendering.
- **Permissions:** least-privilege roles for the build, the scheduler and GitHub (through OIDC, with no long-lived keys). No automated role can delete data. The build can overwrite files, so the plan covers that case and its recovery from object versions.
- **Failure handling:** a refresh that fails its data or build checks publishes nothing, so the site keeps serving the last good release with its true data date. A release that fails the check of the live site is moved back automatically, after being live for up to about three minutes. The plan lists each failure with its detection, automatic response and operator action.

## Repository layout

```
shared/        The data contract (types) and the field-to-glossary map
pipeline/      Fetch, normalize, validate and emit, with tests and frozen fixtures
data/raw/      The raw registry snapshot
public/data/   The emitted files the site reads
src/           The Next.js site: app routes, components and pure functions with tests
e2e/           Playwright flows and accessibility scans
scripts/       Static preview server and the page weight check
infra/         Terraform, the CloudFront Function and the release script
docs/          The AWS production plan
```

## Not included

- **A second chart, a map or a timeline.** Completion dates are almost all estimates and every trial shares the Fred Hutch site by definition, so these would chart guesses or constants.
- **Machine-written summaries of trials.** They would add text that no sponsor wrote to a health-related page.
- **A database, an API or a search index.** 345 records fit in one file and one array. The AWS plan says when that stops being true.
- **Merging sponsor names or mapping drugs to a vocabulary.** Either would assert facts the registry does not state.
- **Analytics.** There are none, and the site sets no cookies.

## How this was built

I built this with Claude coding agents and directed the work in four stages.

1. **Planning.** Three agents wrote separate plans for the data pipeline, the site and the AWS design. Each measured the live registry data before proposing anything. I merged the plans, settled where they disagreed, and fixed the data contract in `shared/contract.ts` before any code was written.
2. **Building.** Three agents implemented the plans in parallel, each limited to its own folders, against that shared contract.
3. **Review.** Three separate agents reviewed the finished work as a hiring team would and had to reproduce each defect. They found wrong condition groups, an open redirect in the edge function, a broken back-navigation on phones, and claims in the AWS document that the code did not support. All were fixed.
4. **Checks and edits.** Type check, lint, unit tests, browser tests with accessibility scans, page-weight budgets and the Terraform checks run in CI on every push. I reviewed the result in the browser, made the open product decisions (cohort, chart, condition groups, what to leave out) and rewrote interface and README wording that read badly.

The agents did not get to choose the scope. The decisions in this README and in the AWS plan are ones I can explain and change.

## License

[MIT](LICENSE). The trial data is from ClinicalTrials.gov, a public registry run by the U.S. National Library of Medicine. This site is for information only. Confirm details with the study team before acting on them.
