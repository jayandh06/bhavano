/**
 * The same-length window just before `from`..`to` (B8 in docs/plans/admin-page-visits-v2-and-dark-theme.md), for the
 * Page visits summary's "vs previous period" figures. Both bounds are inclusive instants, as the admin sends them
 * (`…T00:00:00+05:30` to `…T23:59:59.999+05:30`), so a 7-day range compares with the 7 whole days before it.
 * Null without both bounds: an open-ended range has no "before" of the same length.
 */
export function previousPeriod(from: string | undefined, to: string | undefined): { from: string; to: string } | null {
  if (!from || !to) return null;
  const start = Date.parse(from);
  const end = Date.parse(to);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  const span = end - start + 1;
  return { from: new Date(start - span).toISOString(), to: new Date(start - 1).toISOString() };
}
