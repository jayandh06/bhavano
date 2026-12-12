import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MARKET_TIME_ZONE } from '../market/market-config';

/** A `pending_checkout` listing has no expiry (see docs/plans/
 * pending-checkout-payment-reminder.md) — nothing else ever tells the owner it's waiting unless
 * they happen to come back on their own. 3h, not a day, because this is a same-day
 * cart-abandonment nudge: intent is highest soon after leaving, unlike `ListingPostedReminderJob`'s
 * later return-visit nudge for an ad that's already live. Hourly cron (not daily, like the other
 * seller-jobs) so a listing is caught within an hour of crossing the 3h mark, regardless of what
 * time of day it was created.
 *
 * Deliberately open-ended (`createdAt <= now - 3h`, no upper bound) rather than a closed 3-4h
 * band — a closed band gives each listing exactly one eligible hourly run ever; miss that one
 * run (the container was mid-deploy, a DB hiccup, anything) and every later run's window has
 * already moved past it, so it silently never gets reminded at all. The dedup check below
 * (`notificationLogs: none`) is what actually prevents a double-send, so the window doesn't need
 * to — self-heals instead: any still-pending, never-notified listing is caught on the very next
 * run no matter how long it's been stuck. */
const MIN_AGE_HOURS = 3;
/** Older ads are left alone. Without this, an ad nobody could reach (a phone-only seller while the
 * preview WhatsApp template was unconfigured) would get its first reminder weeks later, the moment
 * a channel starts working. A week still leaves room for missed runs. */
const MAX_AGE_DAYS = 7;
const REMINDER_KIND = 'pending_checkout_reminder';

/** Follow-ups to the 3h reminder, about 24h and 72h after the Preview save
 * (docs/plans/unpublished-preview-reminder-sequence.md). Each is timed from the previous stage's
 * log row, so a stage is never sent unless the one before it actually reached the seller. The
 * upper bound stops a stage from firing long after the previous one, e.g. for ads reminded before
 * the follow-ups existed. */
export const FOLLOW_UP_STAGES = [
  { stage: 2, kind: 'pending_checkout_reminder_2', after: REMINDER_KIND, minHours: 21, maxHours: 48 },
  { stage: 3, kind: 'pending_checkout_reminder_3', after: 'pending_checkout_reminder_2', minHours: 48, maxHours: 96 },
] as const;

/** One kind per stage, for counting how many reminders an ad has had. */
export const PENDING_CHECKOUT_REMINDER_KINDS = [REMINDER_KIND, ...FOLLOW_UP_STAGES.map((s) => s.kind)] as const;

/** Every stage re-checks this at send time. An ad an admin published is no longer
 * `pending_checkout`; one an admin flagged (rejected) or deactivated, or that the owner marked
 * sold/rented, is not something to ask the seller to finish. */
const STILL_WAITING = {
  publishState: 'pending_checkout',
  status: 'active',
  moderationState: 'approved',
} satisfies Prisma.ListingWhereInput;

/** Reminders go out between 09:00 and 21:00 market time only; a run outside that sends nothing, and
 * the next daytime run picks the same ads up (every stage's window is wider than the night). */
const SEND_FROM_HOUR = 9;
const SEND_UNTIL_HOUR = 21;

function marketHour(now: Date): number {
  const hour = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: MARKET_TIME_ZONE })
    .format(now);
  return Number(hour);
}

@Injectable()
export class PendingCheckoutReminderJob {
  private readonly logger = new Logger(PendingCheckoutReminderJob.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** 20 minutes past the hour — `outreach-campaign.job.ts` already owns the top of the hour. */
  @Cron('20 * * * *', { timeZone: MARKET_TIME_ZONE })
  async runHourly(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.sendReminders();
    } catch (error) {
      this.logger.error(
        'Pending checkout reminder job failed',
        error instanceof Error ? error.stack : String(error),
      );
    } finally {
      this.running = false;
    }
  }

  /** `now` is a parameter (not `new Date()` inline) so a manual test run can land exactly in the
   * window for one specific listing without faking the system clock or its `createdAt`. */
  async sendReminders(now: Date = new Date()): Promise<void> {
    const hourNow = marketHour(now);
    if (hourNow < SEND_FROM_HOUR || hourNow >= SEND_UNTIL_HOUR) return;

    const hour = 60 * 60 * 1000;
    const cutoff = new Date(now.getTime() - MIN_AGE_HOURS * hour);
    const oldest = new Date(now.getTime() - MAX_AGE_DAYS * 24 * hour);

    // Stage 1: the first reminder, 3h after the ad was saved.
    await this.sendStage(1, REMINDER_KIND, {
      // Current state, not a snapshot — a listing paid for (or published by an admin) in the
      // meantime is naturally excluded without this job needing to know anything about Payment rows.
      ...STILL_WAITING,
      // The dedup check below prevents a double-send, not this filter; the 7-day floor only
      // stops a late first reminder for a long-abandoned ad (see MAX_AGE_DAYS).
      createdAt: { lte: cutoff, gte: oldest },
      notificationLogs: { none: { kind: REMINDER_KIND } },
    });

    for (const s of FOLLOW_UP_STAGES) {
      await this.sendStage(s.stage, s.kind, {
        ...STILL_WAITING,
        AND: [
          {
            notificationLogs: {
              some: {
                kind: s.after,
                sentAt: { lte: new Date(now.getTime() - s.minHours * hour), gte: new Date(now.getTime() - s.maxHours * hour) },
              },
            },
          },
          { notificationLogs: { none: { kind: s.kind } } },
        ],
      });
    }
  }

  private async sendStage(stage: 1 | 2 | 3, kind: string, where: Prisma.ListingWhereInput): Promise<void> {
    const listings = await this.prisma.listing.findMany({
      where,
      include: {
        owner: { select: { id: true, email: true, phone: true, name: true } },
      },
    });

    for (const listing of listings) {
      try {
        // The seller already posted a different ad since saving this one (most often "Start over",
        // which takes a new id): reminding them to finish the old copy would read as a mistake.
        // Not logged, so the check simply repeats on later runs until the ad ages out of every stage.
        const postedAnother = await this.prisma.listing.count({
          where: { ownerId: listing.ownerId, id: { not: listing.id }, publishedAt: { gte: listing.createdAt } },
        });
        if (postedAnother > 0) continue;

        const channels = await this.notifications.notifyPendingCheckoutReminder(
          listing.owner.id,
          listing.owner,
          listing.title,
          listing.id,
          listing.previewOnly,
          stage,
        );
        if (channels.length === 0) continue;
        // One row per channel — an owner reached on push, email, AND WhatsApp gets three, same
        // convention AdminService.sendBoostPromotion already established for its own
        // every-channel-the-owner-has send.
        await this.prisma.listingNotificationLog.createMany({
          data: channels.map(({ channel, messageId }) => ({
            listingId: listing.id,
            kind,
            channel,
            providerMessageId: messageId ?? null,
          })),
        });
      } catch (error) {
        this.logger.warn(
          `Failed ${kind} for listing ${listing.id}: ${error instanceof Error ? error.message : error}`,
        );
      }
    }

    if (listings.length > 0) {
      this.logger.log(`Sent ${kind} reminders for ${listings.length} listing(s)`);
    }
  }
}
