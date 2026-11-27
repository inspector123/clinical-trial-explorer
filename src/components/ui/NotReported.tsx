import styles from './ui.module.css';

/** Marks a value the record leaves out, in words, so a gap is never mistaken for "none". */
export function NotReported() {
  return <span className={styles.notReported}>Not reported</span>;
}
