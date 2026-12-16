import PAGE_DATES from '../../../../scripts/page-dates.json';

/**
 * Last content change of a public page. The dates live in scripts/page-dates.json, the same file that sets
 * the sitemap's lastmod, so the page markup and the sitemap always agree. "/team/*" covers every team page.
 */
export function pageModified(path: string, dates: Record<string, string> = PAGE_DATES): string | undefined {
  return dates[path] ?? (path.startsWith('/team/') ? dates['/team/*'] : undefined);
}

/** "2026-12-04" as "December 4, 2026", the same on the server and in every time zone. */
export function longDate(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  });
}
