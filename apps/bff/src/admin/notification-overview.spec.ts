import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { notificationKindInfo } from '@bhavano/types/notificationLog';
import {
  buildNotificationOverview,
  type NotificationLogRow,
} from './notification-overview';

const dayOf = (at: Date) => at.toISOString().slice(0, 10);
const row = (over: Partial<NotificationLogRow>): NotificationLogRow => ({
  kind: 'welcome',
  channel: 'email',
  sentAt: new Date('2026-12-01T10:00:00Z'),
  userId: 'u1',
  status: null,
  ...over,
});

describe('buildNotificationOverview', () => {
  it('counts a staged follow-up once: its marker row is not a second message', () => {
    const result = buildNotificationOverview(
      [
        row({ kind: 'boost_promo', channel: 'in_app' }),
        row({ kind: 'boost_followup_1d', channel: 'in_app' }),
      ],
      {},
      dayOf,
    );
    expect(result.totals.total).toBe(1);
    expect(result.kinds.map((k) => k.kind)).toEqual(['boost_promo']);
  });

  it('keeps sends that were held back out of the message counts', () => {
    const result = buildNotificationOverview(
      [row({ kind: 'boost_followup_4h', channel: 'skipped' })],
      {},
      dayOf,
    );
    expect(result.totals).toMatchObject({ total: 0, notSent: 1 });
    expect(result.people).toBe(0);
  });

  it('keeps every category count when one category is picked, and narrows the rest', () => {
    const result = buildNotificationOverview(
      [
        row({}),
        row({ kind: 'boost_promo', userId: 'u2' }),
        row({ kind: 'liked', channel: 'push' }),
      ],
      { category: 'promotion' },
      dayOf,
    );
    const total = (id: string) =>
      result.categories.find((c) => c.category === id)?.total;
    expect([
      total('welcome'),
      total('promotion'),
      total('activity'),
      total('purchase'),
    ]).toEqual([1, 1, 1, 0]);
    expect(result.totals.total).toBe(1);
    expect(result.recipients).toEqual([
      { userId: 'u2', total: 1, promotions: 1 },
    ]);
  });

  it('shows a quiet day as zero in the daily trend', () => {
    const result = buildNotificationOverview(
      [row({}), row({ sentAt: new Date('2026-12-03T10:00:00Z') })],
      {},
      dayOf,
    );
    expect(result.dates).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(
      result.categories.find((c) => c.category === 'welcome')?.daily,
    ).toEqual([1, 0, 1]);
  });

  it('counts SMS and failed WhatsApp sends, and only tracks reading where the channel reports it', () => {
    const result = buildNotificationOverview(
      [
        row({ kind: 'new_message', channel: 'sms' }),
        row({ kind: 'new_message', channel: 'whatsapp', status: 'failed' }),
        row({ kind: 'new_message', channel: 'whatsapp', status: 'read' }),
      ],
      {},
      dayOf,
    );
    expect(result.totals).toMatchObject({
      total: 3,
      sms: 1,
      whatsapp: 2,
      failed: 1,
      read: 1,
      trackable: 2,
    });
  });
});

describe('notificationKindInfo', () => {
  it('groups stage kinds whatever number the admin configured', () => {
    expect(notificationKindInfo('featured_expiry_3d')).toMatchObject({
      category: 'reminder',
      label: 'Featured ends in 3 days',
    });
    expect(notificationKindInfo('featured_expiry_1d').label).toBe(
      'Featured ends in 1 day',
    );
    expect(notificationKindInfo('boost_followup_4h').category).toBe(
      'promotion',
    );
  });

  it('puts an unknown kind under Other with a readable name', () => {
    expect(notificationKindInfo('some_new_kind')).toMatchObject({
      category: 'other',
      label: 'Some new kind',
    });
    expect(notificationKindInfo('constructor').category).toBe('other');
  });

  // A kind nobody added to KIND_INFO would silently land under Other. This reads the literals the BFF writes to either log table.
  it('knows every kind the BFF logs by name', () => {
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return files(path);
        return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
      });
    const kinds = new Set<string>();
    for (const file of files(join(__dirname, '..'))) {
      const source = readFileSync(file, 'utf8');
      for (const m of source.matchAll(
        /otificationLog\s*\.create(?:Many)?\(\{[\s\S]{0,200}?kind: '([a-z0-9_]+)'/g,
      ))
        kinds.add(m[1]);
      for (const m of source.matchAll(
        /(?:REMINDER|DIGEST|POSTED|NOTIFICATION|REQUEST|ENDED|MOBILE)_KIND = '([a-z0-9_]+)'/g,
      ))
        kinds.add(m[1]);
      for (const m of source.matchAll(
        /notifyUserPurchaseActivated\([^,]+, '([a-z0-9_]+)'/g,
      ))
        kinds.add(m[1]);
    }
    expect(kinds.size).toBeGreaterThan(15);
    expect(
      [...kinds].filter(
        (kind) => notificationKindInfo(kind).category === 'other',
      ),
    ).toEqual([]);
  });
});
