import type { Channel } from '@bhavano/types/channels';
import type { PrismaService } from '../prisma/prisma.service';
import { resolveRange } from './ads-and-sales.report';
import { buildChannels, channelOf, type ChannelsData, type Origin } from './channels.report';
import { ChannelsService } from './channels.service';

const TODAY = '2026-12-22';
const origin = (source: string | null, medium: string | null = null, rest: Partial<Origin> = {}): Origin => ({
  source,
  medium,
  adClick: false,
  metaCampaign: false,
  app: false,
  ...rest,
});

describe('channelOf', () => {
  it.each<[Channel, Origin]>([
    ['google_ads', origin('google', 'cpc')],
    ['google_ads', origin('www.google.com', 'referral', { adClick: true })],
    ['meta_ads', origin('facebook', 'paid_social', { adClick: true, metaCampaign: true })],
    ['app', origin(null, null, { app: true })],
    ['app', origin('google-play', 'organic')],
    ['app', origin('bhavano_web', 'play_icon')],
    ['search', origin('www.google.com', 'referral')],
    ['search', origin('www.google.co.in', 'referral')],
    ['search', origin('com.google.android.googlequicksearchbox', 'referral')],
    ['search', origin('www.bing.com', 'referral')],
    ['ai', origin('chatgpt.com')],
    ['ai', origin('gemini.google.com', 'referral')],
    ['social', origin('m.facebook.com', 'referral')],
    ['social', origin('app_share', 'share')],
    ['direct', origin(null)],
    ['direct', origin('accounts.google.com', 'referral')],
    ['direct', origin('(not set)', '(not set)')],
    ['other', origin('com.google.android.gm', 'referral')],
    ['other', origin('mail.google.com', 'referral')],
    ['other', origin('notfacebook.com', 'referral')],
    ['other', origin('producthunt')],
  ])('%s from %j', (channel, o) => expect(channelOf(o)).toBe(channel));
});

const row = (day: string, channel: Channel, count = 1) => ({ day, channel, count });
const NONE: ChannelsData = { visits: [], signups: [], listings: [], sales: [] };
const report = (data: Partial<ChannelsData>, q: Parameters<typeof resolveRange>[0]) => buildChannels({ ...NONE, ...data }, resolveRange(q, TODAY));

describe('buildChannels', () => {
  const visits = [
    { ...row('2026-12-01', 'google_ads', 10), abroad: false },
    { ...row('2026-12-08', 'search', 4), abroad: false },
    { ...row('2026-12-08', 'direct', 90), abroad: true },
  ];
  const sales = [
    { ...row('2026-12-01', 'google_ads', 2), amount: 500 },
    { ...row('2026-12-22', 'direct'), amount: 50 },
    { ...row('2026-11-20', 'app'), amount: 70 },
  ];

  it('adds up to the total in every measure, and in every week', () => {
    const r = report({ visits, sales, signups: [row('2026-12-02', 'search', 3)], listings: [row('2026-12-02', 'google_ads', 5)] }, { from: '2026-12-01', bucket: 'week' });
    expect(r.totals).toEqual({ visits: 14, signups: 3, listings: 5, payments: 3, sales: 550 });
    for (const m of ['visits', 'signups', 'listings', 'payments', 'sales'] as const) {
      expect(r.rows.reduce((s, x) => s + (x[m] ?? 0), 0)).toBe(r.totals[m]);
      expect(r.points.flatMap((p) => p.values[m]).reduce<number>((s, v) => s + (v ?? 0), 0)).toBe(r.totals[m]);
    }
    expect(r.points.map((p) => p.start)).toEqual(['2026-12-01', '2026-12-07', '2026-12-14', '2026-12-21']);
    expect(r.points[3].partial).toBe(true);
  });

  it('leaves visits from abroad out, but says how many', () => {
    const r = report({ visits }, { from: '2026-12-01' });
    expect(r.visitsAbroad).toBe(90);
    expect(r.rows.map((x) => x.channel)).toEqual(['google_ads', 'search']);
  });

  it('keeps a channel that only had something in the earlier period, and leaves today out of the comparison', () => {
    const r = report({ sales }, { from: '2026-12-01' });
    expect(r.rows.map((x) => x.channel)).toEqual(['google_ads', 'app', 'direct']);
    expect(r.rows[1].compared?.previous.sales).toBe(70);
    expect(r.rows[2]).toMatchObject({ sales: 50, compared: { current: { sales: 0 } } });
  });

  it('shows visits as unknown before they were tracked, never as 0', () => {
    const r = report({ visits: [{ ...row('2026-09-20', 'search', 7), abroad: false }, { ...row('2026-08-20', 'search', 99), abroad: false }], signups: [row('2026-08-02', 'search')] }, { from: '2026-08-01', to: '2026-10-31', bucket: 'month' });
    expect(r.points.map((p) => p.values.visits)).toEqual([[null], [7], [0]]);
    expect(r.visitsFrom).toBe('2026-09-17');
    expect(r.totals.visits).toBe(7);
    const later = report({ signups: [row('2026-10-02', 'search')] }, { from: '2026-10-01', to: '2026-10-31' });
    expect(later.rows[0].compared?.previous.visits).toBeNull();
  });
});

it('reads all four, turning ad clicks abroad into ordinary visits and paise into rupees', async () => {
  const base = { day: '2026-12-02', source: 'google', medium: 'cpc', adClick: true, metaCampaign: false, app: false, count: 2n };
  const $queryRaw = jest
    .fn()
    .mockResolvedValueOnce([
      { ...base, abroad: true },
      { ...base, source: null, medium: null, adClick: false, abroad: true },
    ])
    .mockResolvedValueOnce([base])
    .mockResolvedValueOnce([base])
    .mockResolvedValueOnce([{ ...base, amount: 9900n }]);
  const service = new ChannelsService({ $queryRaw } as unknown as PrismaService);
  const r = await service.report({ from: '2026-12-01', to: '2026-12-10', compare: 'off' }, new Date('2026-12-22T06:00:00Z'));
  expect(r.totals).toEqual({ visits: 2, signups: 2, listings: 2, payments: 2, sales: 99 });
  expect(r.visitsAbroad).toBe(2);
});
