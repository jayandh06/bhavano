import {
  NOT_SENT_CHANNEL,
  NOTIFICATION_CATEGORIES,
  isDuplicateMarker,
  notificationKindInfo,
  type NotificationCategory,
  type NotificationCounts,
  type NotificationOverviewDto,
} from '@bhavano/types/notificationLog';

export interface NotificationLogRow {
  kind: string;
  channel: string;
  sentAt: Date;
  /** Null when the recipient was never recorded. */
  userId: string | null;
  status: string | null;
}

const TOP_RECIPIENTS = 10;

type ChannelCount = 'email' | 'whatsapp' | 'push' | 'sms' | 'inApp';
const CHANNEL_FIELD = new Map<string, ChannelCount>([
  ['email', 'email'],
  ['whatsapp', 'whatsapp'],
  ['push', 'push'],
  ['sms', 'sms'],
  ['in_app', 'inApp'],
]);

function emptyCounts(): NotificationCounts {
  return {
    total: 0,
    email: 0,
    whatsapp: 0,
    push: 0,
    sms: 0,
    inApp: 0,
    read: 0,
    trackable: 0,
    failed: 0,
    notSent: 0,
  };
}

function add(counts: NotificationCounts, row: NotificationLogRow): void {
  if (row.channel === NOT_SENT_CHANNEL) {
    counts.notSent += 1;
    return;
  }
  counts.total += 1;
  const field = CHANNEL_FIELD.get(row.channel);
  if (field) counts[field] += 1;
  if (field === 'whatsapp' || field === 'inApp') {
    counts.trackable += 1;
    if (row.status === 'read') counts.read += 1;
  }
  if (row.status === 'failed') counts.failed += 1;
}

function entryOf<K, V>(map: Map<K, V>, key: K, make: () => V): V {
  let value = map.get(key);
  if (value === undefined) {
    value = make();
    map.set(key, value);
  }
  return value;
}

/** Fills the gaps between the first and last day, so a trend shows a quiet day as zero instead of leaving it out. */
function everyDayBetween(sorted: string[]): string[] {
  if (sorted.length === 0) return [];
  const days: string[] = [];
  const last = sorted[sorted.length - 1];
  for (
    const d = new Date(`${sorted[0]}T00:00:00Z`);
    ;
    d.setUTCDate(d.getUTCDate() + 1)
  ) {
    const day = d.toISOString().slice(0, 10);
    days.push(day);
    if (day >= last) return days;
  }
}

/** Counts log rows per category, kind, day and person. `categories` covers every row; the rest only the rows the filters match.
 * `recipients` still needs the people's names, which the caller looks up. */
export function buildNotificationOverview(
  allRows: NotificationLogRow[],
  filters: { category?: NotificationCategory; kind?: string },
  dayOf: (at: Date) => string,
): Omit<NotificationOverviewDto, 'topRecipients'> & {
  recipients: { userId: string; total: number; promotions: number }[];
} {
  const totals = emptyCounts();
  const byCategory = new Map<
    NotificationCategory,
    NotificationCounts & { perDay: Map<string, number> }
  >();
  const byKind = new Map<string, NotificationCounts & { last: Date }>();
  const byDay = new Map<string, NotificationCounts>();
  const byUser = new Map<string, { total: number; promotions: number }>();
  const dates = new Set<string>();

  for (const row of allRows) {
    if (isDuplicateMarker(row)) continue;
    const { category } = notificationKindInfo(row.kind);
    const day = dayOf(row.sentAt);
    const sent = row.channel !== NOT_SENT_CHANNEL;
    dates.add(day);

    const cat = entryOf(byCategory, category, () => ({
      ...emptyCounts(),
      perDay: new Map<string, number>(),
    }));
    add(cat, row);
    if (sent) cat.perDay.set(day, (cat.perDay.get(day) ?? 0) + 1);

    if (filters.category && category !== filters.category) continue;
    if (filters.kind && row.kind !== filters.kind) continue;

    add(totals, row);
    add(entryOf(byDay, day, emptyCounts), row);
    const kind = entryOf(byKind, row.kind, () => ({
      ...emptyCounts(),
      last: row.sentAt,
    }));
    add(kind, row);
    if (row.sentAt > kind.last) kind.last = row.sentAt;
    if (sent && row.userId) {
      const user = entryOf(byUser, row.userId, () => ({
        total: 0,
        promotions: 0,
      }));
      user.total += 1;
      if (category === 'promotion') user.promotions += 1;
    }
  }

  const sortedDates = everyDayBetween([...dates].sort());
  return {
    dates: sortedDates,
    categories: NOTIFICATION_CATEGORIES.map(({ id }) => {
      const { perDay, ...counts } = byCategory.get(id) ?? {
        ...emptyCounts(),
        perDay: new Map<string, number>(),
      };
      return {
        category: id,
        ...counts,
        daily: sortedDates.map((d) => perDay.get(d) ?? 0),
      };
    }),
    totals,
    people: byUser.size,
    kinds: [...byKind.entries()]
      .map(([kind, { last, ...counts }]) => ({
        kind,
        ...counts,
        lastAt: last.toISOString(),
      }))
      .sort(
        (a, b) =>
          b.total - a.total ||
          b.notSent - a.notSent ||
          a.kind.localeCompare(b.kind),
      ),
    days: [...byDay.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, counts]) => ({ date, ...counts })),
    recipients: [...byUser.entries()]
      .map(([userId, counts]) => ({ userId, ...counts }))
      .sort((a, b) => b.total - a.total || a.userId.localeCompare(b.userId))
      .slice(0, TOP_RECIPIENTS),
  };
}
