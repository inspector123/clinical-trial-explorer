import type { Metadata } from 'next';
import Link from 'next/link';
import { completenessRows, dataNoteCounts, dateCertaintyRows } from '@/lib/completeness';
import { formatCount, formatDate } from '@/lib/format';
import { dataDate } from '@/lib/freshness';
import { glossaryHref } from '@/lib/glossary';
import { trialDataPath, trialPath, withBasePath } from '@/lib/paths';
import { getGlossary, getManifest, getSummaries, getTrialDetail } from '@/lib/server/data';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'About the data',
  description: 'Where the trial data comes from, when it was copied, how complete it is, and how to download it.',
  alternates: { canonical: '/about/' },
};

const UTC_TIME = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export default function AboutPage() {
  const manifest = getManifest();
  const glossary = getGlossary();
  const details = getSummaries().map((trial) => getTrialDetail(trial.id));
  const { source, counts } = manifest;
  const exampleId = details[0]?.id;

  return (
    <div className={`container ${styles.page}`}>
      <h1>About the data</h1>
      <p className={styles.intro}>
        This site shows {formatCount(counts.trials, 'study', 'studies')} copied from ClinicalTrials.gov, the public
        registry of clinical studies run by the U.S. National Library of Medicine. {manifest.cohort.definition}
      </p>

      <section className={styles.section} aria-labelledby="source">
        <h2 id="source">Where the data comes from and when</h2>
        <dl className={styles.facts}>
          <div>
            <dt>Registry data version</dt>
            <dd>
              <p className={styles.value}>{formatDate(dataDate(source.dataTimestamp))}</p>
              <p>
                The date ClinicalTrials.gov last refreshed the records this site copied. The site gives this date as
                “data as of”, because a refresh that finds no new registry version publishes nothing new.
              </p>
            </dd>
          </div>
          <div>
            <dt>Copied by this site</dt>
            <dd>
              <p className={styles.value}>{UTC_TIME.format(new Date(source.fetchedAt))} UTC</p>
              <p>When this site’s data pipeline downloaded the records from the registry.</p>
            </dd>
          </div>
          <div>
            <dt>Request</dt>
            <dd>
              <p className={styles.value}>
                <code>{source.endpoint}</code>, API version {source.apiVersion}
              </p>
              <ul className={styles.params}>
                {Object.entries(source.params).map(([name, value]) => (
                  <li key={name}>
                    <code>{name}</code>: <code>{value}</code>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        </dl>
      </section>

      <section className={styles.section} aria-labelledby="published">
        <h2 id="published">What was published</h2>
        <p>
          The registry returned {formatCount(source.totalCount, 'study', 'studies')}. The pipeline checked each one
          against the site’s data rules and published {formatCount(counts.trials, 'study', 'studies')}.
        </p>
        {manifest.rejected.length === 0 ? (
          <p>No study was left out.</p>
        ) : (
          <>
            <p>These studies were left out, with the reasons:</p>
            <ul className={styles.rejected}>
              {manifest.rejected.map((record) => (
                <li key={record.id}>
                  <code>{record.id}</code>: {record.reasons.join('; ')}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className={styles.section} aria-labelledby="completeness">
        <h2 id="completeness">How complete the records are</h2>
        <p>
          Records leave things out. Where a value is missing, the site says “Not reported” instead of guessing. This table
          counts the published studies that report each field.
        </p>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption>Studies that report each field</caption>
            <thead>
              <tr>
                <th scope="col">Field</th>
                <th scope="col">Reported</th>
                <th scope="col">Not reported</th>
                <th scope="col">Share reported</th>
              </tr>
            </thead>
            <tbody>
              {completenessRows(details, glossary).map((row) => (
                <tr key={row.label}>
                  <th scope="row">
                    {row.anchor ? <Link href={glossaryHref(row.anchor)}>{row.label}</Link> : row.label}
                    {row.scope && <span className={styles.scope}> (of {formatCount(row.applicable, row.scope, row.scope)})</span>}
                  </th>
                  <td>{row.reported}</td>
                  <td>{row.applicable - row.reported}</td>
                  {/* Rounded down to one decimal, so 344 of 345 reads 99.7% and never 100%. */}
                  <td>{row.applicable === 0 ? '–' : `${Math.floor((row.reported / row.applicable) * 1000) / 10}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="estimates">
        <h2 id="estimates">Actual and estimated dates</h2>
        <p>
          For a study that is still recruiting, most dates are plans. The registry marks each date as actual or
          estimated, and older records sometimes do not say. Trial pages print each date with that mark.
        </p>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption>How sure each kind of date is</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Actual</th>
                <th scope="col">Estimated</th>
                <th scope="col">Not stated</th>
                <th scope="col">Not reported</th>
              </tr>
            </thead>
            <tbody>
              {dateCertaintyRows(details, glossary).map((row) => (
                <tr key={row.label}>
                  <th scope="row">
                    <Link href={glossaryHref(row.anchor)}>{row.label}</Link>
                  </th>
                  <td>{row.actual}</td>
                  <td>{row.estimated}</td>
                  <td>{row.notStated}</td>
                  <td>{row.notReported}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="notes">
        <h2 id="notes">Notes on individual records</h2>
        <p>
          The pipeline adds a note to a record when a value looks out of date or looks like a placeholder. It works these
          out on the day the data was copied, and trial pages show them next to the value they concern.
        </p>
        <ul className={styles.noteCounts}>
          {dataNoteCounts(details, glossary).map((note) => (
            <li key={note.code}>
              <Link href={glossaryHref(note.anchor)}>{note.label}</Link>: {formatCount(note.count, 'study', 'studies')}.{' '}
              {note.short}
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="files">
        <h2 id="files">Download the data</h2>
        <p>The site reads these JSON files. They are the same files this page was built from.</p>
        <ul className={styles.files}>
          <li>
            <a href={withBasePath('/data/trials.json')}>trials.json</a>: one summary record per study. The chart, the
            filters and the list are all computed from this one array in the browser.
          </li>
          <li>
            <a href={withBasePath('/data/manifest.json')}>manifest.json</a>: where and when the data was copied, the
            counts, and a checksum of every other file.
          </li>
          <li>
            <a href={withBasePath('/data/glossary.json')}>glossary.json</a>: the explanations on the{' '}
            <Link href="/glossary/">glossary page</Link> and every label in the interface.
          </li>
          {exampleId && (
            <li>
              One file per study with its full record, for example{' '}
              <a href={trialDataPath(exampleId)}>{exampleId}.json</a> behind{' '}
              <Link href={trialPath(exampleId)}>the page for {exampleId}</Link>.
            </li>
          )}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="privacy">
        <h2 id="privacy">Privacy</h2>
        <p>
          This site sets no cookies and sends no analytics. Your search and filters stay in the page address and in this
          browser tab’s session storage, which the browser clears when you close the tab. The site does not copy the
          names, phone numbers or email addresses of study staff; each trial page links to its ClinicalTrials.gov record
          for contact details.
        </p>
      </section>
    </div>
  );
}
