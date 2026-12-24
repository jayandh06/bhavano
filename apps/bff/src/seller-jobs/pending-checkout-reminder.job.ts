import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import type { Prisma } from '@prisma/client';
import type { SendPostedNotificationResponseDto, SendPostedNotificationResultDto } from '@bhavano/types';
import { PAYMENT_REMINDER_GAP_HOURS, RECENT_CHECKOUT_MINUTES } from '@bhavano/types/bulkPublish';
import { autoReleaseTime, NUDGE_MIN_GAP_HOURS, type UnpaidAdReleaseSettings } from '@bhavano/types/unpaidAdRelease';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MARKET, MARKET_TIME_ZONE } from '../market/market-config';
import { isSellerMessagingHour } from './messaging-hours';
import { UnpaidAdReleaseSettingsService } from './unpaid-ad-release-settings.service';

/** A `pending_checkout` listing has no expiry (see docs/plans/
 * pending-checkout-payment-reminder.md) — nothing else ever tells the owner it's waiting unless
 * they happen to come back on their own. 3h, not a day, because this is a same-day
 * cart-abandonment nudge: intent is highest soon after leaving, unlike `ListingPostedReminderJob`'s
 * later return-visit nudge for an ad that's already live. Hourly cron (not daily, like the other
 * seller-jobs) so a listing is caught within an hour of crossing each mark, regardless of what
 * time of day it was created. The hours (3, 24 and 72 by default) are admin settings, see
 * docs/plans/auto-release-unpaid-ads.md.
 *
 * Deliberately open-ended (`createdAt <= now - N hours`) rather than a closed one-hour
 * band — a closed band gives each listing exactly one eligible hourly run ever; miss that one
 * run (the container was mid-deploy, a DB hiccup, anything) and every later run's window has
 * already moved past it, so it silently never gets reminded at all. The dedup check below
 * (`notificationLogs: none`) is what actually prevents a double-send, so the window doesn't need
 * to — self-heals instead: any still-pending, never-notified listing is caught on the very next
 * run no matter how long it's been stuck. */
/** Older ads are left alone. Without this, an ad nobody could reach (a phone-only seller while the
 * preview WhatsApp template was unconfigured) would get its first reminder weeks later, the moment
 * a channel starts working. A week still leaves room for missed runs. */
const MAX_AGE_DAYS = 7;
const REMINDER_KIND = 'pending_checkout_reminder';

/** The second and third nudge. Each only goes once the one before it has a log row, so a stage is never sent unless the earlier one
 * actually reached the seller. */
export const FOLLOW_UP_STAGES = [
  { stage: 2, kind: 'pending_checkout_reminder_2', after: REMINDER_KIND, setting: 'nudge2AfterHours' },
  { stage: 3, kind: 'pending_checkout_reminder_3', after: 'pending_checkout_reminder_2', setting: 'nudge3AfterHours' },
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

const OWNER_INCLUDE = { owner: { select: { id: true, email: true, phone: true, name: true } } } satisfies Prisma.ListingInclude;
type ReminderListing = Prisma.ListingGetPayload<{ include: typeof OWNER_INCLUDE }>;

/** Why a reminder did not go, or null when it did. */
type SkipReason = 'already_sent' | 'posted_another' | 'unreachable';
const SKIP_TEXT: Record<SkipReason, string> = {
  already_sent: 'This reminder has just been sent',
  posted_another: 'The seller has posted another ad since',
  unreachable: 'No way to reach the seller: no app, email or phone we can use',
};

/** "Thu 24 Dec", in market time: the day an ad goes live on its own. */
function goLiveDay(at: Date): string {
  return new Intl.DateTimeFormat(MARKET.locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: MARKET_TIME_ZONE })
    .format(at);
}

@Injectable()
export class PendingCheckoutReminderJob {
  private readonly logger = new Logger(PendingCheckoutReminderJob.name);
  private running = false;
  /** Ads being reminded at this moment, so the hourly run and staff can't send the same one together. */
  private readonly sending = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly releaseSettings: UnpaidAdReleaseSettingsService,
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
    if (!isSellerMessagingHour(now)) return;
    const settings = await this.releaseSettings.getSettings();
    if (!settings.nudgesEnabled) return;

    const hour = 60 * 60 * 1000;
    const oldest = new Date(now.getTime() - MAX_AGE_DAYS * 24 * hour);
    const savedBefore = (hours: number) => new Date(now.getTime() - hours * hour);

    // Stage 1: the first nudge.
    await this.sendStage(1, REMINDER_KIND, settings, now, {
      // Current state, not a snapshot — a listing paid for (or published by an admin) in the
      // meantime is naturally excluded without this job needing to know anything about Payment rows.
      ...STILL_WAITING,
      // The dedup check below prevents a double-send, not this filter; the 7-day floor only
      // stops a late first reminder for a long-abandoned ad (see MAX_AGE_DAYS).
      createdAt: { lte: savedBefore(settings.nudge1AfterHours), gte: oldest },
      notificationLogs: { none: { kind: REMINDER_KIND } },
    });

    for (const s of FOLLOW_UP_STAGES) {
      await this.sendStage(s.stage, s.kind, settings, now, {
        ...STILL_WAITING,
        createdAt: { lte: savedBefore(settings[s.setting]), gte: oldest },
        AND: [
          // At least six hours since the earlier one (the smallest gap the settings allow), so a late first nudge is not
          // followed by the second within the hour.
          { notificationLogs: { some: { kind: s.after, sentAt: { lte: savedBefore(NUDGE_MIN_GAP_HOURS) } } } },
          { notificationLogs: { none: { kind: s.kind } } },
        ],
      });
    }
  }

  private async sendStage(
    stage: 1 | 2 | 3,
    kind: string,
    settings: UnpaidAdReleaseSettings,
    now: Date,
    where: Prisma.ListingWhereInput,
  ): Promise<void> {
    const listings = await this.prisma.listing.findMany({
      where,
      include: OWNER_INCLUDE,
    });

    for (const listing of listings) {
      try {
        await this.deliver(listing, stage, kind, settings, now);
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

  /** Sends one stage to one seller and logs it. Both the hourly run and staff come through here. */
  private async deliver(
    listing: ReminderListing,
    stage: 1 | 2 | 3,
    kind: string,
    settings: UnpaidAdReleaseSettings,
    now: Date,
  ): Promise<SkipReason | null> {
    if (this.sending.has(listing.id)) return 'already_sent';
    this.sending.add(listing.id);
    try {
      // The caller read the ad earlier; staff or the hourly run may have sent this stage since.
      if ((await this.prisma.listingNotificationLog.count({ where: { listingId: listing.id, kind } })) > 0) return 'already_sent';

      // The seller already posted a different ad since saving this one (most often "Start over",
      // which takes a new id): reminding them to finish the old copy would read as a mistake.
      // Not logged, so the check simply repeats on later runs until the ad ages out of every stage.
      const postedAnother = await this.prisma.listing.count({
        where: { ownerId: listing.ownerId, id: { not: listing.id }, publishedAt: { gte: listing.createdAt } },
      });
      if (postedAnother > 0) return 'posted_another';

      // Said only while it is still ahead: an ad past its time is released by the next run, not promised a day that has gone.
      const releaseAt = listing.photosPending ? null : autoReleaseTime(listing.createdAt, listing.previewOnly, settings);
      const channels = await this.notifications.notifyPendingCheckoutReminder(
        listing.owner.id,
        listing.owner,
        listing.title,
        listing.id,
        listing.previewOnly,
        stage,
        releaseAt && releaseAt.getTime() > now.getTime() ? goLiveDay(releaseAt) : null,
        listing.photosPending,
      );
      if (channels.length === 0) return 'unreachable';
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
      return null;
    } finally {
      this.sending.delete(listing.id);
    }
  }

  /** Staff send the selected ads their next reminder now, without waiting for its turn (admin Listings). Each stage still goes
   * once, only in the daytime, and the hourly run carries on from it. The ad's age doesn't matter here: staff chose it. */
  async sendNow(listingIds: string[], now: Date = new Date()): Promise<SendPostedNotificationResponseDto> {
    if (!isSellerMessagingHour(now)) {
      throw new BadRequestException('Payment reminders only go out between 9 am and 9 pm. Nothing was sent.');
    }
    const results: SendPostedNotificationResultDto[] = [];
    for (const listingId of new Set(listingIds)) {
      let error: string | null;
      try {
        error = await this.sendNext(listingId, now);
      } catch (e) {
        this.logger.error(`Payment reminder by staff failed for ${listingId}: ${e instanceof Error ? e.message : String(e)}`);
        error = 'Something went wrong, try again';
      }
      results.push(error === null ? { listingId, success: true } : { listingId, success: false, error });
    }
    const sent = results.filter((r) => r.success).length;
    return { sent, failed: results.length - sent, results };
  }

  private async sendNext(listingId: string, now: Date): Promise<string | null> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: {
        ...OWNER_INCLUDE,
        notificationLogs: { where: { kind: { in: [...PENDING_CHECKOUT_REMINDER_KINDS] } }, select: { kind: true, sentAt: true } },
        payments: {
          where: {
            purpose: 'listing_publish',
            status: 'created',
            createdAt: { gte: new Date(now.getTime() - RECENT_CHECKOUT_MINUTES * 60 * 1000) },
          },
          select: { id: true },
          take: 1,
        },
      },
    });
    if (!listing) return 'No longer exists';
    if (listing.publishState !== STILL_WAITING.publishState) return 'Not waiting for payment';
    if (listing.moderationState !== STILL_WAITING.moderationState) return 'Flagged';
    if (listing.status !== STILL_WAITING.status) return `Marked ${listing.status}`;
    if (listing.payments.length > 0) return `The seller opened payment in the last ${RECENT_CHECKOUT_MINUTES} minutes`;

    const sentKinds = new Set(listing.notificationLogs.map((log) => log.kind));
    const next = PENDING_CHECKOUT_REMINDER_KINDS.findIndex((kind) => !sentKinds.has(kind));
    if (next === -1) return `All ${PENDING_CHECKOUT_REMINDER_KINDS.length} reminders have gone`;
    const gapStart = now.getTime() - PAYMENT_REMINDER_GAP_HOURS * 60 * 60 * 1000;
    if (listing.notificationLogs.some((log) => log.sentAt.getTime() > gapStart)) {
      return `Reminded in the last ${PAYMENT_REMINDER_GAP_HOURS} hours`;
    }

    const settings = await this.releaseSettings.getSettings();
    const skipped = await this.deliver(listing, (next + 1) as 1 | 2 | 3, PENDING_CHECKOUT_REMINDER_KINDS[next], settings, now);
    return skipped && SKIP_TEXT[skipped];
  }
}
