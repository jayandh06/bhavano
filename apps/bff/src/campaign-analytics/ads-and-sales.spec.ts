import type { GoogleAdsSpendProvider } from '../ads/google-ads-spend.provider';
import type { PrismaService } from '../prisma/prisma.service';
import { bucketStart, buildReport, chartCampaigns, dailyRows, resolveRange, weekdayOf, yearStart, type DailySales, type ReportData } from './ads-and-sales.report';
import { AdsAndSalesService, postsSql, refundsSql, salesSql } from './ads-and-sales.service';

const TODAY = '2026-12-22'; // a Tuesday
const spendRow = (day: string, campaignId: string, spend: number, clicks = 1) => ({ day, campaignId, campaignName: `C${campaignId}`, spend, clicks, impressions: clicks * 10 });
const sale = (day: string, campaignId: string | null, amount: number, currency = 'INR', split: Partial<DailySales> = {}): DailySales => ({
  day,
  hour: 12,
  campaignId,
  currency,
  amount,
  payments: 1,
  type: 'fee',
  source: 'direct',
  platform: 'web_or_unknown',
  buyer: 'new',
  ...split,
});
const NONE: ReportData = { spend: [], sales: [], refunds: [], signups: [], posts: [], hourly: [], devices: [], conversions: [] };

const optionsFor = (data: Partial<ReportData>, q: Parameters<typeof resolveRange>[0], campaignIds: string[], today = TODAY) =>
  ({ range: resolveRange(q, today), campaignIds, currency: 'INR', spendStatus: data.spend === null ? 'unavailable' : 'ok', nameFor: () => undefined }) as const;
const report = (data: Partial<ReportData>, q: Parameters<typeof resolveRange>[0] = {}, campaignIds: string[] = [], today = TODAY) =>
  buildReport({ ...NONE, ...data }, optionsFor(data, q, campaignIds, today));

describe('calendar', () => {
  it('starts weeks on Monday and months on the 1st', () => {
    expect(weekdayOf('2026-12-21')).toBe(1);
    expect(weekdayOf('2026-12-20')).toBe(7);
    expect(bucketStart('2026-12-20', 'week')).toBe('2026-12-14');
    expect(bucketStart('2027-01-01', 'week')).toBe('2026-12-28');
    expect(bucketStart('2026-12-20', 'month')).toBe('2026-12-01');
  });

  it('knows the calendar and the April year', () => {
    expect(yearStart('2027-02-10', 1)).toBe('2027-01-01');
    expect(yearStart('2027-02-10', 4)).toBe('2026-04-01');
    expect(yearStart('2027-04-01', 4)).toBe('2027-04-01');
  });
});

describe('resolveRange', () => {
  it('compares whole days only, with an equal number before', () => {
    expect(resolveRange({ from: '2026-12-01' }, TODAY).compare).toEqual({ from: '2026-12-01', to: '2026-12-21', previousFrom: '2026-11-10', previousTo: '2026-11-30' });
    expect(resolveRange({ from: '2026-11-01', to: '2026-11-30' }, TODAY).compare).toMatchObject({ to: '2026-11-30', previousFrom: '2026-10-02' });
  });

  it('has nothing to compare for today alone, for all time, or when switched off', () => {
    expect(resolveRange({ from: TODAY, to: TODAY }, TODAY).compare).toBeNull();
    expect(resolveRange({}, TODAY).compare).toBeNull();
    expect(resolveRange({ from: '2026-12-01', compare: 'off' }, TODAY).compare).toBeNull();
  });

  it('never reaches past today or before there was anything to count, and survives swapped dates', () => {
    expect(resolveRange({ from: '2026-01-01', to: '2027-05-01' }, TODAY)).toMatchObject({ from: '2026-07-01', to: TODAY, bucket: 'month' });
    expect(resolveRange({ from: '2026-12-10', to: '2026-12-01' }, TODAY)).toMatchObject({ from: '2026-12-01', to: '2026-12-01' });
  });
});

describe('buildReport', () => {
  it('shows every day, with zero where nothing happened, and marks today', () => {
    const r = report({ spend: [spendRow('2026-12-20', '1', 100)], sales: [sale('2026-12-22', null, 50)] }, { from: '2026-12-20' });
    expect(r.points.map((p) => [p.start, p.spend, p.sales, p.partial])).toEqual([
      ['2026-12-20', 100, 0, false],
      ['2026-12-21', 0, 0, false],
      ['2026-12-22', 0, 50, true],
    ]);
  });

  it('cuts weeks and months to the period, and they add up to the total', () => {
    const data = { spend: [spendRow('2026-11-29', '1', 1), spendRow('2026-11-30', '1', 2), spendRow('2026-12-01', '1', 4)] };
    const q = { from: '2026-11-28', to: '2026-12-02' };
    expect(report(data, { ...q, bucket: 'week' }).points.map((p) => [p.start, p.end, p.spend])).toEqual([
      ['2026-11-28', '2026-11-29', 1],
      ['2026-11-30', '2026-12-02', 6],
    ]);
    expect(report(data, { ...q, bucket: 'month' }).points.map((p) => p.spend)).toEqual([3, 4]);
    expect(report(data, q).totals.spend).toBe(7);
  });

  it('averages weekdays by how many there were, leaving today out', () => {
    const r = report(
      { spend: [spendRow('2026-12-08', '1', 10), spendRow('2026-12-15', '1', 30), spendRow(TODAY, '1', 900)] },
      { from: '2026-12-08' },
    );
    expect(r.weekdays[1]).toMatchObject({ weekday: 2, days: 2, avgSpend: 20 });
    expect(r.weekdays[0]).toMatchObject({ weekday: 1, days: 2, avgSpend: 0 });
  });

  it('does not average in the weeks before the first ad ran', () => {
    const r = report({ spend: [spendRow('2026-12-15', '1', 30)] }, {});
    expect(r.weekdays[1]).toMatchObject({ days: 1, avgSpend: 30 });
  });

  it('runs the yearly total from the start of the year, not of the period', () => {
    const r = report({ spend: [spendRow('2026-10-01', '1', 5), spendRow('2026-12-20', '1', 7)], sales: [sale('2026-09-01', null, 3)] }, { from: '2026-12-15' });
    expect(r.totals.spend).toBe(7);
    expect(r.yearToDate.from).toBe('2026-07-01');
    expect(r.yearToDate.points.at(-1)).toEqual({ day: TODAY, spend: 12, sales: 3 });
  });

  it('counts only the chosen campaigns, and only sales credited to them', () => {
    const data = {
      spend: [spendRow('2026-12-20', '1', 100), spendRow('2026-12-20', '2', 40)],
      sales: [sale('2026-12-20', '1', 30), sale('2026-12-20', '2', 20), sale('2026-12-20', null, 10)],
    };
    expect(report(data, { from: '2026-12-20' }).totals).toMatchObject({ spend: 140, sales: 60, payments: 3 });
    const one = report(data, { from: '2026-12-20' }, ['2']);
    expect(one.totals).toMatchObject({ spend: 40, sales: 20, payments: 1 });
    expect(one.campaigns.map((c) => c.id)).toEqual(['2']);
    expect(one.campaignOptions.map((c) => c.id)).toEqual(['1', '2']);
  });

  it('gives sales without a campaign their own row, so the rows add up', () => {
    const r = report({ spend: [spendRow('2026-12-20', '1', 100)], sales: [sale('2026-12-20', '1', 30), sale('2026-12-20', null, 10)] }, { from: '2026-12-20' });
    expect(r.campaigns.map((c) => [c.id, c.spend, c.sales])).toEqual([['1', 100, 30], [null, null, 10]]);
  });

  it('never adds another currency in', () => {
    const r = report({ sales: [sale('2026-12-20', null, 100), sale('2026-12-20', null, 9, 'USD')] }, { from: '2026-12-20' });
    expect(r.totals.sales).toBe(100);
    expect(r.otherCurrencies).toEqual([{ currency: 'USD', payments: 1, amount: 9 }]);
  });

  it('says spend is unknown, never zero, when Google did not answer', () => {
    const r = report({ spend: null, sales: [sale('2026-12-20', '1', 30)] }, { from: '2026-12-20' });
    expect(r.totals).toMatchObject({ spend: null, clicks: null, sales: 30 });
    expect(r.points[0]).toMatchObject({ spend: null, spendByCampaign: [] });
    expect(r.weekdays[6].avgSpend).toBeNull();
    expect(r.yearToDate.points.at(-1)?.spend).toBeNull();
    expect(r.campaigns[0]).toMatchObject({ id: '1', spend: null });
  });

  it('puts campaigns past the fifth under Other, and the parts add up to the bar', () => {
    const spend = ['1', '2', '3', '4', '5', '6', '7'].map((id, i) => spendRow('2026-12-20', id, 70 - i * 10));
    const r = report({ spend }, { from: '2026-12-20', to: '2026-12-20' });
    expect(r.points[0].spendByCampaign).toEqual([70, 60, 50, 40, 30, 30]);
    expect(r.points[0].spend).toBe(280);
  });
});

describe('refunds', () => {
  const refund = (day: string, campaignId: string | null, amount: number, currency = 'INR') => ({ day, campaignId, currency, amount });

  it('counts a refund on its own day and leaves the sale on the day it was paid', () => {
    const data = { sales: [sale('2026-12-10', '1', 100)], refunds: [refund('2026-12-20', '1', 40), refund('2026-12-20', null, 5), refund('2026-12-20', '1', 9, 'USD')] };
    const r = report(data, { from: '2026-12-01', bucket: 'week' });
    expect([r.totals.sales, r.totals.refunds]).toEqual([100, 45]);
    expect(r.points.map((p) => [p.start, p.sales, p.refunds]).filter(([, s, f]) => s || f)).toEqual([['2026-12-07', 100, 0], ['2026-12-14', 0, 45]]);
    expect(r.campaigns.map((c) => [c.id, c.sales, c.refunds])).toEqual([['1', 100, 40], [null, 0, 5]]);
    expect(report(data, { from: '2026-12-01' }, ['1']).totals.refunds).toBe(40);
  });
});

describe('forecast', () => {
  const data = { spend: [spendRow('2026-12-01', '1', 210), spendRow(TODAY, '1', 999), spendRow('2026-11-30', '1', 999)], sales: [sale('2026-12-20', null, 42)] };

  it('projects the month from its whole days, whatever the period, and leaves today out', () => {
    // 21 whole days of a 31-day month.
    expect(report(data, { from: '2026-12-20' }).forecast).toEqual({ monthEnd: '2026-12-31', days: 21, spend: 310, sales: 62 });
    expect(report({ ...data, spend: null }).forecast).toMatchObject({ spend: null, sales: 62 });
  });

  it('says nothing about a finished period or the first days of a month', () => {
    expect(report(data, { to: '2026-12-21' }).forecast).toBeNull();
    expect(report(data, {}, [], '2026-12-03').forecast).toBeNull();
    expect(report(data, {}, [], '2027-02-04').forecast).toMatchObject({ monthEnd: '2027-02-28', days: 3 });
  });
});

describe('dailyRows', () => {
  it('has a row per day and campaign that adds up to the page', () => {
    const data = {
      spend: [spendRow('2026-12-01', '1', 10), spendRow('2026-12-02', '1', 20), spendRow('2026-11-30', '1', 99)],
      sales: [sale('2026-12-02', '1', 5), sale('2026-12-02', null, 7)],
    };
    const rows = dailyRows({ ...NONE, ...data }, optionsFor(data, { from: '2026-12-01' }, []));
    expect(rows.map((r) => [r.day, r.id, r.spend, r.sales])).toEqual([['2026-12-01', '1', 10, 0], ['2026-12-02', '1', 20, 5], ['2026-12-02', null, null, 7]]);
  });
});

describe('sales split by type, source, platform and buyer', () => {
  const sales = [
    sale('2026-12-20', '1', 300, 'INR', { type: 'fee_and_featured', source: 'google_ads' }),
    sale('2026-12-21', null, 50, 'INR', { type: 'fee', source: 'direct', buyer: 'repeat' }),
    sale('2026-12-21', null, 100, 'INR', { type: 'plan', source: 'app_store', platform: 'ios' }),
    sale('2026-12-21', null, 9, 'USD', { type: 'extras', source: 'meta_ads', platform: 'android' }),
    sale('2026-12-18', null, 70, 'INR', { type: 'featured' }),
  ];

  it('adds up to total sales every way, per day too, without the other currency', () => {
    const r = report({ sales }, { from: '2026-12-20' });
    for (const split of Object.values(r.salesBy)) {
      expect(split.rows.reduce((s, row) => s + row.sales, 0)).toBe(r.totals.sales);
      expect(split.rows.reduce((s, row) => s + row.payments, 0)).toBe(r.totals.payments);
      expect(split.byPoint.map((values) => values.reduce((s, v) => s + v, 0))).toEqual(r.points.map((p) => p.sales));
    }
    expect(r.salesBy.source.rows.map((row) => [row.key, row.sales])).toEqual([['google_ads', 300], ['app_store', 100], ['direct', 50]]);
    expect(r.salesBy.buyer.rows.map((row) => [row.key, row.payments])).toEqual([['new', 2], ['repeat', 1]]);
  });

  it('keeps a group that sold only in the period before', () => {
    const { type } = report({ sales }, { from: '2026-12-20' }).salesBy;
    expect(type.rows.map((row) => row.key)).toEqual(['fee_and_featured', 'featured', 'fee', 'plan']);
    expect(type.rows[1]).toEqual({ key: 'featured', sales: 0, payments: 0, compared: { current: 0, previous: 70 } });
    expect(type.byPoint[0]).toEqual([300, 0, 0, 0]);
  });

  it('follows the campaign filter', () => {
    expect(report({ sales }, { from: '2026-12-20' }, ['1']).salesBy.source.rows.map((row) => row.key)).toEqual(['google_ads']);
  });
});

describe('hours, devices and conversions', () => {
  const tuesday = (hour: number, amount: number, day = '2026-12-15') => sale(day, '1', amount, 'INR', { hour });

  it('averages each hour by how many such days there were, leaving today out', () => {
    // 8 to 21 December: two of every weekday. Today is a Tuesday.
    const hourly = [{ campaignId: '1', weekday: 2, hour: 9, spend: 40 }, { campaignId: '2', weekday: 5, hour: 9, spend: 100 }];
    const { hours } = report({ spend: [spendRow('2026-12-08', '1', 1)], hourly, sales: [tuesday(9, 60), tuesday(9, 700, TODAY)] }, { from: '2026-12-08' });
    expect(hours.spend![1][9]).toBe(20);
    expect(hours.spend![4][9]).toBe(50);
    expect(hours.sales[1][9]).toBe(30);
    expect(hours.byHour[9]).toEqual({ hour: 9, avgSpend: 10, avgSales: 60 / 14, payments: 1 });
  });

  it('adds up devices, most spend first, and follows the campaign filter', () => {
    const device = (campaignId: string, name: string, spend: number) => ({ campaignId, device: name, spend, clicks: 1, impressions: 20 });
    const devices = [device('1', 'DESKTOP', 5), device('1', 'MOBILE', 4), device('2', 'MOBILE', 3)];
    expect(report({ devices }).devices?.map((d) => [d.device, d.spend, d.clicks])).toEqual([['MOBILE', 7, 2], ['DESKTOP', 5, 1]]);
    expect(report({ devices }, {}, ['2']).devices?.map((d) => d.device)).toEqual(['MOBILE']);
  });

  it("puts Google's count next to ours, without what it copied from Analytics", () => {
    const action = (actionId: string, name: string, category: string, all: number, value = 0) => ({ campaignId: '1', actionId, name, category, all, primary: 0, value });
    const conversions = [
      action('1', 'New registration', 'SIGNUP', 8),
      action('2', 'site (web) signup_complete', 'SIGNUP', 3),
      action('3', 'Boost purchase', 'PURCHASE', 2, 500),
    ];
    const r = report(
      { conversions, sales: [sale('2026-12-20', '1', 300), sale('2026-12-20', null, 50)], signups: [{ day: '2026-12-20', campaignId: '1', count: 9 }] },
      { from: '2026-12-20' },
    );
    expect(r.conversions?.compared).toEqual([
      { kind: 'signup', google: 8, ours: 9, googleValue: null, oursValue: null },
      { kind: 'post', google: 0, ours: 0, googleValue: null, oursValue: null },
      { kind: 'purchase', google: 2, ours: 1, googleValue: 500, oursValue: 300 },
    ]);
    expect(r.conversions?.rows.map((c) => [c.name, c.imported])).toEqual([['New registration', false], ['Boost purchase', false], ['site (web) signup_complete', true]]);
  });

  it('says each is unknown on its own, never zero', () => {
    const r = report({ hourly: null, devices: null, conversions: null, sales: [tuesday(9, 60)] }, { from: '2026-12-08' });
    expect([r.hours.spend, r.hours.byHour[9].avgSpend, r.devices, r.conversions]).toEqual([null, null, null, null]);
    expect(r.hours.byHour[9].payments).toBe(1);
  });
});

describe('listings by category', () => {
  const post = (day: string, category: ReportData['posts'][number]['category'], count: number, campaignId: string | null = null) => ({ day, category, count, campaignId });

  it('counts each category per week and per weekday, and the parts add up', () => {
    const posts = [post('2026-12-08', 'apartment', 4), post('2026-12-15', 'apartment', 2), post('2026-12-15', 'plot', 3), post(TODAY, 'plot', 9)];
    const { listings, weekdays } = report({ posts }, { from: '2026-12-08', bucket: 'week' });
    expect(listings.total).toBe(18);
    expect(listings.chartCategories.map((c) => c.category)).toEqual(['plot', 'apartment']);
    expect(listings.byPoint).toEqual([[0, 4, 0], [3, 2, 0], [9, 0, 0]]);
    // Two whole Tuesdays: today is a Tuesday too, but is left out.
    expect(weekdays[1].days).toBe(2);
    expect(listings.byWeekday[1]).toEqual([1.5, 3, 0]);
    expect(listings.rows.map((r) => [r.category, r.count, r.weekdayAverages[1]])).toEqual([['plot', 12, 1.5], ['apartment', 6, 3]]);
  });

  it('puts the sixth category under Other', () => {
    const posts = (['apartment', 'house', 'villa', 'plot', 'pg', 'commercial', 'storage'] as const).map((c, i) => post('2026-12-20', c, 10 - i));
    expect(report({ posts }, { from: '2026-12-20', to: '2026-12-20' }).listings.byPoint).toEqual([[10, 9, 8, 7, 6, 9]]);
  });

  it('compares whole days, and keeps a category that has stopped', () => {
    const posts = [post('2026-12-20', 'plot', 5), post(TODAY, 'plot', 1), post('2026-12-18', 'villa', 2)];
    expect(report({ posts }, { from: '2026-12-20' }).listings.rows.map((r) => [r.category, r.count, r.compared])).toEqual([
      ['plot', 6, { current: 5, previous: 0 }],
      ['villa', 0, { current: 0, previous: 2 }],
    ]);
  });

  it('follows the campaign filter without changing the colours', () => {
    const posts = [post('2026-12-20', 'plot', 5), post('2026-12-20', 'villa', 2, '1')];
    const { listings } = report({ posts }, { from: '2026-12-20', to: '2026-12-20' }, ['1']);
    expect(listings.total).toBe(2);
    expect(listings.chartCategories.map((c) => c.category)).toEqual(['plot', 'villa']);
    expect(listings.byPoint).toEqual([[0, 2, 0]]);
  });
});

describe('chartCampaigns', () => {
  const spend = ['1', '2', '3', '4', '5', '6'].map((id, i) => spendRow('2026-12-20', id, 60 - i * 10));

  it('keeps a campaign its colour when the filter narrows', () => {
    expect(chartCampaigns(spend, ['3'])).toEqual([{ id: '3', slot: 2 }]);
  });

  it('gives a chosen campaign outside the top five a free colour', () => {
    expect(chartCampaigns(spend, ['1', '6'])).toEqual([{ id: '1', slot: 0 }, { id: '6', slot: 1 }]);
  });
});

describe('AdsAndSalesService', () => {
  const service = (daily: unknown, configured = true) => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([
        { day: '2026-12-20', campaignId: '24185962743', currency: 'INR', amount: 19900n, count: 1n, hour: 9, type: 'fee', source: 'google_ads', platform: 'web_or_unknown', buyer: 'new' },
        { day: '2026-12-20', campaignId: '120210000000000001', currency: 'INR', amount: 5000n, count: 1n, hour: 9, type: 'fee', source: 'google_ads', platform: 'web_or_unknown', buyer: 'new' },
      ])
      .mockResolvedValue([]);
    const dailySpend = jest.fn().mockResolvedValue(daily);
    const hourlySpend = jest.fn().mockResolvedValue(daily);
    const s = new AdsAndSalesService({ $queryRaw: queryRaw } as unknown as PrismaService, {
      isConfigured: () => configured,
      dailySpend,
      hourlySpend,
      deviceSpend: async () => daily,
      conversions: async () => daily,
    } as unknown as GoogleAdsSpendProvider);
    return { s, dailySpend, hourlySpend };
  };
  const NOW = new Date('2026-12-22T06:00:00Z');

  it('writes the CSV in rupees with blanks for unknown spend, and refuses when Google does not answer', async () => {
    const { filename, content } = await service([spendRow('2026-12-21', '24185962743', 1.239)]).s.csv({ from: '2026-12-20' }, NOW);
    expect(filename).toBe('ads-and-sales-in-2026-12-20-to-2026-12-22.csv');
    expect(content.split('\r\n')).toEqual([
      'date,campaign_id,campaign,spend,clicks,signups,ads_posted,payments,sales,refunds,currency',
      '2026-12-20,24185962743,C24185962743,0,0,0,0,1,199,0,INR',
      '2026-12-20,,Not from a Google campaign,,,0,0,1,50,0,INR',
      '2026-12-21,24185962743,C24185962743,1.24,1,0,0,0,0,0,INR',
      '',
    ]);
    await expect(service(null).s.csv({}, NOW)).rejects.toThrow('Google Ads did not answer');
    expect((await service(null, false).s.csv({ from: '2026-12-20' }, NOW)).content).toContain('2026-12-20,24185962743,Metro-Rent Out Property (Owners),,,');
  });

  it('puts a refund on the day it was given back, in the market\'s time zone', () => {
    const { sql } = refundsSql(NOW, NOW);
    expect(sql).toContain('"refundedAt" AT TIME ZONE');
  });

  it('turns paise into rupees and leaves Meta campaigns out of the Google rows', async () => {
    const r = await service([]).s.report({ from: '2026-12-20' }, NOW);
    expect(r.campaigns.map((c) => [c.name, c.sales])).toEqual([['Metro-Rent Out Property (Owners)', 199], ['Not from a Google campaign', 50]]);
  });

  it('reads back to the start of the year and tells the two kinds of missing spend apart', async () => {
    const down = service(null);
    expect((await down.s.report({ from: '2026-12-20' }, NOW)).spendStatus).toBe('unavailable');
    expect(down.dailySpend).toHaveBeenCalledWith('2026-07-01', '2026-12-22');
    const off = service(null, false);
    expect((await off.s.report({ from: '2026-12-20' }, NOW)).spendStatus).toBe('not_configured');
    expect(off.dailySpend).not.toHaveBeenCalled();
  });

  it('leaves today out of the hourly averages, and asks for nothing when the period is only today', async () => {
    const month = service([]);
    await month.s.report({ from: '2026-12-01' }, NOW);
    expect(month.hourlySpend).toHaveBeenCalledWith('2026-12-01', '2026-12-21');
    const today = service([]);
    expect((await today.s.report({ from: '2026-12-22' }, NOW)).hours.byHour[9]).toEqual({ hour: 9, avgSpend: 0, avgSales: 0, payments: 0 });
    expect(today.hourlySpend).not.toHaveBeenCalled();
  });

  it('leaves bulk imports out of the listings, but keeps owners without a phone', () => {
    const { sql, values } = postsSql(NOW, NOW);
    expect(sql).toContain('u."phone" IS DISTINCT FROM');
    expect(values).toContain('9000000002');
  });

  it('counts only money received, and a refunded sale only when its refund is on record to set against it', () => {
    const { sql } = salesSql(NOW, NOW);
    expect(sql).toContain(`(p."status" = 'paid' OR (p."status" = 'refunded' AND EXISTS (SELECT 1 FROM "PaymentRefund"`);
    expect(sql).toContain('AND p."amount" > 0');
  });
});
