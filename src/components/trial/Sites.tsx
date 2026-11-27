import type { TrialDetail } from '@shared/contract';
import { Icon } from '@/components/ui/Icon';
import { SiteStatusLabel } from '@/components/ui/SiteStatusLabel';
import { formatCount } from '@/lib/format';
import styles from './trial.module.css';

/** The country table lists this many countries and adds the rest up in one row. */
const COUNTRIES_SHOWN = 8;

/**
 * Where the study runs. Fred Hutch sites are listed by name with their
 * status; the other sites are counted by country, because some trials list
 * more than a thousand. Contact details are not copied from the registry, so
 * the section points to the official record for them.
 */
export function Sites({ trial, statusLabels }: { trial: TrialDetail; statusLabels: Record<string, string> }) {
  const otherSites = trial.siteCount - trial.fredHutchSites.length;
  const shown = trial.sitesByCountry.slice(0, COUNTRIES_SHOWN);
  const rest = trial.sitesByCountry.slice(COUNTRIES_SHOWN);
  const restCount = rest.reduce((sum, country) => sum + country.siteCount, 0);

  return (
    <>
      <h3>{trial.fredHutchSites.length === 1 ? 'Fred Hutch site' : 'Fred Hutch sites'}</h3>
      <ul role="list" className={styles.sites}>
        {trial.fredHutchSites.map((site, index) => (
          <li key={`${index}-${site.facility}`} className={styles.site}>
            <span className={styles.facility}>{site.facility}</span>
            <span className={styles.place}>{[site.city, site.state].filter(Boolean).join(', ')}</span>
            <SiteStatusLabel status={site.status} labels={statusLabels} />
          </li>
        ))}
      </ul>

      {otherSites === 0 ? (
        <p>The study runs only at Fred Hutch.</p>
      ) : (
        <>
          <h3>Other sites</h3>
          <p>
            The study also runs at {formatCount(otherSites, 'other site', 'other sites')}
            {trial.countryCount > 1 && <>, in {formatCount(trial.countryCount, 'country', 'countries')} in all</>}.
          </p>
          <table className={styles.table}>
            <caption>Sites by country, Fred Hutch included</caption>
            <thead>
              <tr>
                <th scope="col">Country</th>
                <th scope="col">Sites</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((country) => (
                <tr key={country.country}>
                  <th scope="row">{country.country}</th>
                  <td>{country.siteCount}</td>
                </tr>
              ))}
              {rest.length > 0 && (
                <tr>
                  <th scope="row">{formatCount(rest.length, 'other country', 'other countries')}</th>
                  <td>{restCount}</td>
                </tr>
              )}
            </tbody>
          </table>
        </>
      )}

      <p className={styles.contact}>
        <a href={trial.registryUrl} className={styles.contactLink}>
          Contact details for this study are on its ClinicalTrials.gov record
          <Icon name="external" />
        </a>
      </p>
      <p className={styles.note}>
        This site does not copy the names, phone numbers or email addresses of study staff, because they change often and
        the registry is the place where they are kept up to date.
      </p>
    </>
  );
}
