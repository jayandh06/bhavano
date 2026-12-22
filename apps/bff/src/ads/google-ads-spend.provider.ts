import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import { adsCustomerId } from './ads-destination';

const API_VERSION = 'v25';
const TIMEOUT_MS = 8000;
/** The account has a small daily allowance of API requests, and filtering or sorting the page asks for the same numbers again. */
const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 100;

export type AdSpendLevel = 'campaign' | 'adGroup' | 'ad';

export interface AdSpendQuery {
  /** First and last day, YYYY-MM-DD, in the ad account's own time zone (the market's). */
  fromDay: string;
  toDay: string;
  /** What to split the spend by; null for the total alone. */
  level: AdSpendLevel | null;
  campaignId?: string;
  adGroupId?: string;
}

export interface AdSpendGroup {
  key: string;
  spend: number;
  campaignId: string | null;
  campaignName: string | null;
  adGroupId: string | null;
  adGroupName: string | null;
}

export interface AdSpend {
  total: number;
  groups: AdSpendGroup[];
}

/** One campaign on one day. */
export interface DailyAdSpend {
  day: string;
  campaignId: string;
  campaignName: string;
  spend: number;
  clicks: number;
}

interface ApiRow {
  campaign?: { id?: string; name?: string };
  adGroup?: { id?: string; name?: string };
  adGroupAd?: { ad?: { id?: string } };
  segments?: { date?: string };
  metrics?: { costMicros?: string; impressions?: string; clicks?: string };
}

const FIELDS: Record<AdSpendLevel, { from: string; select: string }> = {
  campaign: { from: 'campaign', select: 'campaign.id, campaign.name' },
  adGroup: { from: 'ad_group', select: 'campaign.id, campaign.name, ad_group.id, ad_group.name' },
  ad: { from: 'ad_group_ad', select: 'campaign.id, campaign.name, ad_group.id, ad_group.name, ad_group_ad.ad.id' },
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^\d{1,20}$/;

/** GAQL has no bound parameters, so every value that reaches the text is checked first. */
export function buildSpendQuery(level: AdSpendLevel, q: AdSpendQuery): string {
  if (!DAY.test(q.fromDay) || !DAY.test(q.toDay)) throw new Error('Invalid day');
  for (const id of [q.campaignId, q.adGroupId]) if (id && !ID.test(id)) throw new Error('Invalid id');
  const { from, select } = FIELDS[level];
  return (
    `SELECT ${select}, metrics.cost_micros, metrics.impressions FROM ${from} ` +
    `WHERE segments.date BETWEEN '${q.fromDay}' AND '${q.toDay}'` +
    (q.campaignId ? ` AND campaign.id = ${q.campaignId}` : '') +
    (q.adGroupId ? ` AND ad_group.id = ${q.adGroupId}` : '')
  );
}

/** Every campaign on every day of the range, for charts. The account's whole history is under a thousand rows. */
export function buildDailySpendQuery(fromDay: string, toDay: string): string {
  if (!DAY.test(fromDay) || !DAY.test(toDay)) throw new Error('Invalid day');
  return (
    'SELECT campaign.id, campaign.name, segments.date, metrics.cost_micros, metrics.clicks, metrics.impressions FROM campaign ' +
    `WHERE segments.date BETWEEN '${fromDay}' AND '${toDay}'`
  );
}

export function toDailySpend(rows: ApiRow[]): DailyAdSpend[] {
  return rows.flatMap((row) => {
    const campaignId = row.campaign?.id;
    const day = row.segments?.date;
    const spend = Number(row.metrics?.costMicros ?? 0) / 1e6;
    if (!campaignId || !day || (!spend && !Number(row.metrics?.impressions ?? 0))) return [];
    return [{ day, campaignId, campaignName: row.campaign?.name ?? campaignId, spend, clicks: Number(row.metrics?.clicks ?? 0) }];
  });
}

/** Keeps what cost money or was shown in the range, so a new campaign is listed at 0 before its first click and paused ones stay out.
 * Filtered here because GAQL has no OR, and a click can be charged the day after it was shown. */
export function groupSpend(rows: ApiRow[], level: AdSpendLevel): AdSpendGroup[] {
  const groups = new Map<string, AdSpendGroup>();
  for (const row of rows) {
    const key = level === 'campaign' ? row.campaign?.id : level === 'adGroup' ? row.adGroup?.id : row.adGroupAd?.ad?.id;
    if (!key) continue;
    const spend = Number(row.metrics?.costMicros ?? 0) / 1e6;
    if (!spend && !Number(row.metrics?.impressions ?? 0)) continue;
    const existing = groups.get(key);
    if (existing) {
      existing.spend += spend;
      continue;
    }
    groups.set(key, {
      key,
      spend,
      campaignId: row.campaign?.id ?? null,
      campaignName: row.campaign?.name ?? null,
      adGroupId: row.adGroup?.id ?? null,
      adGroupName: row.adGroup?.name ?? null,
    });
  }
  return [...groups.values()];
}

/**
 * Reads what was spent on Google Ads, live from the Google Ads API (read-only), for admin Campaign analytics. Plain REST like
 * GoogleAdsConversionProvider, with the same login (its refresh token must carry the adwords scope). No developer-token header:
 * Google retired those on 2026-09-09, ignores them now and will reject them later. No login set = the page says spend is not connected.
 */
@Injectable()
export class GoogleAdsSpendProvider {
  private readonly logger = new Logger(GoogleAdsSpendProvider.name);
  private readonly cache = new Map<string, { at: number; value: Promise<unknown> }>();
  private oauth: OAuth2Client | null = null;

  constructor(private readonly config: ConfigService) {}

  private setting(name: string): string | undefined {
    return this.config.get<string>(name)?.trim() || undefined;
  }

  isConfigured(): boolean {
    return Boolean(this.setting('GOOGLE_ADS_CLIENT_ID') && this.setting('GOOGLE_ADS_REFRESH_TOKEN') && this.customerId());
  }

  private customerId(): string | null {
    return adsCustomerId((name) => this.config.get<string>(name));
  }

  /** Null when Google could not be reached or refused: the page still shows everything else. */
  async spend(query: AdSpendQuery): Promise<AdSpend | null> {
    return this.cached(JSON.stringify([query.fromDay, query.toDay, query.level, query.campaignId, query.adGroupId]), () => this.load(query));
  }

  /** Spend and clicks per campaign per day. Null when Google could not be reached or refused. */
  async dailySpend(fromDay: string, toDay: string): Promise<DailyAdSpend[] | null> {
    return this.cached(JSON.stringify(['daily', fromDay, toDay]), async () => toDailySpend(await this.search(buildDailySpendQuery(fromDay, toDay))));
  }

  private async cached<T>(key: string, load: () => Promise<T>): Promise<T | null> {
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.at < CACHE_MS) return (cached.value as Promise<T>).catch(() => null);

    const value = load();
    if (this.cache.size >= CACHE_MAX) this.cache.clear();
    this.cache.set(key, { at: Date.now(), value });
    try {
      return await value;
    } catch (e) {
      this.cache.delete(key);
      this.logger.warn(`Could not read Google Ads spend: ${e instanceof Error ? e.message : String(e)}`);
      return null;
    }
  }

  private async load(query: AdSpendQuery): Promise<AdSpend> {
    // A Performance Max campaign has no ad groups or ads, so the total never comes from summing those.
    const totalLevel: AdSpendLevel = query.adGroupId ? 'adGroup' : 'campaign';
    const totalRows = this.search(buildSpendQuery(totalLevel, query));
    const groupRows = query.level && query.level !== totalLevel ? this.search(buildSpendQuery(query.level, query)) : totalRows;
    const [forTotal, forGroups] = await Promise.all([totalRows, groupRows]);
    return {
      total: groupSpend(forTotal, totalLevel).reduce((sum, g) => sum + g.spend, 0),
      groups: query.level ? groupSpend(forGroups, query.level) : [],
    };
  }

  private async search(gaql: string): Promise<ApiRow[]> {
    if (!this.oauth) {
      this.oauth = new OAuth2Client(this.setting('GOOGLE_ADS_CLIENT_ID'), this.setting('GOOGLE_ADS_CLIENT_SECRET'));
      this.oauth.setCredentials({ refresh_token: this.setting('GOOGLE_ADS_REFRESH_TOKEN') });
    }
    const { token } = await this.oauth.getAccessToken();
    const res = await fetch(`https://googleads.googleapis.com/${API_VERSION}/customers/${this.customerId()}/googleAds:searchStream`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: gaql }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).replace(/\s+/g, ' ').slice(0, 300)}`);
    const batches = (await res.json()) as { results?: ApiRow[] }[];
    return batches.flatMap((b) => b.results ?? []);
  }
}
