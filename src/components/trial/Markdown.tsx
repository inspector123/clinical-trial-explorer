import ReactMarkdown, { type Components } from 'react-markdown';
import styles from './trial.module.css';

/**
 * The registry's long text is CommonMark with escapes such as "\>" and
 * nested lists. It renders at build time in a server component, so it adds
 * no JavaScript to the page. Raw HTML is dropped and react-markdown removes
 * javascript: links. Headings start at h3, below the section's h2, and
 * links to other sites carry rel="nofollow".
 */
const COMPONENTS: Components = {
  h1: 'h3',
  h2: 'h3',
  h3: 'h4',
  h4: 'h5',
  h5: 'h6',
  a: ({ href, title, children }) => (
    <a href={href} title={title} rel="nofollow noopener">
      {children}
    </a>
  ),
};

export function Markdown({ text }: { text: string }) {
  return (
    <div className={styles.markdown}>
      <ReactMarkdown components={COMPONENTS} skipHtml>
        {text}
      </ReactMarkdown>
    </div>
  );
}
