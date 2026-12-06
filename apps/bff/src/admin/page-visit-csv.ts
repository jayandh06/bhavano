import type { PageVisitDto } from '@bhavano/types';

/** The most rows one export writes (B7 in docs/plans/admin-page-visits-v2-and-dark-theme.md). Past it the file holds the
 * newest rows in the chosen sort and its name says it was cut short. */
export const PAGE_VISIT_EXPORT_CAP = 50_000;

/** Rows read and written per round trip while exporting. */
export const PAGE_VISIT_EXPORT_CHUNK = 1_000;

/**
 * The export's columns. **No email, phone, IP or name** (owner, 2026-12-05): the file leaves the system, so it carries
 * an opaque account id rather than anything that identifies a person. Location is the IP's city, region and country,
 * never the address itself. Add a column here and in `pageVisitCsvRow` together.
 */
export const PAGE_VISIT_CSV_HEADER = [
  'session_id',
  'started',
  'last_active',
  'logged_in',
  'account_id',
  'accounts_in_session',
  'pages',
  'device',
  'os',
  'source',
  'medium',
  'utm_campaign',
  'campaign',
  'ad_group',
  'gclid',
  'landing_path',
  'city',
  'region',
  'country',
  'js_confirmed',
  'highlights',
] as const;

/**
 * One CSV cell. Quoted when it holds a comma, quote or line break (RFC 4180). A value starting with `=`, `+`, `-`, `@`,
 * tab or carriage return gets a leading apostrophe: landing paths and UTM values come from visitors' URLs, and a
 * spreadsheet would otherwise run `=HYPERLINK(...)` or similar as a formula when the file is opened.
 */
export function csvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  let text = typeof value === 'boolean' ? (value ? 'yes' : 'no') : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function csvLine(cells: (string | number | boolean | null | undefined)[]): string {
  return `${cells.map(csvCell).join(',')}\r\n`;
}

/** `2026-12-05 18:15:02` in the market's time zone: what a spreadsheet reads as a date and time. */
export function marketDateTime(iso: string, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
}

/** The row highlights as words, `;`-separated, in the same terms as the admin's badges. */
function highlightWords(v: PageVisitDto): string {
  const h = v.highlights;
  if (!h) return '';
  const words: string[] = [];
  if (h.activePurchase) words.push('active purchase');
  if (h.purchased) words.push(h.purchasedInSession ? 'paid in this visit' : 'paid in another visit');
  if (h.featured) words.push(h.featured === 'active' ? 'featured now' : 'featured (ended)');
  if (h.ad) words.push(h.ad === 'live' ? 'ad live' : 'ad in pipeline');
  if (h.requirement) words.push(h.requirement === 'open' ? 'requirement open' : 'requirement (ended)');
  return words.join('; ');
}

/** One session as a CSV line, in `PAGE_VISIT_CSV_HEADER` order. Reads nothing personal from the DTO (see the header). */
export function pageVisitCsvRow(v: PageVisitDto, timeZone: string): string {
  const accounts = new Set([...(v.userId ? [v.userId] : []), ...v.sessionLogins.map((l) => l.userId)]);
  return csvLine([
    v.sessionId,
    marketDateTime(v.createdAt, timeZone),
    marketDateTime(v.lastActivityAt ?? v.createdAt, timeZone),
    accounts.size > 0,
    v.userId,
    accounts.size,
    v.pageViewCount,
    v.deviceType,
    v.os,
    v.source,
    v.medium,
    v.campaign,
    v.campaignName ?? v.campaignId,
    v.adGroupName ?? v.adGroupId,
    v.gclid,
    v.landingPath,
    v.ipCity,
    v.ipRegion,
    v.ipCountry,
    v.jsConfirmedAt !== null,
    highlightWords(v),
  ]);
}
