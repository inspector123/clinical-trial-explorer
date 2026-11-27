import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { BackToResults } from '@/components/trial/BackToResults';
import { ReturnFocusFromGlossary } from '@/components/trial/GlossaryLink';
import { Eligibility } from '@/components/trial/Eligibility';
import { FactList } from '@/components/trial/FactList';
import { Interventions } from '@/components/trial/Interventions';
import { Markdown } from '@/components/trial/Markdown';
import { Sites } from '@/components/trial/Sites';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { NotReported } from '@/components/ui/NotReported';
import { SiteStatusLabel } from '@/components/ui/SiteStatusLabel';
import { formatDate, truncateAtWord } from '@/lib/format';
import { codeEntry, explainCode, fieldTerm, vocabularyOf } from '@/lib/glossary';
import { trialDataPath, trialPath } from '@/lib/paths';
import { explainPhaseCategory, phaseCategory } from '@/lib/phase';
import { getGlossary, getSummaries, getTrialDetail } from '@/lib/server/data';
import { dateFacts, designFacts, keyFacts } from '@/lib/trial-facts';
import styles from './page.module.css';

interface TrialPageProps {
  params: Promise<{ nctId: string }>;
}

// Only the trials in trials.json have pages; any other id is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return getSummaries().map((trial) => ({ nctId: trial.id }));
}

export async function generateMetadata({ params }: TrialPageProps): Promise<Metadata> {
  const trial = getTrialDetail((await params).nctId);
  return {
    title: `${trial.title} (${trial.id})`,
    description: truncateAtWord(trial.summaryExcerpt, 155),
    alternates: { canonical: trialPath(trial.id) },
  };
}

const SECTIONS = {
  facts: 'Key facts',
  summary: 'Summary',
  eligibility: 'Who can join',
  sites: 'Where the study runs and how to ask about it',
  tests: 'What the study tests',
  measures: 'What the study measures',
  design: 'Study design',
  dates: 'Dates',
  description: 'Full description',
};

function Section({ id, children }: { id: keyof typeof SECTIONS; children: ReactNode }) {
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id}>{SECTIONS[id]}</h2>
      {children}
    </section>
  );
}

export default async function TrialPage({ params }: TrialPageProps) {
  const trial = getTrialDetail((await params).nctId);
  const glossary = getGlossary();
  const phase = explainPhaseCategory(glossary, phaseCategory(trial));
  const statusLabels = Object.fromEntries(
    glossary.vocabularies[vocabularyOf('fredHutchSiteStatus')].map((value) => [value.code, value.label]),
  );
  const siteStatus = trial.fredHutchSiteStatus;
  const design = designFacts(trial, glossary);

  return (
    <article className={`container ${styles.page}`}>
      <BackToResults />
      <ReturnFocusFromGlossary />

      <header className={styles.header}>
        <p className={styles.kicker}>
          {trial.id}
          {trial.acronym && ` · ${trial.acronym}`}
        </p>
        <h1 className={styles.title}>{trial.title}</h1>
        {trial.officialTitle && trial.officialTitle !== trial.title && (
          <p className={styles.officialTitle}>{trial.officialTitle}</p>
        )}

        <dl className={styles.headline}>
          <div>
            <dt>{fieldTerm(glossary, 'phase').label}</dt>
            <dd>{phase.label}</dd>
          </div>
          <div>
            <dt>{fieldTerm(glossary, 'studyType').label}</dt>
            <dd>{codeEntry(glossary, 'studyType', trial.studyType).label}</dd>
          </div>
          <div>
            <dt>{fieldTerm(glossary, 'fredHutchSiteStatus').label}</dt>
            <dd>
              <SiteStatusLabel status={siteStatus} labels={statusLabels} />
            </dd>
          </div>
        </dl>

        {siteStatus !== null && siteStatus !== 'RECRUITING' && (
          <Notice tone="warn">
            <p>
              The study’s overall status is “{codeEntry(glossary, 'overallStatus', trial.overallStatus).label}”, but its
              Fred Hutch site is listed as “{statusLabels[siteStatus]}”. Ask the study team whether you can join at Fred
              Hutch.
            </p>
          </Notice>
        )}
        {trial.notes.length > 0 && (
          <Notice tone="warn">
            <p>
              <strong>Read this record with care.</strong>
            </p>
            <ul className={styles.noteList}>
              {trial.notes.map((note) => {
                const explained = explainCode(glossary, 'notes', note);
                return (
                  <li key={note}>
                    <strong>{explained.label}.</strong> {explained.short}
                  </li>
                );
              })}
            </ul>
          </Notice>
        )}

        <div className={styles.actions}>
          <a href={trial.registryUrl} className={styles.registryLink}>
            View this study on ClinicalTrials.gov
            <Icon name="external" />
          </a>
          {trial.hasResults && (
            <a href={`${trial.registryUrl}?tab=results`} className={styles.registryLink}>
              Read the results posted for this study
              <Icon name="external" />
            </a>
          )}
          <p className={styles.updated}>
            {fieldTerm(glossary, 'lastUpdatePosted').label}: {formatDate(trial.lastUpdatePosted)}
          </p>
        </div>
      </header>

      <nav aria-label="On this page" className={styles.toc}>
        <p className={styles.tocTitle}>On this page</p>
        <ul role="list">
          {Object.entries(SECTIONS).map(([id, title]) => (
            <li key={id}>
              <a href={`#${id}`}>{title}</a>
            </li>
          ))}
        </ul>
      </nav>

      <Section id="facts">
        <FactList facts={keyFacts(trial, glossary)} />
      </Section>

      <Section id="summary">
        <Markdown text={trial.briefSummary} />
      </Section>

      <Section id="eligibility">
        <Eligibility trial={trial} glossary={glossary} />
      </Section>

      <Section id="sites">
        <p className={styles.lead}>{fieldTerm(glossary, 'fredHutchSites').short}</p>
        <Sites trial={trial} statusLabels={statusLabels} />
      </Section>

      <Section id="tests">
        <p className={styles.lead}>{fieldTerm(glossary, 'interventions').short}</p>
        <Interventions trial={trial} glossary={glossary} />
      </Section>

      <Section id="measures">
        <p className={styles.lead}>{fieldTerm(glossary, 'primaryOutcomes').short}</p>
        {trial.primaryOutcomes.length === 0 ? (
          <p>The record lists no primary outcome.</p>
        ) : (
          <ol className={styles.outcomes}>
            {trial.primaryOutcomes.map((outcome, index) => (
              <li key={index}>
                <p className={styles.measure}>{outcome.measure}</p>
                <p className={styles.timeFrame}>Time frame: {outcome.timeFrame ?? <NotReported />}</p>
              </li>
            ))}
          </ol>
        )}
      </Section>

      <Section id="design">
        {design.length > 0 ? (
          <FactList facts={design} />
        ) : (
          <p>Expanded access programs do not record a study design, because they are not studies with a plan to test.</p>
        )}
      </Section>

      <Section id="dates">
        <FactList facts={dateFacts(trial, glossary)} />
      </Section>

      <Section id="description">
        {trial.detailedDescription === null ? (
          <p>The study team did not provide a detailed description.</p>
        ) : (
          <Markdown text={trial.detailedDescription} />
        )}
      </Section>

      <p className={styles.dataLink}>
        <a href={trialDataPath(trial.id)}>Data for this page (JSON)</a>
      </p>
    </article>
  );
}
