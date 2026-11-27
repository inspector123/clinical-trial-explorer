import Link from 'next/link';
import styles from './site.module.css';

export function SiteFooter({ dataDate }: { dataDate: string }) {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.footerInner}`}>
        <p>
          Independent demonstration. Not affiliated with Fred Hutch or ClinicalTrials.gov. For information only; confirm
          details with the study team.
        </p>
        <p>
          Data from <a href="https://clinicaltrials.gov/">ClinicalTrials.gov</a> as of {dataDate}.{' '}
          <Link href="/about/">How this data was collected</Link>
        </p>
      </div>
    </footer>
  );
}
