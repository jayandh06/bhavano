import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ListingCategory } from '@bhavano/types';
import type { AdsAndSalesDto } from '@bhavano/types/adsAndSales';
import { dayInZone, zonedDayEnd, zonedDayStart } from '@bhavano/types/zonedTime';
import { SharedQueryCache } from '../admin/shared-query-cache';
import { CAMPAIGN_NAMES } from '../ads/campaign-names';
import { GoogleAdsSpendProvider } from '../ads/google-ads-spend.provider';
import { BULK_IMPORT_OWNER_PHONE } from '../listings/bulk-import-owner';
import { MARKET } from '../market/market-config';
import { PrismaService } from '../prisma/prisma.service';
import type { AdsAndSalesQueryDto } from './ads-and-sales.dto';
import { buildReport, resolveRange, type DailyCount, type DailySales, type ReportData } from './ads-and-sales.report';
import { isMetaId } from './campaign-analytics.service';

interface CountRow {
  day: string;
  campaignId: string | null;
  count: bigint | number;
}

interface SalesRow extends CountRow {
  currency: string;
  amount: bigint | number;
}

interface PostRow extends CountRow {
  category: ListingCategory;
}

/** The market's calendar day of a UTC timestamp column. */
const marketDay = (column: Prisma.Sql) => Prisma.sql`to_char(${column} AT TIME ZONE 'UTC' AT TIME ZONE ${MARKET.timeZone}, 'YYYY-MM-DD')`;

/** Money received, on the day it was paid, by the campaign of the buyer's first ad click. Free and referral orders (amount 0) are not sales. */
export function salesSql(from: Date, to: Date): Prisma.Sql {
  return Prisma.sql`
    SELECT ${marketDay(Prisma.sql`p."paidAt"`)} AS "day", u."acquisitionCampaignId" AS "campaignId", p."currency",
           sum(p."amount") AS "amount", count(*) AS "count"
    FROM "Payment" p
    JOIN "User" u ON u."id" = p."userId"
    WHERE p."status" = 'paid' AND p."amount" > 0 AND p."paidAt" >= ${from} AND p."paidAt" <= ${to}
    GROUP BY 1, 2, 3`;
}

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

  private readDatabase(fromDay: string, toDay: string): Promise<Omit<ReportData, 'spend'>> {
    return this.cache.get(`${fromDay}|${toDay}`, async () => {
      const from = new Date(zonedDayStart(fromDay, MARKET.timeZone));
      const to = new Date(zonedDayEnd(toDay, MARKET.timeZone));
      const [sales, signups, posts] = await Promise.all([
        this.prisma.$queryRaw<SalesRow[]>(salesSql(from, to)),
        this.prisma.$queryRaw<CountRow[]>(signupsSql(from, to)),
        this.prisma.$queryRaw<PostRow[]>(postsSql(from, to)),
      ]);
      return {
        sales: sales.map(
          (r): DailySales => ({ day: r.day, campaignId: googleCampaign(r.campaignId), currency: r.currency, amount: Number(r.amount) / 100, payments: Number(r.count) }),
        ),
        signups: signups.map(toCount),
        posts: posts.map((r) => ({ ...toCount(r), category: r.category })),
      };
    });
  }

  async report(query: AdsAndSalesQueryDto, now: Date = new Date()): Promise<AdsAndSalesDto> {
    const range = resolveRange(query, dayInZone(now, MARKET.timeZone));
    const configured = this.adsSpend.isConfigured();
    const [database, spend] = await Promise.all([
      this.readDatabase(range.readFrom, range.to),
      configured ? this.adsSpend.dailySpend(range.readFrom, range.to) : null,
    ]);
    return buildReport(
      { ...database, spend },
      {
        range,
        campaignIds: query.campaigns?.split(',') ?? [],
        currency: MARKET.currency,
        spendStatus: !configured ? 'not_configured' : spend ? 'ok' : 'unavailable',
        nameFor: (id) => CAMPAIGN_NAMES[id],
      },
    );
  }
}
