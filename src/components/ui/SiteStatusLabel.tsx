import type { SiteStatus } from '@shared/contract';
import { Icon, type IconName } from './Icon';
import { NotReported } from './NotReported';
import styles from './ui.module.css';

const ICON: Record<SiteStatus, IconName> = {
  RECRUITING: 'recruiting',
  AVAILABLE: 'recruiting',
  NOT_YET_RECRUITING: 'waiting',
  ENROLLING_BY_INVITATION: 'info',
  ACTIVE_NOT_RECRUITING: 'stopped',
  SUSPENDED: 'stopped',
  TERMINATED: 'stopped',
  COMPLETED: 'stopped',
  WITHDRAWN: 'stopped',
};

/**
 * A site's recruitment status in words with an icon, so color is never the
 * only signal. `labels` maps each status code to its glossary label.
 */
export function SiteStatusLabel({ status, labels }: { status: SiteStatus | null; labels: Record<string, string> }) {
  if (status === null) return <NotReported />;
  return (
    <span className={status === 'RECRUITING' ? `${styles.siteStatus} ${styles.recruiting}` : styles.siteStatus}>
      <Icon name={ICON[status]} />
      {labels[status] ?? status}
    </span>
  );
}
