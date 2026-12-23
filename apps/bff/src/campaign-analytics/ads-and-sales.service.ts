import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ListingCategory } from '@bhavano/types';
import type { AdsAndSalesDto, SalesBuyer, SalesPlatform, SalesSource, SalesType } from '@bhavano/types/adsAndSales';
import { dayInZone, zonedDayEnd, zonedDayStart } from '@bhavano/types/zonedTime';
import { csvLine } from '../admin/page-visit-csv';
import { SharedQueryCache } from '../admin/shared-query-cache';
import { CAMPAIGN_NAMES } from '../ads/campaign-names';
import { GoogleAdsSpendProvider } from '../ads/google-ads-spend.provider';
import { BULK_IMPORT_OWNER_PHONE } from '../listings/bulk-import-owner';
import { MARKET } from '../market/market-config';
import { PrismaService } from '../prisma/prisma.service';
import type { AdsAndSalesQueryDto } from './ads-and-sales.dto';
import {
  addDays,
  buildReport,
  dailyRows,
  resolveRange,
  type DailyCount,
  type DailySales,
  type ReportData,
  type ReportOptions,
  type ReportRange,
} from './ads-and-sales.report';
import { isMetaId } from './campaign-analytics.service';

interface CountRow {
  day: string;
  campaignId: string | null;
  count: bigint | number;
}

interface SalesRow extends CountRow {
  currency: string;
  amount: bigint | number;
  hour: number;
  type: SalesType;
  source: SalesSource;
  platform: SalesPlatform;
  buyer: SalesBuyer;
}

interface RefundRow {
  day: string;
  campaignId: string | null;
  currency: string;
  amount: bigint | number;
}

interface PostRow extends CountRow {
  category: ListingCategory;
}

/** The market's calendar day of a UTC timestamp column. */
export const marketDay = (column: Prisma.Sql) => Prisma.sql`to_char(${column} AT TIME ZONE 'UTC' AT TIME ZONE ${MARKET.timeZone}, 'YYYY-MM-DD')`;

/** `boostDays` on a posting fee means Featured was paid for in the same payment. */
const SALES_TYPE = Prisma.sql`CASE
      WHEN p."purpose" = 'listing_publish' AND p."boostDays" IS NOT NULL THEN 'fee_and_featured'
      WHEN p."purpose" = 'listing_publish' THEN 'fee'
      WHEN p."purpose" = 'listing_boost' THEN 'featured'
      WHEN p."purpose" IN ('buyer_premium', 'agent_pro', 'seller_slot_pack') THEN 'plan'
      ELSE 'extras' END`;

/** The buyer's first landing. An ad click is judged as in Campaign analytics; a campaign id of 15 digits or more is Meta's (`isMetaId`).
 * `bhavano_web` is the app link on our own website. */
const SALES_SOURCE = Prisma.sql`CASE
      WHEN u."acquisitionMedium" = 'paid_social' OR u."acquisitionCampaignId" ~ '^[0-9]{15,}$' THEN 'meta_ads'
      WHEN u."acquisitionGclid" IS NOT NULL OR u."acquisitionCampaignId" IS NOT NULL OR u."acquisitionMedium" = 'cpc' THEN 'google_ads'
      WHEN u."acquisitionSource" IN ('google-play', 'bhavano_web') THEN 'app_store'
      WHEN COALESCE(u."acquisitionSource", 'direct') <> 'direct' THEN 'other_link'
      ELSE 'direct' END`;

/** Apple takes the money only on an iPhone, where nothing else is allowed to, so any other app sale is Android. */
const SALES_PLATFORM = Prisma.sql`CASE
      WHEN p."provider" = 'apple' THEN 'ios'
      WHEN p."platform" = 'app' THEN 'android'
      ELSE 'web_or_unknown' END`;

const SALES_BUYER = Prisma.sql`CASE WHEN EXISTS (
        SELECT 1 FROM "Payment" e
        WHERE e."userId" = p."userId" AND e."status" IN ('paid', 'refunded') AND e."amount" > 0
          AND (e."paidAt" < p."paidAt" OR (e."paidAt" = p."paidAt" AND e."id" < p."id"))
      ) THEN 'repeat' ELSE 'new' END`;

/** Money received, on the day it was paid, by the campaign of the buyer's first ad click. Free and referral orders (amount 0) are not sales.
 * A refunded sale stays, and its refund is counted on its own day; one marked refunded with no refund on record is left out instead. */
export function salesSql(from: Date, to: Date): Prisma.Sql {
  return Prisma.sql`
    SELECT ${marketDay(Prisma.sql`p."paidAt"`)} AS "day", u."acquisitionCampaignId" AS "campaignId", p."currency",
           ${SALES_TYPE} AS "type", ${SALES_SOURCE} AS "source", ${SALES_PLATFORM} AS "platform", ${SALES_BUYER} AS "buyer",
           extract(hour FROM p."paidAt" AT TIME ZONE 'UTC' AT TIME ZONE ${MARKET.timeZone})::int AS "hour",
           sum(p."amount") AS "amount", count(*) AS "count"
    FROM "Payment" p
    JOIN "User" u ON u."id" = p."userId"
    WHERE (p."status" = 'paid' OR (p."status" = 'refunded' AND EXISTS (SELECT 1 FROM "PaymentRefund" r WHERE r."paymentId" = p."id")))
      AND p."amount" > 0 AND p."paidAt" >= ${from} AND p."paidAt" <= ${to}
    GROUP BY 1, 2, 3, 4, 5, 6, 7, 8`;
}

/** Money given back, on the day it was, by the campaign that brought the buyer. */
export function refundsSql(from: Date, to: Date): Prisma.Sql {
  return Prisma.sql`
    SELECT ${marketDay(Prisma.sql`r."refundedAt"`)} AS "day", u."acquisitionCampaignId" AS "campaignId", p."currency", sum(r."amount") AS "amount"
    FROM "PaymentRefund" r
    JOIN "Payment" p ON p."id" = r."paymentId"
    JOIN "User" u ON u."id" = p."userId"
    WHERE r."refundedAt" >= ${from} AND r."refundedAt" <= ${to}
    GROUP BY 1, 2, 3`;
}

const CSV_HEADER = ['date', 'campaign_id', 'campaign', 'spend', 'clicks', 'signups', 'ads_posted', 'payments', 'sales', 'refunds', 'currency'];
const cents = (amount: number | null) => amount && Math.round(amount * 100) / 100;

/** Accounts someone actually logged in to, as in Campaign analytics: imported owners awaiting a claim are not sign-ups. */
export function signupsSql(from: Date, to: Date): Prisma.Sql {
  return Prisma.sql`
    SELECT ${marketDay(Prisma.sql`u."createdAt"`)} AS "day", u."acquisitionCampaignId" AS "campaignId", count(*) AS "count"
    FROM "User" u
    WHERE u."createdAt" >= ${from} AND u."createdAt" <= ${to}
      AND EXISTS (SELECT 1 FROM "LoginEvent" le WHERE le."userId" = u."id")
    GROUP BY 1, 2`;
}

/** Ads posted by users, by category. Bulk imports are stored as `direct` too, so they are told apart by their owner, as in the Listings
 * screen's "Hide bulk imports". Counts ads, where Campaign analytics counts people who posted. */
export function postsSql(from: Date, to: Date): Prisma.Sql {
  return Prisma.sql`
    SELECT ${marketDay(Prisma.sql`l."createdAt"`)} AS "day", u."acquisitionCampaignId" AS "campaignId", l."category"::text AS "category", count(*) AS "count"
    FROM "Listing" l
    JOIN "User" u ON u."id" = l."ownerId"
    WHERE l."source" = 'direct' AND u."phone" IS DISTINCT FROM ${BULK_IMPORT_OWNER_PHONE} AND l."publishState" <> 'awaiting_claim' AND l."createdAt" >= ${from} AND l."createdAt" <= ${to}
    GROUP BY 1, 2, 3`;
}

/** Facebook and Instagram campaigns share the column; this page is about Google's. */
const googleCampaign = (id: string | null) => (id && !isMetaId(id) ? id : null);
const toCount = (r: CountRow): DailyCount => ({ day: r.day, campaignId: googleCampaign(r.campaignId), count: Number(r.count) });

@Injectable()
export class AdsAndSalesService {
  private readonly cache = new SharedQueryCache(60_000, 2);

  constructor(
    private readonly prisma: PrismaService,
    private readonly adsSpend: GoogleAdsSpendProvider,
  ) {}

  private readDatabase(fromDay: string, toDay: string): Promise<Pick<ReportData, 'sales' | 'refunds' | 'signups' | 'posts'>> {
    return this.cache.get(`${fromDay}|${toDay}`, async () => {
      const from = new Date(zonedDayStart(fromDay, MARKET.timeZone));
      const to = new Date(zonedDayEnd(toDay, MARKET.timeZone));
      const [sales, refunds, signups, posts] = await Promise.all([
        this.prisma.$queryRaw<SalesRow[]>(salesSql(from, to)),
        this.prisma.$queryRaw<RefundRow[]>(refundsSql(from, to)),
        this.prisma.$queryRaw<CountRow[]>(signupsSql(from, to)),
        this.prisma.$queryRaw<PostRow[]>(postsSql(from, to)),
      ]);
      return {
        sales: sales.map(
          (r): DailySales => ({
            day: r.day,
            hour: r.hour,
            campaignId: googleCampaign(r.campaignId),
            currency: r.currency,
            amount: Number(r.amount) / 100,
            payments: Number(r.count),
            type: r.type,
            source: r.source,
            platform: r.platform,
            buyer: r.buyer,
          }),
        ),
        refunds: refunds.map((r) => ({ day: r.day, campaignId: googleCampaign(r.campaignId), currency: r.currency, amount: Number(r.amount) / 100 })),
        signups: signups.map(toCount),
        posts: posts.map((r) => ({ ...toCount(r), category: r.category })),
      };
    });
  }

  async report(query: AdsAndSalesQueryDto, now: Date = new Date()): Promise<AdsAndSalesDto> {
    const range = resolveRange(query, dayInZone(now, MARKET.timeZone));
    const configured = this.adsSpend.isConfigured();
    // Averages by hour leave today out, as every average does.
    const lastWholeDay = range.to === range.today ? addDays(range.to, -1) : range.to;
    const [database, spend, hourly, devices, conversions] = await Promise.all([
      this.readDatabase(range.readFrom, range.to),
      configured ? this.adsSpend.dailySpend(range.readFrom, range.to) : null,
      !configured ? null : lastWholeDay < range.from ? [] : this.adsSpend.hourlySpend(range.from, lastWholeDay),
      configured ? this.adsSpend.deviceSpend(range.from, range.to) : null,
      configured ? this.adsSpend.conversions(range.from, range.to) : null,
    ]);
    return buildReport({ ...database, spend, hourly, devices, conversions }, this.options(query, range, !configured ? 'not_configured' : spend ? 'ok' : 'unavailable'));
  }

  /** The day-by-campaign figures behind the page. Refused when Google does not answer: a saved file with no spend in it would mislead later. */
  async csv(query: AdsAndSalesQueryDto, now: Date = new Date()): Promise<{ filename: string; content: string }> {
    const range = resolveRange(query, dayInZone(now, MARKET.timeZone));
    const configured = this.adsSpend.isConfigured();
    const [database, spend] = await Promise.all([
      this.readDatabase(range.readFrom, range.to),
      configured ? this.adsSpend.dailySpend(range.readFrom, range.to) : null,
    ]);
    if (configured && !spend) throw new ServiceUnavailableException('Google Ads did not answer.');
    const data: ReportData = { ...database, spend, hourly: null, devices: null, conversions: null };
    const rows = dailyRows(data, this.options(query, range, spend ? 'ok' : 'not_configured')).map((r) =>
      csvLine([r.day, r.id, r.name, cents(r.spend), r.clicks, r.signups, r.adsPosted, r.payments, cents(r.sales), cents(r.refunds), MARKET.currency]),
    );
    return { filename: `ads-and-sales-${MARKET.id}-${range.from}-to-${range.to}.csv`, content: csvLine(CSV_HEADER) + rows.join('') };
  }

  private options(query: AdsAndSalesQueryDto, range: ReportRange, spendStatus: ReportOptions['spendStatus']): ReportOptions {
    return { range, campaignIds: query.campaigns?.split(',') ?? [], currency: MARKET.currency, spendStatus, nameFor: (id) => CAMPAIGN_NAMES[id] };
  }
}
