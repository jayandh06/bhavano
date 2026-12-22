import type { ConfigService } from '@nestjs/config';
import { buildDailySpendQuery, buildSpendQuery, GoogleAdsSpendProvider, groupSpend, toDailySpend } from './google-ads-spend.provider';

jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({ setCredentials: jest.fn(), getAccessToken: jest.fn().mockResolvedValue({ token: 't' }) })),
}));

const DAYS = { fromDay: '2026-12-12', toDay: '2026-12-18' };
const row = (id: string, rupees: number) => ({ campaign: { id, name: `C${id}` }, metrics: { costMicros: String(rupees * 1e6) } });
const provider = (settings: Record<string, string>) => new GoogleAdsSpendProvider({ get: (name: string) => settings[name] } as unknown as ConfigService);
const SETTINGS = { GOOGLE_ADS_CLIENT_ID: 'c', GOOGLE_ADS_REFRESH_TOKEN: 'r' };

describe('buildSpendQuery', () => {
  it('narrows to the campaign and ad group drilled into', () => {
    const q = buildSpendQuery('ad', { ...DAYS, level: 'ad', campaignId: '11', adGroupId: '22' });
    expect(q).toContain('FROM ad_group_ad');
    expect(q).toContain("BETWEEN '2026-12-12' AND '2026-12-18'");
    expect(q).toContain('campaign.id = 11 AND ad_group.id = 22');
  });

  it('refuses anything that is not a plain id or day', () => {
    expect(() => buildSpendQuery('campaign', { ...DAYS, level: 'campaign', campaignId: '1 OR 1=1' })).toThrow('Invalid id');
    expect(() => buildSpendQuery('campaign', { ...DAYS, fromDay: "2026' --", level: 'campaign' })).toThrow('Invalid day');
  });
});

describe('groupSpend', () => {
  it('turns micros into money and adds repeated rows together', () => {
    expect(groupSpend([row('1', 10), row('2', 5), row('1', 2.5)], 'campaign').map((g) => [g.key, g.spend])).toEqual([['1', 12.5], ['2', 5]]);
  });

  it('lists a campaign that was shown but not clicked yet, and leaves out one that did not run', () => {
    const shown = { campaign: { id: '3', name: 'New' }, metrics: { costMicros: '0', impressions: '8' } };
    const paused = { campaign: { id: '4', name: 'Paused' }, metrics: { costMicros: '0', impressions: '0' } };
    expect(groupSpend([shown, paused], 'campaign').map((g) => [g.key, g.spend])).toEqual([['3', 0]]);
  });
});

describe('daily spend', () => {
  it('asks for campaigns by day and refuses anything that is not a day', () => {
    expect(buildDailySpendQuery('2026-12-12', '2026-12-18')).toContain('segments.date');
    expect(() => buildDailySpendQuery("2026' --", '2026-12-18')).toThrow('Invalid day');
  });

  it('keeps shown campaigns and drops days on which nothing ran', () => {
    const api = (date: string, costMicros: string, impressions: string) => ({ campaign: { id: '1', name: 'One' }, segments: { date }, metrics: { costMicros, impressions, clicks: '2' } });
    expect(toDailySpend([api('2026-12-12', '2500000', '9'), api('2026-12-13', '0', '0')])).toEqual([
      { day: '2026-12-12', campaignId: '1', campaignName: 'One', spend: 2.5, clicks: 2 },
    ]);
  });
});

describe('GoogleAdsSpendProvider', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('is off without a login', () => {
    expect(provider({ GOOGLE_ADS_CLIENT_ID: 'c' }).isConfigured()).toBe(false);
    expect(provider(SETTINGS).isConfigured()).toBe(true);
  });

  it('reads the total once and reuses it for the same range', async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve([{ results: [row('1', 10)] }, { results: [row('2', 5)] }]) });
    global.fetch = fetchMock as unknown as typeof fetch;
    const p = provider(SETTINGS);
    expect((await p.spend({ ...DAYS, level: 'campaign' }))?.total).toBe(15);
    expect((await p.spend({ ...DAYS, level: 'campaign' }))?.groups).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns null on a refusal and tries again next time', async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: false, status: 403, text: () => Promise.resolve('denied') });
    global.fetch = fetchMock as unknown as typeof fetch;
    const p = provider(SETTINGS);
    expect(await p.spend({ ...DAYS, level: 'campaign' })).toBeNull();
    expect(await p.spend({ ...DAYS, level: 'campaign' })).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
