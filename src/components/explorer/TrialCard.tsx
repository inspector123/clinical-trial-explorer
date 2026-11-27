'use client';

import Link from 'next/link';
import { memo } from 'react';
import type { TrialSummary } from '@shared/contract';
import { Icon } from '@/components/ui/Icon';
import { SiteStatusLabel } from '@/components/ui/SiteStatusLabel';
import type { CardLabels } from '@/lib/explorer-config';
import { formatAgeRange, formatDate, formatMonth, formatShortList } from '@/lib/format';
import { phaseCategory } from '@/lib/phase';
import { cardLinkId } from '@/lib/place';
import { trialPath } from '@/lib/paths';
import styles from './TrialCard.module.css';

/** Cards list at most this many conditions and interventions, then "and N more". */
const LISTED = 3;

/**
 * One trial in the list: what it is, who it is for, and whether the Fred
 * Hutch site is recruiting. The title is never cut, because it is the
 * study's name. Memoized, because a list can hold every trial.
 */
export const TrialCard = memo(function TrialCard({
  trial,
  labels,
  onOpen,
}: {
  trial: TrialSummary;
  labels: CardLabels;
  onOpen: (nctId: string) => void;
}) {
  const fields = labels.fields;
  const statusNotVerified = trial.notes.includes('STATUS_NOT_VERIFIED_12_MONTHS');

  return (
    <article className={styles.card} aria-labelledby={cardLinkId(trial.id)}>
      <p className={styles.id}>{trial.id}</p>
      <h3 className={styles.title}>
        <Link id={cardLinkId(trial.id)} href={trialPath(trial.id)} prefetch={false} onClick={() => onOpen(trial.id)}>
          {trial.title}
        </Link>
      </h3>
      <p className={styles.excerpt}>{trial.summaryExcerpt}</p>
      <dl className={styles.facts}>
        <div>
          <dt>{fields.phase}</dt>
          <dd>{labels.phase[phaseCategory(trial)]}</dd>
        </div>
        <div>
          <dt>{fields.conditions}</dt>
          <dd>{formatShortList(trial.conditions, LISTED)}</dd>
        </div>
        <div>
          <dt>{fields.interventionNames}</dt>
          <dd>{trial.interventionNames.length > 0 ? formatShortList(trial.interventionNames, LISTED) : 'None listed'}</dd>
        </div>
        <div>
          <dt>{fields.minimumAge}</dt>
          <dd>{formatAgeRange(trial.minimumAge, trial.maximumAge)}</dd>
        </div>
        {trial.sex !== null && trial.sex !== 'ALL' && (
          <div>
            <dt>{fields.sex}</dt>
            <dd>{labels.sex[trial.sex]}</dd>
          </div>
        )}
        {trial.acceptsHealthyVolunteers === true && (
          <div>
            <dt>{fields.acceptsHealthyVolunteers}</dt>
            <dd>Yes</dd>
          </div>
        )}
        <div>
          <dt>{fields.fredHutchSiteStatus}</dt>
          <dd>
            <SiteStatusLabel status={trial.fredHutchSiteStatus} labels={labels.siteStatus} />
          </dd>
        </div>
      </dl>
      <p className={styles.meta}>
        <span>{trial.leadSponsor.name}</span>
        <span>
          {fields.lastUpdatePosted} {formatDate(trial.lastUpdatePosted)}
        </span>
      </p>
      {statusNotVerified && (
        <p className={styles.note}>
          <Icon name="warning" />
          <span>
            {labels.statusNotVerified}. {fields.statusVerified}: {formatMonth(trial.statusVerified)}.
          </span>
        </p>
      )}
    </article>
  );
});
