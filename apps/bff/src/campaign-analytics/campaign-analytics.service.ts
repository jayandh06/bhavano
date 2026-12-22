import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { CampaignAnalyticsAdSpend, CampaignAnalyticsDto, CampaignAnalyticsRowDto } from '@bhavano/types/campaignAnalytics';
import { PrismaService } from '../prisma/prisma.service';
import { GoogleAdsSpendProvider, type AdSpend, type AdSpendLevel } from '../ads/google-ads-spend.provider';
import { MARKET } from '../market/market-config';
import { AD_GROUP_NAMES, AD_NAMES, CAMPAIGN_NAMES } from '../ads/campaign-names';
import type { CampaignAnalyticsGroupBy, CampaignAnalyticsQueryDto, CampaignAnalyticsSortColumn } from './campaign-analytics.dto';

const DAY_MS = 24 * 60 * 60 * 1000;
/** After a visit starts, how long a sign-up or payment still counts as coming from that visit. */
const CONVERSION_WINDOW_HOURS = 24;
/** Groups read from the database before sorting and trimming in memory. Landing pages are the only
 * grouping that could come close; the rest have tens to hundreds. */
const MAX_GROUPS = 5000;
const DEFAULT_LIMIT = 200;

interface RawRow {
  key: string;
  campaignId: string | null;
  adGroupId: string | null;
  utmCampaign?: string | null;
  visits: bigint | number;
  bots: bigint | number;
  engaged: bigint | number;
  reachedPost: bigint | number;
  signups: bigint | number;
  posted: bigint | number;
  paid: bigint | number;
  revenuePaise: bigint | number | null;
}

/** A group key for traffic that did not come from a numbered Google Ads campaign, ad group or ad:
 * "src:google / organic", "src:direct / none"… Real ids are digits only, so the prefix is safe. */
const SOURCE_KEY_PREFIX = 'src:';

const SOURCE_KEY = Prisma.sql`'src:' || COALESCE(v."source", 'direct') || ' / ' || COALESCE(v."medium", 'none')`;

function keyExpression(groupBy: CampaignAnalyticsGroupBy): Prisma.Sql {
  switch (groupBy) {
    case 'campaign':
      return Prisma.sql`CASE WHEN v."campaignId" IS NOT NULL THEN v."campaignId" ELSE ${SOURCE_KEY} END`;
    case 'adGroup':
      return Prisma.sql`CASE WHEN v."adGroupId" IS NOT NULL THEN v."adGroupId" ELSE ${SOURCE_KEY} END`;
    case 'ad':
      return Prisma.sql`CASE WHEN v."adId" IS NOT NULL THEN v."adId" ELSE ${SOURCE_KEY} END`;
    case 'source':
      return SOURCE_KEY;
    case 'landing':
      return Prisma.sql`COALESCE(v."landingPath", '(unknown)')`;
  }
}

/** The visit-level conditions. Every value is a bound parameter; only fixed fragments are spliced. */
function visitFilters(q: CampaignAnalyticsQueryDto, from: Date, to: Date): Prisma.Sql[] {
  const conditions: Prisma.Sql[] = [Prisma.sql`v."createdAt" >= ${from}`, Prisma.sql`v."createdAt" <= ${to}`];

  switch (q.traffic ?? 'humans') {
    case 'humans':
      conditions.push(Prisma.sql`v."isBot" = false`);
      break;
    case 'js_confirmed':
      conditions.push(Prisma.sql`v."jsConfirmedAt" IS NOT NULL`);
      break;
    case 'bots':
      conditions.push(Prisma.sql`v."isBot" = true`);
      break;
    case 'unclassified':
      conditions.push(Prisma.sql`v."isBot" IS NULL`);
      break;
    case 'any':
      break;
  }

  if (q.platform === 'app') conditions.push(Prisma.sql`v."deviceType" = 'mobile_app'`);
  if (q.platform === 'web') conditions.push(Prisma.sql`v."deviceType" IS DISTINCT FROM 'mobile_app'`);
  if (q.deviceType && q.deviceType !== 'any') conditions.push(Prisma.sql`v."deviceType" = ${q.deviceType}`);

  // Google Ads (a gclid, medium cpc, or a campaign id) and Meta ads (utm_medium=paid_social). Only ad links carry a campaign id, so a visit that
  // lost its gclid on the way is still an ad visit. fbclid alone is not paid: organic Facebook clicks carry it too.
  const paidClick = Prisma.sql`(v."gclid" IS NOT NULL OR v."campaignId" IS NOT NULL OR v."medium" IN ('cpc', 'paid_social'))`;
  if (q.paid === 'paid') conditions.push(paidClick);
  // COALESCE: a visit with no gclid and no medium (direct traffic) makes the test NULL, and NOT NULL is NULL, which dropped every direct visit from "Not from an ad".
  if (q.paid === 'organic') conditions.push(Prisma.sql`NOT COALESCE(${paidClick}, false)`);
  // One network at a time: Meta is paid_social, Google is everything else that counts as a paid click.
  if (q.paid === 'meta') conditions.push(Prisma.sql`v."medium" = 'paid_social'`);
  if (q.paid === 'google') conditions.push(Prisma.sql`(v."gclid" IS NOT NULL OR v."campaignId" IS NOT NULL OR v."medium" = 'cpc') AND v."medium" IS DISTINCT FROM 'paid_social'`);

  if (q.campaignId) conditions.push(Prisma.sql`v."campaignId" = ${q.campaignId}`);
  if (q.adGroupId) conditions.push(Prisma.sql`v."adGroupId" = ${q.adGroupId}`);
  return conditions;
}

/** The `base` and `pages` CTEs both attribution modes start from: the visits in view, and how many pages each looked at. */
function visitCtes(q: CampaignAnalyticsQueryDto, from: Date, to: Date): Prisma.Sql {
  const where = Prisma.join(visitFilters(q, from, to), ' AND ');
  const key = keyExpression(q.groupBy ?? 'campaign');
  const pageViewEnd = new Date(to.getTime() + DAY_MS);
  return Prisma.sql`
    base AS (
      SELECT v."sessionId", v."userId", v."createdAt", v."isBot", v."campaignId", v."adGroupId", v."campaign" AS "utmCampaign",
             ${key} AS "groupKey"
      FROM "Visit" v
      WHERE ${where}
    ),
    pages AS (
      SELECT p."sessionId", count(*) AS n, bool_or(p."path" = '/post') AS "reachedPost"
      FROM "PageView" p
      WHERE p."createdAt" >= ${from} AND p."createdAt" <= ${pageViewEnd}
        AND p."sessionId" IN (SELECT "sessionId" FROM base)
      GROUP BY p."sessionId"
    )`;
}

/** First-click mode applies to every grouping except the landing page, which a person's account does not record. */
export function usesFirstClick(q: CampaignAnalyticsQueryDto): boolean {
  return q.attribution === 'first_click' && (q.groupBy ?? 'campaign') !== 'landing';
}

const ACQUISITION_SOURCE_KEY = Prisma.sql`'src:' || COALESCE(u."acquisitionSource", 'direct') || ' / ' || COALESCE(u."acquisitionMedium", 'none')`;

/** The same group keys as keyExpression, read from the account's saved first landing instead of a visit. */
function acquisitionKeyExpression(groupBy: CampaignAnalyticsGroupBy): Prisma.Sql {
  switch (groupBy) {
    case 'campaign':
      return Prisma.sql`CASE WHEN u."acquisitionCampaignId" IS NOT NULL THEN u."acquisitionCampaignId" ELSE ${ACQUISITION_SOURCE_KEY} END`;
    case 'adGroup':
      return Prisma.sql`CASE WHEN u."acquisitionAdGroupId" IS NOT NULL THEN u."acquisitionAdGroupId" ELSE ${ACQUISITION_SOURCE_KEY} END`;
    case 'ad':
      return Prisma.sql`CASE WHEN u."acquisitionAdId" IS NOT NULL THEN u."acquisitionAdId" ELSE ${ACQUISITION_SOURCE_KEY} END`;
    default:
      return ACQUISITION_SOURCE_KEY;
  }
}

/** The "Arrived from" and drill-down filters, applied to the account's first landing. The traffic, platform and device filters
 * describe a visit and have no equivalent on an account, so they only narrow the visits column. */
function acquisitionFilters(q: CampaignAnalyticsQueryDto): Prisma.Sql[] {
  const conditions: Prisma.Sql[] = [];
  const paidClick = Prisma.sql`(u."acquisitionGclid" IS NOT NULL OR u."acquisitionCampaignId" IS NOT NULL OR u."acquisitionMedium" IN ('cpc', 'paid_social'))`;
  if (q.paid === 'paid') conditions.push(paidClick);
  if (q.paid === 'organic') conditions.push(Prisma.sql`NOT COALESCE(${paidClick}, false)`);
  if (q.paid === 'meta') conditions.push(Prisma.sql`u."acquisitionMedium" = 'paid_social'`);
  if (q.paid === 'google') {
    conditions.push(Prisma.sql`((u."acquisitionGclid" IS NOT NULL OR u."acquisitionCampaignId" IS NOT NULL OR u."acquisitionMedium" = 'cpc') AND u."acquisitionMedium" IS DISTINCT FROM 'paid_social')`);
  }
  if (q.campaignId) conditions.push(Prisma.sql`u."acquisitionCampaignId" = ${q.campaignId}`);
  if (q.adGroupId) conditions.push(Prisma.sql`u."acquisitionAdGroupId" = ${q.adGroupId}`);
  return conditions;
}

/** First-click attribution: visits are counted as before, but sign-ups, posted ads, payments and revenue are credited to the
 * campaign or source of the person's FIRST landing (saved on the account at sign-up), whenever in the range they happened. A person
 * who clicked an ad, came back direct the next day and posted is one post for the ad, not for "direct". Each person counts once
 * per outcome. Rows can appear with conversions and no visits in the range (the click was earlier). */
function buildFirstClickSql(q: CampaignAnalyticsQueryDto, from: Date, to: Date): Prisma.Sql {
  const groupBy = q.groupBy ?? 'campaign';
  const accountWhere = acquisitionFilters(q);
  const accountFilter = accountWhere.length ? Prisma.sql`WHERE ${Prisma.join(accountWhere, ' AND ')}` : Prisma.empty;

  return Prisma.sql`
    WITH ${visitCtes(q, from, to)},
    vis AS (
      SELECT b."groupKey" AS "key",
             max(b."campaignId") AS "campaignId",
             max(b."adGroupId") AS "adGroupId",
             max(b."utmCampaign") AS "utmCampaign",
             count(*) AS "visits",
             count(*) FILTER (WHERE b."isBot" = true) AS "bots",
             count(*) FILTER (WHERE pages.n >= 2) AS "engaged",
             count(*) FILTER (WHERE pages."reachedPost") AS "reachedPost"
      FROM base b
      LEFT JOIN pages ON pages."sessionId" = b."sessionId"
      GROUP BY b."groupKey"
    ),
    people AS (
      SELECT u."id",
             ${acquisitionKeyExpression(groupBy)} AS "groupKey",
             u."acquisitionCampaignId" AS "campaignId",
             u."acquisitionAdGroupId" AS "adGroupId",
             u."acquisitionCampaign" AS "utmCampaign",
             -- A sign-up is an account created in the range that someone actually logged in to: imported owners awaiting a claim are not.
             (u."createdAt" >= ${from} AND u."createdAt" <= ${to}
                AND EXISTS (SELECT 1 FROM "LoginEvent" le WHERE le."userId" = u."id")) AS "signedUp",
             EXISTS (SELECT 1 FROM "Listing" l
                WHERE l."ownerId" = u."id" AND l."source" = 'direct' AND l."publishState" <> 'awaiting_claim'
                  AND l."createdAt" >= ${from} AND l."createdAt" <= ${to}) AS "posted",
             EXISTS (SELECT 1 FROM "Payment" pay
                WHERE pay."userId" = u."id" AND pay."status" = 'paid' AND pay."paidAt" >= ${from} AND pay."paidAt" <= ${to}) AS "paid",
             (SELECT COALESCE(sum(pay."amount"), 0) FROM "Payment" pay
                WHERE pay."userId" = u."id" AND pay."status" = 'paid' AND pay."paidAt" >= ${from} AND pay."paidAt" <= ${to}) AS "revenuePaise"
      FROM "User" u
      ${accountFilter}
    ),
    acq AS (
      SELECT p."groupKey" AS "key",
             max(p."campaignId") AS "campaignId",
             max(p."adGroupId") AS "adGroupId",
             max(p."utmCampaign") AS "utmCampaign",
             count(*) FILTER (WHERE p."signedUp") AS "signups",
             count(*) FILTER (WHERE p."posted") AS "posted",
             count(*) FILTER (WHERE p."paid") AS "paid",
             sum(p."revenuePaise") AS "revenuePaise"
      FROM people p
      WHERE p."signedUp" OR p."posted" OR p."paid"
      GROUP BY p."groupKey"
    )
    SELECT COALESCE(vis."key", acq."key") AS "key",
           COALESCE(vis."campaignId", acq."campaignId") AS "campaignId",
           COALESCE(vis."adGroupId", acq."adGroupId") AS "adGroupId",
           COALESCE(vis."utmCampaign", acq."utmCampaign") AS "utmCampaign",
           COALESCE(vis."visits", 0) AS "visits",
           COALESCE(vis."bots", 0) AS "bots",
           COALESCE(vis."engaged", 0) AS "engaged",
           COALESCE(vis."reachedPost", 0) AS "reachedPost",
           COALESCE(acq."signups", 0) AS "signups",
           COALESCE(acq."posted", 0) AS "posted",
           COALESCE(acq."paid", 0) AS "paid",
           COALESCE(acq."revenuePaise", 0) AS "revenuePaise"
    FROM vis
    FULL OUTER JOIN acq ON acq."key" = vis."key"
    ORDER BY COALESCE(vis."visits", 0) DESC, COALESCE(acq."signups", 0) DESC
    LIMIT ${MAX_GROUPS}
  `;
}

/** The whole report query: one row per group with counts of sessions at each step. Exported so the
 * SQL shape can be tested without a database. */
export function buildCampaignAnalyticsSql(q: CampaignAnalyticsQueryDto, from: Date, to: Date): Prisma.Sql {
  if (usesFirstClick(q)) return buildFirstClickSql(q, from, to);
  const window = Prisma.sql`${CONVERSION_WINDOW_HOURS} * interval '1 hour'`;

  return Prisma.sql`
    WITH ${visitCtes(q, from, to)},
    outcome AS (
      -- A payment or a sign-up counts once: for the user's first visit in this view that covers it. Without the NOT EXISTS guards,
      -- a user with two visits inside the window (the app opened twice in a day) had the same payment counted for both.
      SELECT b."sessionId",
             (u."id" IS NOT NULL AND u."createdAt" >= b."createdAt" AND u."createdAt" <= b."createdAt" + ${window}
                AND NOT EXISTS (SELECT 1 FROM base e
                  WHERE e."userId" = b."userId" AND (e."createdAt" < b."createdAt" OR (e."createdAt" = b."createdAt" AND e."sessionId" < b."sessionId"))
                    AND u."createdAt" >= e."createdAt" AND u."createdAt" <= e."createdAt" + ${window})) AS "signedUp",
             EXISTS (SELECT 1 FROM "Listing" l WHERE l."createSessionId" = b."sessionId") AS "posted",
             (SELECT COALESCE(sum(pay."amount"), 0) FROM "Payment" pay
                WHERE pay."userId" = b."userId" AND pay."status" = 'paid'
                  AND pay."paidAt" >= b."createdAt" AND pay."paidAt" <= b."createdAt" + ${window}
                  AND NOT EXISTS (SELECT 1 FROM base e
                    WHERE e."userId" = b."userId" AND (e."createdAt" < b."createdAt" OR (e."createdAt" = b."createdAt" AND e."sessionId" < b."sessionId"))
                      AND pay."paidAt" >= e."createdAt" AND pay."paidAt" <= e."createdAt" + ${window})) AS "revenuePaise",
             EXISTS (SELECT 1 FROM "Payment" pay
                WHERE pay."userId" = b."userId" AND pay."status" = 'paid'
                  AND pay."paidAt" >= b."createdAt" AND pay."paidAt" <= b."createdAt" + ${window}
                  AND NOT EXISTS (SELECT 1 FROM base e
                    WHERE e."userId" = b."userId" AND (e."createdAt" < b."createdAt" OR (e."createdAt" = b."createdAt" AND e."sessionId" < b."sessionId"))
                      AND pay."paidAt" >= e."createdAt" AND pay."paidAt" <= e."createdAt" + ${window})) AS "paid"
      FROM base b
      LEFT JOIN "User" u ON u."id" = b."userId"
    )
    SELECT b."groupKey" AS "key",
           max(b."campaignId") AS "campaignId",
           max(b."adGroupId") AS "adGroupId",
           max(b."utmCampaign") AS "utmCampaign",
           count(*) AS "visits",
           count(*) FILTER (WHERE b."isBot" = true) AS "bots",
           count(*) FILTER (WHERE pages.n >= 2) AS "engaged",
           count(*) FILTER (WHERE pages."reachedPost") AS "reachedPost",
           count(*) FILTER (WHERE o."signedUp") AS "signups",
           count(*) FILTER (WHERE o."posted") AS "posted",
           count(*) FILTER (WHERE o."paid") AS "paid",
           sum(o."revenuePaise") AS "revenuePaise"
    FROM base b
    LEFT JOIN pages ON pages."sessionId" = b."sessionId"
    LEFT JOIN outcome o ON o."sessionId" = b."sessionId"
    GROUP BY b."groupKey"
    ORDER BY count(*) DESC
    LIMIT ${MAX_GROUPS}
  `;
}

const n = (value: bigint | number | null | undefined): number => Number(value ?? 0);

/** A readable name for a group: a campaign or ad group's name when known, the source for traffic
 * that did not come from an ad, otherwise the bare id (a campaign created after the name list was
 * last updated). */
/** A Meta (Facebook / Instagram) id: 15 digits or more. Google Ads ids are shorter, so the two never collide in the same columns. */
export const isMetaId = (id: string): boolean => /^\d{15,}$/.test(id);

function labelFor(key: string, groupBy: CampaignAnalyticsGroupBy, utmCampaign?: string | null): string {
  if (key.startsWith(SOURCE_KEY_PREFIX)) return key.slice(SOURCE_KEY_PREFIX.length);
  // A Meta campaign not in the name list yet is shown by the utm_campaign its ad sent ({{campaign.name}}), which beats a bare 18-digit id.
  if (groupBy === 'campaign') return CAMPAIGN_NAMES[key] ?? (isMetaId(key) && utmCampaign ? utmCampaign : key);
  if (groupBy === 'adGroup') return AD_GROUP_NAMES[key] ?? key;
  if (groupBy === 'ad') return AD_NAMES[key] ?? key;
  return key;
}

export function toRow(raw: RawRow, groupBy: CampaignAnalyticsGroupBy): CampaignAnalyticsRowDto {
  const fromAds = !raw.key.startsWith(SOURCE_KEY_PREFIX) && (groupBy === 'campaign' || groupBy === 'adGroup' || groupBy === 'ad');
  return {
    key: raw.key,
    label: labelFor(raw.key, groupBy, raw.utmCampaign),
    fromAds,
    campaignId: fromAds ? raw.campaignId : null,
    campaignName: fromAds && raw.campaignId ? (CAMPAIGN_NAMES[raw.campaignId] ?? null) : null,
    adGroupId: fromAds ? raw.adGroupId : null,
    adGroupName: fromAds && raw.adGroupId ? (AD_GROUP_NAMES[raw.adGroupId] ?? null) : null,
    visits: n(raw.visits),
    bots: n(raw.bots),
    engaged: n(raw.engaged),
    reachedPost: n(raw.reachedPost),
    signups: n(raw.signups),
    posted: n(raw.posted),
    paid: n(raw.paid),
    revenue: n(raw.revenuePaise) / 100,
    spend: null,
  };
}

const marketDay = new Intl.DateTimeFormat('en-CA', { timeZone: MARKET.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });

/** The calendar days a range covers in the market's time zone, which is also the ad account's. */
export function spendDays(from: Date, to: Date, now: Date): { fromDay: string; toDay: string; days: number } {
  const fromDay = marketDay.format(from);
  const toDay = marketDay.format(to);
  const lastDay = [toDay, marketDay.format(now)].sort()[0];
  return { fromDay, toDay, days: Math.max(1, Math.round((Date.parse(lastDay) - Date.parse(fromDay)) / DAY_MS) + 1) };
}

/** Puts Google's spend on the rows, and adds a row for anything that cost money or was shown but has no visit in view, so no spend and no new campaign is hidden. */
export function addSpend(rows: CampaignAnalyticsRowDto[], spend: AdSpend, groupBy: AdSpendLevel): CampaignAnalyticsRowDto[] {
  const left = new Map(spend.groups.map((g) => [g.key, g]));
  const out = rows.map((row) => {
    const group = row.fromAds ? left.get(row.key) : undefined;
    if (!group) return row;
    left.delete(row.key);
    const name = groupBy === 'campaign' ? group.campaignName : groupBy === 'adGroup' ? group.adGroupName : null;
    return {
      ...row,
      // Google's own name helps where the name list does not have the id yet.
      label: row.label === row.key ? (name ?? row.label) : row.label,
      campaignName: row.campaignName ?? group.campaignName,
      adGroupName: row.adGroupName ?? group.adGroupName,
      spend: group.spend,
    };
  });
  for (const group of left.values()) {
    const row = toRow(
      { key: group.key, campaignId: group.campaignId, adGroupId: group.adGroupId, visits: 0, bots: 0, engaged: 0, reachedPost: 0, signups: 0, posted: 0, paid: 0, revenuePaise: 0 },
      groupBy,
    );
    const name = groupBy === 'campaign' ? group.campaignName : groupBy === 'adGroup' ? group.adGroupName : null;
    out.push({
      ...row,
      label: row.label === row.key ? (name ?? row.label) : row.label,
      campaignName: row.campaignName ?? group.campaignName,
      adGroupName: row.adGroupName ?? group.adGroupName,
      spend: group.spend,
    });
  }
  return out;
}

const rate = (part: number, whole: number): number => (whole > 0 ? part / whole : 0);

const SORT_VALUE: Record<CampaignAnalyticsSortColumn, (r: CampaignAnalyticsRowDto) => number | string> = {
  label: (r) => r.label.toLowerCase(),
  visits: (r) => r.visits,
  bots: (r) => r.bots,
  engaged: (r) => r.engaged,
  reachedPost: (r) => r.reachedPost,
  signups: (r) => r.signups,
  posted: (r) => r.posted,
  paid: (r) => r.paid,
  revenue: (r) => r.revenue,
  signupRate: (r) => rate(r.signups, r.visits),
  postedRate: (r) => rate(r.posted, r.visits),
  paidRate: (r) => rate(r.paid, r.visits),
  spend: (r) => r.spend ?? -1,
  // Money spent and nothing posted is the worst cost per ad, so it sorts above every number; rows with no spend go below.
  costPerPost: (r) => (r.spend === null ? -1 : r.posted > 0 ? r.spend / r.posted : Number.MAX_VALUE),
};

/** Search, conversion and minimum-visit filters, then the sort and limit. In memory, because the
 * label (a campaign's name) is not in the database and the group count is small. */
export function shapeRows(
  rows: CampaignAnalyticsRowDto[],
  q: CampaignAnalyticsQueryDto,
): { rows: CampaignAnalyticsRowDto[]; matched: CampaignAnalyticsRowDto[]; truncated: boolean } {
  const search = q.search?.trim().toLowerCase();
  let out = rows.filter((r) => {
    if (search && !r.label.toLowerCase().includes(search) && !r.key.toLowerCase().includes(search)) return false;
    if (q.minVisits && r.visits < q.minVisits) return false;
    const converted = r.signups > 0 || r.posted > 0 || r.paid > 0;
    if (q.converted === 'yes' && !converted) return false;
    if (q.converted === 'no' && converted) return false;
    return true;
  });

  const [column, direction] = parseSort(q.sort);
  const value = SORT_VALUE[column];
  out = [...out].sort((a, b) => {
    const av = value(a);
    const bv = value(b);
    const order = av < bv ? -1 : av > bv ? 1 : 0;
    // Ties fall back to visits then label, so the order is stable between reloads.
    return (direction === 'asc' ? order : -order) || b.visits - a.visits || a.label.localeCompare(b.label);
  });

  const limit = q.limit ?? DEFAULT_LIMIT;
  return { rows: out.slice(0, limit), matched: out, truncated: out.length > limit };
}

export function parseSort(sort: string | undefined): [CampaignAnalyticsSortColumn, 'asc' | 'desc'] {
  const match = /^([a-zA-Z]+)_(asc|desc)$/.exec(sort ?? '');
  if (match && match[1] in SORT_VALUE) return [match[1] as CampaignAnalyticsSortColumn, match[2] as 'asc' | 'desc'];
  return ['visits', 'desc'];
}

@Injectable()
export class CampaignAnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly adsSpend: GoogleAdsSpendProvider,
  ) {}

  private async readSpend(q: CampaignAnalyticsQueryDto, from: Date, to: Date, now: Date): Promise<{ summary: CampaignAnalyticsAdSpend; spend: AdSpend | null }> {
    const { fromDay, toDay, days } = spendDays(from, to, now);
    const none = (status: CampaignAnalyticsAdSpend['status']) => ({ summary: { status, total: null, days }, spend: null });
    if (q.paid === 'organic' || q.paid === 'meta') return none('not_applicable');
    if (!this.adsSpend.isConfigured()) return none('not_configured');
    const groupBy = q.groupBy ?? 'campaign';
    const level = groupBy === 'source' || groupBy === 'landing' ? null : groupBy;
    const spend = await this.adsSpend.spend({ fromDay, toDay, level, campaignId: q.campaignId, adGroupId: q.adGroupId });
    return spend ? { summary: { status: 'ok', total: spend.total, days }, spend } : none('unavailable');
  }

  async report(query: CampaignAnalyticsQueryDto, now: Date = new Date()): Promise<CampaignAnalyticsDto> {
    const to = query.to ? new Date(query.to) : now;
    const from = query.from ? new Date(query.from) : new Date(to.getTime() - 7 * DAY_MS);
    const groupBy = query.groupBy ?? 'campaign';

    const [raw, { summary, spend }] = await Promise.all([
      this.prisma.$queryRaw<RawRow[]>(buildCampaignAnalyticsSql({ ...query, groupBy }, from, to)),
      this.readSpend(query, from, to, now),
    ]);
    const visitRows = raw.map((r) => toRow(r, groupBy));
    const all = spend && groupBy !== 'source' && groupBy !== 'landing' ? addSpend(visitRows, spend, groupBy) : visitRows;
    const { rows, matched, truncated } = shapeRows(all, query);
    // Totals cover every row that matches the filters, not only the page shown.
    const total = (pick: (r: CampaignAnalyticsRowDto) => number) => matched.reduce((s, r) => s + pick(r), 0);

    return {
      from: from.toISOString(),
      to: to.toISOString(),
      groupBy,
      attribution: usesFirstClick({ ...query, groupBy }) ? 'first_click' : 'visit',
      rows,
      truncated,
      totals: {
        visits: total((r) => r.visits),
        bots: total((r) => r.bots),
        engaged: total((r) => r.engaged),
        reachedPost: total((r) => r.reachedPost),
        signups: total((r) => r.signups),
        posted: total((r) => r.posted),
        paid: total((r) => r.paid),
        revenue: total((r) => r.revenue),
        spend: matched.some((r) => r.spend !== null) ? total((r) => r.spend ?? 0) : null,
        adPosted: total((r) => (r.spend === null ? 0 : r.posted)),
      },
      adSpend: summary,
    };
  }
}
