import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ChannelsDto } from '@bhavano/types/channels';
import { dayInZone, zonedDayEnd, zonedDayStart } from '@bhavano/types/zonedTime';
import { SharedQueryCache } from '../admin/shared-query-cache';
import { BULK_IMPORT_OWNER_PHONE } from '../listings/bulk-import-owner';
import { MARKET } from '../market/market-config';
import { PrismaService } from '../prisma/prisma.service';
import type { AdsAndSalesQueryDto } from './ads-and-sales.dto';
import { resolveRange } from './ads-and-sales.report';
import { marketDay } from './ads-and-sales.service';
import { buildChannels, channelOf, VISITS_KNOWN_FROM, type ChannelsData, type Origin } from './channels.report';

interface OriginRow extends Origin {
  day: string;
  count: bigint | number;
}

/** The person's first landing, saved at sign-up. */
const PERSON_ORIGIN = Prisma.sql`u."acquisitionSource" AS "source", u."acquisitionMedium" AS "medium",
           (u."acquisitionGclid" IS NOT NULL OR u."acquisitionCampaignId" IS NOT NULL) AS "adClick",
           COALESCE(u."acquisitionCampaignId" ~ '^[0-9]{15,}$', false) AS "metaCampaign", false AS "app"`;

/** Visits a real browser (or our app) confirmed. */
export function channelVisitsSql(from: Date, to: Date): Prisma.Sql {
  return Prisma.sql`
    SELECT ${marketDay(Prisma.sql`v."createdAt"`)} AS "day", v."source", v."medium",
           (v."gclid" IS NOT NULL OR v."campaignId" IS NOT NULL) AS "adClick",
           COALESCE(v."campaignId" ~ '^[0-9]{15,}$', false) AS "metaCampaign",
           (v."deviceType" IS NOT DISTINCT FROM 'mobile_app') AS "app",
           (v."ipCountry" IS DISTINCT FROM ${MARKET.name}) AS "abroad", count(*) AS "count"
    FROM "Visit" v
    WHERE v."createdAt" >= ${from} AND v."createdAt" <= ${to} AND v."jsConfirmedAt" IS NOT NULL AND v."isBot" IS NOT TRUE
    GROUP BY 1, 2, 3, 4, 5, 6, 7`;
}

/** The three below count the same accounts, listings and payments as Ads and sales, so the two pages agree. */
export function channelSignupsSql(from: Date, to: Date): Prisma.Sql {
  return Prisma.sql`
    SELECT ${marketDay(Prisma.sql`u."createdAt"`)} AS "day", ${PERSON_ORIGIN}, count(*) AS "count"
    FROM "User" u
    WHERE u."createdAt" >= ${from} AND u."createdAt" <= ${to}
      AND EXISTS (SELECT 1 FROM "LoginEvent" le WHERE le."userId" = u."id")
    GROUP BY 1, 2, 3, 4, 5`;
}

export function channelListingsSql(from: Date, to: Date): Prisma.Sql {
  return Prisma.sql`
    SELECT ${marketDay(Prisma.sql`l."createdAt"`)} AS "day", ${PERSON_ORIGIN}, count(*) AS "count"
    FROM "Listing" l
    JOIN "User" u ON u."id" = l."ownerId"
    WHERE l."source" = 'direct' AND u."phone" IS DISTINCT FROM ${BULK_IMPORT_OWNER_PHONE} AND l."publishState" <> 'awaiting_claim'
      AND l."createdAt" >= ${from} AND l."createdAt" <= ${to}
    GROUP BY 1, 2, 3, 4, 5`;
}

export function channelSalesSql(from: Date, to: Date): Prisma.Sql {
  return Prisma.sql`
    SELECT ${marketDay(Prisma.sql`p."paidAt"`)} AS "day", ${PERSON_ORIGIN}, count(*) AS "count", sum(p."amount") AS "amount"
    FROM "Payment" p
    JOIN "User" u ON u."id" = p."userId"
    WHERE (p."status" = 'paid' OR (p."status" = 'refunded' AND EXISTS (SELECT 1 FROM "PaymentRefund" r WHERE r."paymentId" = p."id")))
      AND p."amount" > 0 AND p."currency" = ${MARKET.currency} AND p."paidAt" >= ${from} AND p."paidAt" <= ${to}
    GROUP BY 1, 2, 3, 4, 5`;
}

@Injectable()
export class ChannelsService {
  private readonly cache = new SharedQueryCache(60_000, 2);

  constructor(private readonly prisma: PrismaService) {}

  private read(fromDay: string, toDay: string): Promise<ChannelsData> {
    return this.cache.get(`${fromDay}|${toDay}`, async () => {
      const start = (day: string) => new Date(zonedDayStart(day, MARKET.timeZone));
      const from = start(fromDay);
      const to = new Date(zonedDayEnd(toDay, MARKET.timeZone));
      const visitsFrom = fromDay > VISITS_KNOWN_FROM ? from : start(VISITS_KNOWN_FROM);
      const [visits, signups, listings, sales] = await Promise.all([
        this.prisma.$queryRaw<(OriginRow & { abroad: boolean })[]>(channelVisitsSql(visitsFrom, to)),
        this.prisma.$queryRaw<OriginRow[]>(channelSignupsSql(from, to)),
        this.prisma.$queryRaw<OriginRow[]>(channelListingsSql(from, to)),
        this.prisma.$queryRaw<(OriginRow & { amount: bigint | number })[]>(channelSalesSql(from, to)),
      ]);
      const row = (r: OriginRow) => ({ day: r.day, channel: channelOf(r), count: Number(r.count) });
      return {
        // An ad only runs in the market's own country, so an ad click whose address says otherwise is still a visitor we paid for.
        visits: visits.map((r) => {
          const { channel, ...rest } = row(r);
          return { ...rest, channel, abroad: r.abroad && channel !== 'google_ads' && channel !== 'meta_ads' };
        }),
        signups: signups.map(row),
        listings: listings.map(row),
        sales: sales.map((r) => ({ ...row(r), amount: Number(r.amount) / 100 })),
      };
    });
  }

  async report(query: AdsAndSalesQueryDto, now: Date = new Date()): Promise<ChannelsDto> {
    const range = resolveRange(query, dayInZone(now, MARKET.timeZone));
    return buildChannels(await this.read(range.compare?.previousFrom ?? range.from, range.to), range);
  }
}
