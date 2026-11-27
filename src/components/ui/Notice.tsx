import type { ReactNode } from 'react';
import { Icon } from './Icon';
import styles from './ui.module.css';

/**
 * A message the reader should see before trusting what follows: stale or
 * partial data, a site that is not recruiting, or a failure. The color is
 * backed by an icon and the wording, so it never carries meaning alone.
 */
export function Notice({
  tone,
  role,
  children,
}: {
  tone: 'warn' | 'danger';
  role?: 'alert' | 'status';
  children: ReactNode;
}) {
  return (
    <div className={`${styles.notice} ${styles[tone]}`} role={role}>
      <Icon name={tone === 'danger' ? 'error' : 'warning'} />
      <div className={styles.noticeBody}>{children}</div>
    </div>
  );
}
