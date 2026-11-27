import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import { SiteNav } from './SiteNav';
import styles from './site.module.css';

/** Not sticky, so it never covers a focused element further down the page. */
export function SiteHeader() {
  return (
    <header className={styles.header}>
      <div className={`container ${styles.headerInner}`}>
        <Link href="/" className={styles.siteName}>
          <Icon name="chart" className={styles.logo} />
          Clinical Trial Explorer
        </Link>
        <SiteNav />
      </div>
    </header>
  );
}
