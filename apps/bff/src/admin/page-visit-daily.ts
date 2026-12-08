import type { PageVisitDailyPoint } from '@bhavano/types';

/** How many sessions the Page visits daily trend reads. Each is three small columns, so this is cheap; past it the trend
 * drops the oldest days rather than show a partial day as if it were a quiet one. */
export const PAGE_VISIT_DAILY_SCAN_CAP = 50_000;

/** The longest trend drawn. A wider range shows its most recent days. */
export const PAGE_VISIT_DAILY_MAX_DAYS = 180;

const DAY_MS = 24 * 60 * 60 * 1000;

/** `YYYY-MM-DD` for the calendar day `at` falls on in `timeZone`. */
export function dayIn(at: Date, timeZone: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
}

function nextDay(day: string): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);
}

/**
 * Sessions per day, for the Page visits trend (B2 in docs/plans/admin-page-visits-v2-and-dark-theme.md).
 *
 * `rows` are the matching sessions, newest activity first (as scanned), each with its activity time (lastActivityAt,
 * falling back to createdAt: the same instant the date filter tests). Every day from `from` to `to` is present, zero
 * when nothing happened, so a gap reads as a quiet day rather than vanishing. When `capped`, the scan stopped before
 * the oldest sessions: the oldest day it reached is partial, so the trend starts the day after it.
 */
export function dailyVisitCounts(
  rows: { at: Date; userId: string | null }[],
  opts: { from?: string; to?: string; timeZone: string; capped: boolean },
): PageVisitDailyPoint[] {
  const counts = new Map<string, { sessions: number; loggedIn: number }>();
  for (const row of rows) {
    const day = dayIn(row.at, opts.timeZone);
    const c = counts.get(day) ?? { sessions: 0, loggedIn: 0 };
    c.sessions += 1;
    if (row.userId) c.loggedIn += 1;
    counts.set(day, c);
  }
  if (rows.length === 0 && !(opts.from && opts.to)) return [];

  const seen = [...counts.keys()].sort();
  let first = opts.from ? dayIn(new Date(opts.from), opts.timeZone) : seen[0];
  const last = opts.to ? dayIn(new Date(opts.to), opts.timeZone) : seen[seen.length - 1];
  if (opts.capped && seen.length > 0) {
    const afterOldestSeen = nextDay(seen[0]);
    if (afterOldestSeen > first) first = afterOldestSeen;
  }
  if (!first || !last || first > last) return [];

  const days: string[] = [];
  for (let d = first; d <= last; d = nextDay(d)) days.push(d);
  return days.slice(-PAGE_VISIT_DAILY_MAX_DAYS).map((day) => ({ day, ...(counts.get(day) ?? { sessions: 0, loggedIn: 0 }) }));
}
