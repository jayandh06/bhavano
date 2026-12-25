import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { BULK_PUBLISH_FACEBOOK_LIMIT, MAX_BULK_ADS, RECENT_CHECKOUT_MINUTES } from '@bhavano/types/bulkPublish';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ListingsService } from '../listings/listings.service';
import { MARKET, MARKET_TIME_ZONE } from '../market/market-config';
import { isSellerMessagingHour } from './messaging-hours';
import { UnpaidAdReleaseSettingsService } from './unpaid-ad-release-settings.service';

/** Puts ads that waited long enough without paying live, when the admin has switched that on
 * (docs/plans/auto-release-unpaid-ads.md). The same publish step as staff's "Publish without payment", with no person behind it.
 * Daytime only, so the seller hears the ad is live at a reasonable hour. */
@Injectable()
export class UnpaidAdAutoReleaseJob {
  private readonly logger = new Logger(UnpaidAdAutoReleaseJob.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly listings: ListingsService,
    private readonly notifications: NotificationsService,
    private readonly settings: UnpaidAdReleaseSettingsService,
  ) {}

  /** 40 minutes past the hour, after the 20-past nudge run. */
  @Cron('40 * * * *', { timeZone: MARKET_TIME_ZONE })
  async runHourly(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.releaseDue();
    } catch (error) {
      this.logger.error('Unpaid ad auto-release job failed', error instanceof Error ? error.stack : String(error));
    } finally {
      this.running = false;
    }
  }

  /** Returns how many ads went live. `now` is a parameter so tests can set the clock. */
  async releaseDue(now: Date = new Date()): Promise<number> {
    if (!MARKET.paymentsEnabled || !isSellerMessagingHour(now)) return 0;
    const settings = await this.settings.getSettings();
    if (!settings.autoReleaseEnabled || !settings.autoReleaseFrom) return 0;

    const due = await this.prisma.listing.findMany({
      where: {
        publishState: 'pending_checkout',
        status: 'active',
        moderationState: 'approved',
        photosPending: false,
        createdAt: {
          gte: new Date(settings.autoReleaseFrom),
          lte: new Date(now.getTime() - settings.autoReleaseAfterHours * 60 * 60 * 1000),
        },
        ...(settings.autoReleaseIncludePreviewOnly ? {} : { previewOnly: false }),
        owner: { deletedAt: null },
        // A payment window opened just now may still be paid; a later run takes it if it isn't.
        payments: {
          none: {
            purpose: 'listing_publish',
            status: 'created',
            createdAt: { gte: new Date(now.getTime() - RECENT_CHECKOUT_MINUTES * 60 * 1000) },
          },
        },
      },
      select: {
        id: true,
        title: true,
        ownerId: true,
        createdAt: true,
        owner: { select: { id: true, email: true, phone: true, name: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    // The seller posted a different ad since (most often "Start over"): putting the old copy live would show the ad twice.
    const releasable: typeof due = [];
    for (const ad of due) {
      if (releasable.length === MAX_BULK_ADS) break;
      const postedAnother = await this.prisma.listing.count({
        where: { ownerId: ad.ownerId, id: { not: ad.id }, publishedAt: { gte: ad.createdAt } },
      });
      if (postedAnother === 0) releasable.push(ad);
    }

    // Too many at once would be a burst of Facebook Page posts.
    const skipFacebook = releasable.length > BULK_PUBLISH_FACEBOOK_LIMIT;
    let released = 0;
    for (const ad of releasable) {
      try {
        if (!(await this.listings.completePendingPublish(ad.id, undefined, 'auto', { skipFacebook }))) continue;
        released += 1;
        await this.afterRelease(ad);
      } catch (error) {
        this.logger.warn(`Failed to auto-release ${ad.id}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    if (released > 0) this.logger.log(`Auto-released ${released} unpaid ad(s)`);
    return released;
  }

  /** The ad is live by now, so each of these is best effort and none undoes the others. */
  private async afterRelease(ad: {
    id: string;
    title: string;
    owner: { id: string; email: string | null; phone: string | null; name: string | null };
  }): Promise<void> {
    const warn = (what: string) => (error: unknown) => this.logger.warn(`${what} for ${ad.id}: ${String(error)}`);
    await this.prisma.listingEditLog
      .create({
        data: {
          listingId: ad.id,
          actorType: 'system',
          action: 'published_automatically',
          changes: { publishState: { before: 'pending_checkout', after: 'live' } },
        },
      })
      .catch(warn('Failed to log the automatic publish'));
    // As the staff publish does: the unpaid order is closed, and a payment still completed is honoured by the webhook.
    await this.prisma.payment
      .updateMany({ where: { listingId: ad.id, purpose: 'listing_publish', status: 'created' }, data: { status: 'failed' } })
      .catch(warn('Failed to close the unpaid order'));
    try {
      const channel = await this.notifications.notifyListingApproved(ad.owner, ad);
      if (channel) {
        await this.prisma.listingNotificationLog.create({ data: { listingId: ad.id, kind: 'approved', channel } });
      }
    } catch (error) {
      warn('Failed to tell the seller the ad is live')(error);
    }
  }
}
