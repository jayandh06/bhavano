import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Razorpay from 'razorpay';
import type { Payment } from '@prisma/client';
import type {
  BoostPricingOptionDto,
  BoostPricingPreviewDto,
  CreateBoostOrderResponseDto,
  CreateContactRevealCreditsOrderResponseDto,
  CreateInstantAlertsOrderResponseDto,
  CreateListingPublishOrderResponseDto,
  CreateSubscriptionOrderResponseDto,
  ListingCategory,
  ListingDetailDto,
  PaymentHistoryPage,
  SubscriptionTier,
} from '@bhavano/types';
import {
  BOOST_DURATIONS,
  boostPriceFor,
  enabledBoostDurations,
  type BoostDurationDays,
  type BoostPriceSettings,
} from '@bhavano/types/boostPricing';
import { subscriptionPriceFor } from '@bhavano/types/subscriptionPricing';
import { PrismaService } from '../prisma/prisma.service';
import { assertPaymentsEnabled } from '../market/payments-available';
import { MARKET } from '../market/market-config';
import { NotificationsService } from '../notifications/notifications.service';
import { GooglePlayReportingService } from './google-play/google-play-reporting.service';
import { ReferralsService } from '../referrals/referrals.service';
import {
  GoogleAdsConversionProvider,
  purchaseConversionActionId,
} from '../ads/google-ads-conversion.provider';
import { CONTACT_REVEAL_SETTINGS_ID, DEFAULT_CONTACT_REVEAL_SETTINGS } from '../contact-reveal/contact-reveal.constants';
import {
  BOOST_PRICE_SETTINGS_ID,
  DEFAULT_BOOST_PRICE_SETTINGS,
  SUBSCRIPTION_PLAN_SETTINGS_ID,
  DEFAULT_SUBSCRIPTION_PLAN_SETTINGS,
  INSTANT_ALERTS_PRICE_SETTINGS_ID,
  PLATFORM_FEE_SETTINGS_ID,
  DEFAULT_INSTANT_ALERTS_PRICE_SETTINGS,
} from '../plans/plans.constants';
import { toBoostPriceSettings } from '../plans/boost-pricing-settings.service';
import { platformFeeFor } from '@bhavano/types/platformFeePricing';
import { assertHasPhotos, assertNoUnpaidFee } from '../listings/holds-for-payment';
import type { PurchaseSource } from '@bhavano/types/purchaseSource';
import { ListingsService } from '../listings/listings.service';
import { isMetaTraffic, sendMetaConversion } from '../ads/meta-capi';

interface RazorpayRefundPayload {
  payload: { refund: { entity: { id: string; payment_id: string; amount: number; created_at: number } } };
}

interface RazorpayWebhookPayload {
  event: string;
  payload: {
    payment: {
      entity: {
        id: string;
        order_id: string;
      };
    };
  };
}

export function utcMonthKey(date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Captured when an order is created and stored on the Payment, because the Razorpay webhook that
 * later reports the purchase to Google Ads is a server-to-server callback that sees neither. See
 * Payment.adsTrackingAuthorized / Payment.platform. */
export interface PurchaseContext {
  adsTrackingAuthorized?: boolean;
  platform?: string;
  source?: PurchaseSource;
  /** An Android app sale that must be reported to Google (see `appSale`). */
  googleBillingToken?: string;
}

// Same literal as AdminService's and ListingsService's copies: the placeholder owner of bulk-imported ads.
const BULK_IMPORT_OWNER_PHONE = '9000000002';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private razorpay: Razorpay | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly notificationsService: NotificationsService,
    private readonly googleAdsConversionProvider: GoogleAdsConversionProvider,
    private readonly listingsService: ListingsService,
    private readonly referralsService: ReferralsService,
    private readonly googlePlay: GooglePlayReportingService,
  ) {}

  /** Every charge goes through here, so a market without payments is refused once. Free activations (credits, 100% codes) never call it. */
  private getRazorpay(): Razorpay {
    assertPaymentsEnabled();
    if (this.razorpay) return this.razorpay;
    const key_id = this.config.get<string>('RAZORPAY_KEY_ID');
    const key_secret = this.config.get<string>('RAZORPAY_KEY_SECRET');
    if (!key_id || !key_secret) {
      throw new ServiceUnavailableException('Payments are not configured on this server yet');
    }
    this.razorpay = new Razorpay({ key_id, key_secret });
    return this.razorpay;
  }

  /**
   * Tells Google Ads a purchase happened, with the amount actually charged.
   *
   * Uploaded server-side (Data Manager API, see GoogleAdsConversionProvider) rather than left to
   * the client-side tag, for the reason the data showed: the tag only fires in a browser, so
   * purchases made in the mobile app — where sellers manage their listings — were reported
   * nowhere at all, and a blocked or closed tab loses a share of the rest.
   *
   * Three things gate it, all deliberate:
   *
   * - **ATT.** A buyer whose device denied App Tracking Transparency is never uploaded. That
   *   decision is read from `Payment.adsTrackingAuthorized`, captured when the order was created,
   *   because this webhook is a server-to-server callback with no such header.
   * - **A known purpose.** An unmapped purpose uploads nothing rather than guessing an action.
   * - **Identity.** The provider skips when there is neither a gclid nor a hashed email/phone —
   *   an event Ads cannot attribute to anyone is noise.
   *
   * `transactionId` is the payment id, which is what makes this idempotent: Razorpay retries
   * webhooks, and a repeated ingest with the same id updates that event rather than counting a
   * second conversion.
   */
  private async reportPurchaseConversion(payment: {
    id: string;
    userId: string;
    purpose: string;
    boostDays: number | null;
    amount: number;
    currency: string;
    paidAt: Date;
    adsTrackingAuthorized: boolean | null;
    platform: string | null;
  }): Promise<void> {
    if (payment.adsTrackingAuthorized === false) return;

    const conversionActionId = purchaseConversionActionId(payment);
    if (!conversionActionId) {
      this.logger.warn(`No conversion action mapped for purpose ${payment.purpose} — not reported to Ads`);
      return;
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payment.userId },
      select: {
        email: true,
        phone: true,
        acquisitionGclid: true,
        acquisitionSource: true,
        acquisitionMedium: true,
        acquisitionFbclid: true,
        acquisitionFbp: true,
      },
    });
    if (!user) return;

    // Meta: a buyer who arrived from a Meta ad, reported as a Purchase with the amount actually charged. Independent of the Google upload below; the payment id keeps it idempotent.
    if (isMetaTraffic({ source: user.acquisitionSource, medium: user.acquisitionMedium, fbclid: user.acquisitionFbclid })) {
      void sendMetaConversion({
        eventName: 'Purchase',
        eventId: payment.id,
        eventTime: payment.paidAt,
        email: user.email,
        phone: user.phone,
        userId: payment.userId,
        fbclid: user.acquisitionFbclid,
        fbp: user.acquisitionFbp,
        value: payment.amount / 100,
        currency: payment.currency,
      });
    }

    await this.googleAdsConversionProvider
      .uploadClickConversion({
        conversionActionId,
        // Paise to rupees — the figure actually charged, discount included, matching what the
        // client-side tag reports for the purchases it does see.
        value: payment.amount / 100,
        currency: payment.currency,
        transactionId: payment.id,
        eventTimestamp: payment.paidAt,
        eventSource: payment.platform === 'app' ? 'APP' : 'WEB',
        gclid: user.acquisitionGclid ?? undefined,
        email: user.email,
        phone: user.phone,
      })
      .catch((error: unknown) => {
        this.logger.warn(
          `Ads conversion upload failed for payment ${payment.id}: ${error instanceof Error ? error.message : String(error)}`,
        );
      });
  }

  /** A free Featured period given by an admin (the PG and coworking operator pilot, docs/plans/pg-coworking-pilot-kit.md). Same rows a paid boost
   * leaves (a paid-at-zero Payment, the ListingBoost, Instant Alerts) so it shows in the Payments screen and in every report, with `source`
   * `admin_grant:<reason>` to tell it from a sale. It extends an existing Feature period rather than replacing it, like a renewal. Refuses an
   * ad still owned by the Bulk Import account (nobody to alert, nobody to tell) and one that is not live. The result carries the ad's own
   * expiry, because Instant Alerts and the benefit end there if the ad lapses first. */
  async grantFreeBoost(
    listingId: string,
    boostDays: number,
    reason: string,
  ): Promise<{ paymentId: string; boostedUntil: string; listingExpiresAt: string }> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { id: true, ownerId: true, status: true, publishState: true, expiresAt: true, owner: { select: { phone: true } } },
    });
    if (!listing) throw new NotFoundException('Listing not found');
    if (listing.owner.phone === BULK_IMPORT_OWNER_PHONE) {
      throw new BadRequestException('This ad still belongs to the Bulk Import account. Grant Featured once the operator has claimed it.');
    }
    if (listing.status !== 'active' || listing.publishState !== 'live') {
      throw new BadRequestException('Only a live ad can be made Featured.');
    }

    const payment = await this.prisma.payment.create({
      data: {
        userId: listing.ownerId,
        razorpayOrderId: `admin_grant_${listingId}_${Date.now()}`,
        amount: 0,
        currency: MARKET.currency,
        purpose: 'listing_boost',
        listingId,
        boostDays,
        boostIncludesInstantAlerts: true,
        status: 'paid',
        paidAt: new Date(),
        source: `admin_grant:${reason}`,
      },
    });
    const boostedUntil = await this.activateListingBoost(listingId, boostDays, payment.id);
    await this.activateInstantAlerts(listingId, payment.id, boostedUntil);
    this.logger.log(`Admin granted ${boostDays} free Featured day(s) to listing ${listingId} (${reason}), until ${boostedUntil.toISOString()}`);
    return { paymentId: payment.id, boostedUntil: boostedUntil.toISOString(), listingExpiresAt: listing.expiresAt.toISOString() };
  }

  /** A renewal starts when the current Feature period ends, not now: renewing with 3 days left must not throw the 3 days away
   * (docs/plans/featured-expiry-reminder.md). An ad that is not Featured starts now, as before. */
  private async activateListingBoost(listingId: string, boostDays: number, paymentId: string): Promise<Date> {
    const current = await this.prisma.listing.findUnique({ where: { id: listingId }, select: { boostedUntil: true } });
    const startsAt = Math.max(Date.now(), current?.boostedUntil?.getTime() ?? 0);
    const boostedUntil = new Date(startsAt + boostDays * 24 * 60 * 60 * 1000);
    await this.prisma.listingBoost.create({
      data: { listingId, paymentId, boostedUntil },
    });
    await this.prisma.listing.update({
      where: { id: listingId },
      data: { boostedUntil, boostRank: Math.random() },
    });
    return boostedUntil;
  }

  /** Instant Alerts is included in every boost, for as long as the boost runs. `until` is the
   * boost's end; the listing's own *current* expiresAt (re-read here at webhook time rather than at
   * order creation, in case the listing was renewed in between) still caps it, since alerts on an
   * expired ad are pointless. Without `until` (only the deprecated standalone purchase) it runs to
   * the listing's expiresAt, as it always did. */
  private async activateInstantAlerts(listingId: string, paymentId: string, until?: Date): Promise<void> {
    const listing = await this.prisma.listing.findUniqueOrThrow({
      where: { id: listingId },
      select: { expiresAt: true },
    });
    const activeUntil = until && until < listing.expiresAt ? until : listing.expiresAt;
    await this.prisma.listingInstantAlert.create({
      data: { listingId, paymentId, activeUntil },
    });
    await this.prisma.listing.update({
      where: { id: listingId },
      data: { instantAlertsUntil: activeUntil },
    });
  }

  /** Best-effort, fire-and-forget confirmation that the purchase actually went through — never
   * blocks the webhook from returning 200 to Razorpay. Logged to ListingNotificationLog on a
   * successful send, same pattern as every other notification in this codebase. */
  private notifyInstantAlertsActivated(listingId: string): void {
    void this.deliverInstantAlertsActivatedNotification(listingId).catch((err: unknown) =>
      this.logger.error(`Failed to send Instant Alerts confirmation for listing ${listingId}`, err),
    );
  }

  private async deliverInstantAlertsActivatedNotification(listingId: string): Promise<void> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { title: true, owner: { select: { email: true, phone: true } } },
    });
    if (!listing) return;

    const channel = await this.notificationsService.notifyInstantAlertsActivated(listing.owner, listing.title);
    if (channel) {
      await this.prisma.listingNotificationLog.create({
        data: { listingId, kind: 'instant_alerts_activated', channel },
      });
    }
  }

  /** Same fire-and-forget/log pattern as `notifyInstantAlertsActivated` above, for the Boost
   * purchase confirmation. */
  private notifyListingBoostActivated(listingId: string, boostDays: number): void {
    void this.deliverListingBoostActivatedNotification(listingId, boostDays).catch((err: unknown) =>
      this.logger.error(`Failed to send Boost confirmation for listing ${listingId}`, err),
    );
  }

  private async deliverListingBoostActivatedNotification(listingId: string, boostDays: number): Promise<void> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { title: true, owner: { select: { email: true, phone: true } } },
    });
    if (!listing) return;

    const channel = await this.notificationsService.notifyListingBoostActivated(listing.owner, listing.title, boostDays);
    if (channel) {
      await this.prisma.listingNotificationLog.create({
        data: { listingId, kind: 'boost_activated', channel },
      });
    }
  }

  /** Same fire-and-forget/log pattern as `notifyListingBoostActivated` above, for the Boost +
   * Instant Alerts bundle — one combined confirmation instead of two separate emails for what
   * the buyer experienced as a single purchase. */
  private notifyBoostAndInstantAlertsActivated(listingId: string, boostDays: number): void {
    void this.deliverBoostAndInstantAlertsActivatedNotification(listingId, boostDays).catch((err: unknown) =>
      this.logger.error(`Failed to send Boost+Instant Alerts confirmation for listing ${listingId}`, err),
    );
  }

  private async deliverBoostAndInstantAlertsActivatedNotification(listingId: string, boostDays: number): Promise<void> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { title: true, owner: { select: { email: true, phone: true } } },
    });
    if (!listing) return;

    const channel = await this.notificationsService.notifyBoostAndInstantAlertsActivated(listing.owner, listing.title, boostDays);
    if (channel) {
      await this.prisma.listingNotificationLog.create({
        data: { listingId, kind: 'boost_and_instant_alerts_activated', channel },
      });
    }
  }

  /** Same fire-and-forget pattern as the listing-scoped confirmations above, for the four
   * user-scoped purchases (no listing involved) — logged to UserNotificationLog instead of
   * ListingNotificationLog. `send` is whichever NotificationsService method matches this
   * purchase; this helper only handles the "fetch the user, dispatch, log on success" plumbing
   * shared by all four. */
  private notifyUserPurchaseActivated(
    userId: string,
    kind: string,
    send: (user: { email: string | null; phone: string | null }) => Promise<'email' | 'whatsapp' | null>,
  ): void {
    void this.deliverUserPurchaseNotification(userId, kind, send).catch((err: unknown) =>
      this.logger.error(`Failed to send ${kind} confirmation for user ${userId}`, err),
    );
  }

  private async deliverUserPurchaseNotification(
    userId: string,
    kind: string,
    send: (user: { email: string | null; phone: string | null }) => Promise<'email' | 'whatsapp' | null>,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true, phone: true } });
    if (!user) return;

    const channel = await send(user);
    if (channel) {
      await this.prisma.userNotificationLog.create({ data: { userId, kind, channel } });
    }
  }

  private async ensureProBoostCreditForMonth(userId: string): Promise<void> {
    const monthKey = utcMonthKey();
    await this.prisma.proBoostCredit.upsert({
      where: { userId_monthKey: { userId, monthKey } },
      create: { userId, monthKey },
      update: {},
    });
  }

  /** Validates a discount code (active, not expired, under both its total and per-user
   * redemption caps) without creating a DiscountCodeRedemption row — that only happens once the
   * webhook confirms `paid`, so an abandoned checkout never consumes a redemption slot. Redemption
   * counts are checked against DiscountCodeRedemption (not Payment), since only paid orders ever
   * create one. Throws rather than silently ignoring an invalid code, so a typo doesn't produce a
   * surprise full-price charge. */
  private async resolveDiscountCode(
    code: string | undefined,
    userId: string,
  ): Promise<{ id: string; discountPercent: number } | null> {
    const normalized = code?.trim().toUpperCase();
    if (!normalized) return null;

    const discountCode = await this.prisma.discountCode.findUnique({ where: { code: normalized } });
    if (!discountCode || !discountCode.active) {
      throw new BadRequestException('Invalid discount code');
    }
    if (discountCode.expiresAt && discountCode.expiresAt < new Date()) {
      throw new BadRequestException('This discount code has expired');
    }

    const [totalRedemptions, userRedemptions] = await Promise.all([
      discountCode.maxRedemptions != null
        ? this.prisma.discountCodeRedemption.count({ where: { discountCodeId: discountCode.id } })
        : Promise.resolve(0),
      this.prisma.discountCodeRedemption.count({ where: { discountCodeId: discountCode.id, userId } }),
    ]);
    if (discountCode.maxRedemptions != null && totalRedemptions >= discountCode.maxRedemptions) {
      throw new BadRequestException('This discount code has reached its redemption limit');
    }
    if (userRedemptions >= discountCode.maxRedemptionsPerUser) {
      throw new BadRequestException("You've already used this discount code");
    }

    return { id: discountCode.id, discountPercent: discountCode.discountPercent };
  }

  /** resolveDiscountCode throws on a bad code by design (see its own doc comment) -- the right
   * behaviour for a buyer who typed one in. But every current caller instead passes
   * ACTIVE_PROMO_CODE automatically, on every checkout, whether or not the buyer asked for a
   * discount (packages/types/src/promoCode.ts). Once that code expires or is deactivated, an
   * unguarded resolveDiscountCode call turns "no discount available" into "reject the entire
   * purchase" -- every create*Order method hit this the moment BHAVANO-SEP expired. This is what
   * every one of them should call instead: an auto-applied code going stale must never block a
   * purchase the buyer never explicitly requested a discount for. previewBoostPricing already
   * degraded this way inline; this is that same behaviour, shared. */
  private async resolveDiscountCodeSafely(
    code: string | undefined,
    userId: string,
  ): Promise<{ id: string; discountPercent: number } | null> {
    try {
      return await this.resolveDiscountCode(code, userId);
    } catch {
      return null;
    }
  }

  private applyDiscount(amountPaise: number, discountPercent: number | undefined): number {
    if (!discountPercent) return amountPaise;
    return Math.round((amountPaise * (100 - discountPercent)) / 100);
  }

  async createBoostOrder(
    userId: string,
    listingId: string,
    boostDays: BoostDurationDays,
    discountCode?: string,
    context: PurchaseContext = {},
    useReferralCredit = false,
  ): Promise<CreateBoostOrderResponseDto> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) throw new NotFoundException(`Listing ${listingId} not found`);
    if (listing.ownerId !== userId) throw new ForbiddenException("You don't own this listing");
    assertHasPhotos(listing);
    // A paid boost publishes a held ad, so one that still owes its fee must pay through the publish checkout.
    await assertNoUnpaidFee(this.prisma, listing);

    // A retry (after cancelling/abandoning Razorpay's checkout) must not leave the previous
    // attempt's order stuck at `created` forever — nothing else ever resolves it, since the
    // webhook only ever matches a payment by its own razorpayOrderId (see handleWebhook below),
    // so a never-settled prior order just sits there. Left unfailed, each retry piles up one more
    // row on admin's Subscriptions page, all reading "Pending" indefinitely. Same idiom as
    // `cancelListingPublishCheckout`'s cleanup for the listing_publish purpose.
    await this.prisma.payment.updateMany({
      where: { listingId, purpose: 'listing_boost', status: 'created' },
      data: { status: 'failed' },
    });

    // A referral boost credit (docs/plans/bhavano-referral-program-implementation.md, Phase 2) —
    // checked before the Agent Pro branch below since the two are independent ways to skip
    // payment and a visitor could in principle qualify for both; whichever the client asked for
    // wins. Unlike the Pro credit, this isn't gated on a specific `boostDays` value: the actual
    // length comes from the redeemed batch's own `daysGranted` (snapshotted at grant time from
    // whatever ReferralSetting.boostDays was then), not from this call's `boostDays` argument,
    // which is ignored on this branch.
    if (useReferralCredit) {
      const credit = await this.referralsService.findRedeemableCredit(userId);
      if (!credit) {
        throw new BadRequestException('No free Feature credit available to use.');
      }
      const payment = await this.prisma.payment.create({
        data: {
          userId,
          razorpayOrderId: `referral_credit_${userId}_${Date.now()}`,
          amount: 0,
          currency: MARKET.currency,
          purpose: 'listing_boost',
          listingId,
          boostDays: credit.daysGranted,
          status: 'paid',
          paidAt: new Date(),
          source: context.source,
        },
      });
      const boostedUntil = await this.activateListingBoost(listingId, credit.daysGranted, payment.id);
      await this.activateInstantAlerts(listingId, payment.id, boostedUntil);
      await this.referralsService.markCreditRedeemed(credit.id, listingId, payment.id);
      return {
        paymentId: payment.id,
        amount: 0,
        currency: MARKET.currency,
        activated: true,
      };
    }

    // The free monthly Agent Pro credit covers the 7-day boost. Instant Alerts is included in every
    // boost, so there is no separate paid add-on to split out of it any more.
    if (boostDays === 7) {
      const owner = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { agentProUntil: true },
      });
      const isPro = (owner?.agentProUntil?.getTime() ?? 0) > Date.now();
      if (isPro) {
        const monthKey = utcMonthKey();
        const credit = await this.prisma.proBoostCredit.findUnique({
          where: { userId_monthKey: { userId, monthKey } },
        });
        if (credit && !credit.redeemedAt) {
          const payment = await this.prisma.payment.create({
            data: {
              userId,
              razorpayOrderId: `pro_credit_${userId}_${Date.now()}`,
              amount: 0,
              currency: MARKET.currency,
              purpose: 'listing_boost',
              listingId,
              boostDays,
              status: 'paid',
              paidAt: new Date(),
              source: context.source,
            },
          });
          const boostedUntil = await this.activateListingBoost(listingId, boostDays, payment.id);
          await this.activateInstantAlerts(listingId, payment.id, boostedUntil);
          await this.prisma.proBoostCredit.update({
            where: { id: credit.id },
            data: { redeemedAt: new Date(), listingId },
          });
          return {
            paymentId: payment.id,
            amount: 0,
            currency: MARKET.currency,
            activated: true,
          };
        }
      }
    }

    const boostPriceSettingsRow = await this.prisma.boostPriceSetting.findUnique({
      where: { id: BOOST_PRICE_SETTINGS_ID },
    });
    const boostPriceSettings = boostPriceSettingsRow ? toBoostPriceSettings(boostPriceSettingsRow) : DEFAULT_BOOST_PRICE_SETTINGS;
    this.assertBoostDurationOffered(boostDays, boostPriceSettings);
    const discount = await this.resolveDiscountCodeSafely(discountCode, userId);
    const baseRupees = boostPriceFor(listing.category, boostDays, boostPriceSettings, {
      transactionType: listing.transactionType,
      value: listing.price,
    });
    const amountInPaise = this.applyDiscount(baseRupees * 100, discount?.discountPercent);

    // A 100% code leaves nothing to charge, and Razorpay refuses a zero-amount order (it was an
    // internal server error). Activate directly, the way the publish checkout does for a zero total:
    // a paid-at-zero payment row, the redemption recorded now (there is no webhook to do it later),
    // then the boost and its Instant Alerts.
    if (amountInPaise === 0) {
      const payment = await this.prisma.payment.create({
        data: {
          userId,
          razorpayOrderId: `free_boost_${listingId}_${Date.now()}`,
          amount: 0,
          currency: MARKET.currency,
          purpose: 'listing_boost',
          listingId,
          boostDays,
          boostIncludesInstantAlerts: true,
          discountCodeId: discount?.id,
          status: 'paid',
          paidAt: new Date(),
          ...context,
        },
      });
      if (discount?.id) {
        await this.prisma.discountCodeRedemption.create({
          data: { discountCodeId: discount.id, userId, paymentId: payment.id },
        });
      }
      const boostedUntil = await this.activateListingBoost(listingId, boostDays, payment.id);
      await this.activateInstantAlerts(listingId, payment.id, boostedUntil);
      return { paymentId: payment.id, amount: 0, currency: MARKET.currency, activated: true };
    }

    const order = await this.getRazorpay().orders.create({
      amount: amountInPaise,
      currency: MARKET.currency,
      receipt: `boost_${listingId}_${Date.now()}`,
      notes: { purpose: 'listing_boost', listingId, boostDays: String(boostDays), includeInstantAlerts: 'true' },
    });

    const payment = await this.prisma.payment.create({
      data: {
        userId,
        razorpayOrderId: order.id,
        amount: amountInPaise,
        currency: MARKET.currency,
        purpose: 'listing_boost',
        listingId,
        boostDays,
        // Every boost includes Instant Alerts (for the length of the boost), see activateInstantAlerts.
        boostIncludesInstantAlerts: true,
        discountCodeId: discount?.id,
        ...context,
      },
    });

    return {
      paymentId: payment.id,
      razorpayOrderId: order.id,
      razorpayKeyId: this.config.get<string>('RAZORPAY_KEY_ID') ?? '',
      amount: amountInPaise,
      currency: MARKET.currency,
    };
  }

  /** A duration switched off in admin → Plans can't be bought. Runs after the Agent Pro free-credit
   * path, which still redeems its 7-day boost when 7 days is off for everyone else. */
  private assertBoostDurationOffered(boostDays: BoostDurationDays, settings: BoostPriceSettings): void {
    if (!enabledBoostDurations(settings).includes(boostDays)) {
      throw new BadRequestException(`The ${boostDays}-day boost isn't offered right now. Please pick another option.`);
    }
  }

  /** Every price the post-ad success screen's Boost picker needs, in one call —
   * rupees, not paise (display only; `createBoostOrder` is the source of truth for what actually
   * gets charged). `discountCode` is resolved via resolveDiscountCodeSafely, same as every
   * create*Order method — a bad/expired/exhausted code degrades to "no discount" rather than
   * throwing, since this and every other caller only ever passes the auto-applied ACTIVE_PROMO_CODE. */
  async previewBoostPricing(
    userId: string,
    category: ListingCategory,
    discountCode?: string,
    /** The listing this preview is for — optional only for safety against a caller that genuinely
     * has none yet; every real caller (BoostBundlePicker/BoostBundleCard) already has one. Without
     * it, pricing falls back to the flat per-tier price, same as before value bands existed. */
    listingId?: string,
  ): Promise<BoostPricingPreviewDto> {
    const [boostPriceSettingsRow, owner, referralCredit, listing] = await Promise.all([
      this.prisma.boostPriceSetting.findUnique({ where: { id: BOOST_PRICE_SETTINGS_ID } }),
      this.prisma.user.findUnique({ where: { id: userId }, select: { agentProUntil: true } }),
      this.referralsService.getRedeemableCreditSummary(userId),
      listingId
        ? this.prisma.listing.findUnique({ where: { id: listingId }, select: { transactionType: true, price: true } })
        : null,
    ]);
    const boostPriceSettings = boostPriceSettingsRow ? toBoostPriceSettings(boostPriceSettingsRow) : DEFAULT_BOOST_PRICE_SETTINGS;
    const priceContext = listing ? { transactionType: listing.transactionType, value: listing.price } : undefined;

    const discount = await this.resolveDiscountCodeSafely(discountCode, userId);
    const discountPercent = discount?.discountPercent;

    // Same free-credit check createBoostOrder makes, so this preview never shows a price the
    // actual checkout wouldn't charge — it only ever applies to the 7-day option.
    const isPro = (owner?.agentProUntil?.getTime() ?? 0) > Date.now();
    let hasFreeBoostCredit = false;
    if (isPro) {
      const credit = await this.prisma.proBoostCredit.findUnique({
        where: { userId_monthKey: { userId, monthKey: utcMonthKey() } },
      });
      hasFreeBoostCredit = !!credit && !credit.redeemedAt;
    }

    const boost7Rupees = boostPriceFor(category, 7, boostPriceSettings, priceContext);
    const boost15Rupees = boostPriceFor(category, 15, boostPriceSettings, priceContext);
    const boost30Rupees = boostPriceFor(category, 30, boostPriceSettings, priceContext);

    const option = (baseRupees: number, free: boolean): BoostPricingOptionDto => {
      if (free) return { amount: 0, originalAmount: 0, discountApplied: false, free: true };
      const amount = discountPercent ? Math.round((baseRupees * (100 - discountPercent)) / 100) : baseRupees;
      return { amount, originalAmount: baseRupees, discountApplied: !!discountPercent, free: false };
    };

    return {
      boost7: option(boost7Rupees, hasFreeBoostCredit),
      boost15: option(boost15Rupees, false),
      boost30: option(boost30Rupees, false),
      // Instant Alerts is included in every boost at no extra charge; these two equal the plain
      // options and exist only for older app builds that still read them.
      boost7WithInstantAlerts: option(boost7Rupees, hasFreeBoostCredit),
      boost15WithInstantAlerts: option(boost15Rupees, false),
      showSelectorOnPreview: boostPriceSettings.showSelectorOnPreview,
      allowSkippingBoost: boostPriceSettings.allowSkippingBoost,
      enabledDurations: BOOST_DURATIONS.filter(
        (days) => enabledBoostDurations(boostPriceSettings).includes(days) || (days === 7 && hasFreeBoostCredit),
      ),
      referralCredit,
    };
  }

  /** No seller-chosen duration and no free-credit short-circuit (unlike createBoostOrder) —
   * Instant Alerts is a flat fee that always runs until the listing's own expiresAt, resolved
   * fresh at webhook time in activateInstantAlerts, not here. */
  async createInstantAlertsOrder(
    userId: string,
    listingId: string,
    discountCode?: string,
    context: PurchaseContext = {},
  ): Promise<CreateInstantAlertsOrderResponseDto> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) throw new NotFoundException(`Listing ${listingId} not found`);
    if (listing.ownerId !== userId) throw new ForbiddenException("You don't own this listing");

    const discount = await this.resolveDiscountCodeSafely(discountCode, userId);
    const instantAlertsPriceSettings =
      (await this.prisma.instantAlertsPriceSetting.findUnique({ where: { id: INSTANT_ALERTS_PRICE_SETTINGS_ID } })) ??
      DEFAULT_INSTANT_ALERTS_PRICE_SETTINGS;
    const amountInPaise = this.applyDiscount(
      instantAlertsPriceSettings.instantAlertsPrice * 100,
      discount?.discountPercent,
    );

    const order = await this.getRazorpay().orders.create({
      amount: amountInPaise,
      currency: MARKET.currency,
      receipt: `instant_alerts_${listingId}_${Date.now()}`,
      notes: { purpose: 'instant_alerts', listingId },
    });

    const payment = await this.prisma.payment.create({
      data: {
        userId,
        razorpayOrderId: order.id,
        amount: amountInPaise,
        currency: MARKET.currency,
        purpose: 'instant_alerts',
        listingId,
        discountCodeId: discount?.id,
        ...context,
      },
    });

    return {
      paymentId: payment.id,
      razorpayOrderId: order.id,
      razorpayKeyId: this.config.get<string>('RAZORPAY_KEY_ID') ?? '',
      amount: amountInPaise,
      currency: MARKET.currency,
    };
  }

  async createListingPublishOrder(
    userId: string,
    listingId: string,
    boostDays?: BoostDurationDays,
    discountCode?: string,
    context: PurchaseContext = {},
  ): Promise<CreateListingPublishOrderResponseDto> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) throw new NotFoundException(`Listing ${listingId} not found`);
    if (listing.ownerId !== userId) throw new ForbiddenException("You don't own this listing");
    if (listing.publishState !== 'pending_checkout') {
      throw new BadRequestException('This listing is not awaiting publish checkout');
    }
    await this.listingsService.markSubmitted(listing);

    const [platformFeeSettings, boostPriceSettingsRow] = await Promise.all([
      this.prisma.platformFeeSetting.findUnique({ where: { id: PLATFORM_FEE_SETTINGS_ID } }),
      this.prisma.boostPriceSetting.findUnique({ where: { id: BOOST_PRICE_SETTINGS_ID } }),
    ]);
    const feeRupees = platformFeeFor(listing.category, platformFeeSettings ?? undefined);
    const boostPriceSettings = boostPriceSettingsRow ? toBoostPriceSettings(boostPriceSettingsRow) : DEFAULT_BOOST_PRICE_SETTINGS;
    let boostRupees = 0;
    if (boostDays) {
      boostRupees = boostPriceFor(listing.category, boostDays, boostPriceSettings, {
        transactionType: listing.transactionType,
        value: listing.price,
      });
    }
    // feeRupees === 0 && !boostDays is a legitimate case, not a client mistake: the publish
    // checkout recovery screen lets an owner who originally picked Boost change their mind and
    // skip it (BoostPlanSelector's "Skip — post without boosting", gated on allowSkippingBoost).
    // With no platform fee and no boost requested there's genuinely nothing to charge, so this
    // falls through to the amountInPaise === 0 branch below and activates for free, same as if
    // Boost had never been requested at creation.

    const discount = await this.resolveDiscountCodeSafely(discountCode, userId);

    let proCreditRedeem:
      | { id: string }
      | null = null;
    if (boostDays === 7 && boostRupees > 0) {
      const owner = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { agentProUntil: true },
      });
      const isPro = (owner?.agentProUntil?.getTime() ?? 0) > Date.now();
      if (isPro) {
        const monthKey = utcMonthKey();
        const credit = await this.prisma.proBoostCredit.findUnique({
          where: { userId_monthKey: { userId, monthKey } },
        });
        if (credit && !credit.redeemedAt) {
          proCreditRedeem = { id: credit.id };
          boostRupees = 0;
        }
      }
    }
    if (boostDays && !proCreditRedeem) {
      this.assertBoostDurationOffered(boostDays, boostPriceSettings ?? DEFAULT_BOOST_PRICE_SETTINGS);
    }

    // Promo codes apply to Boost only — platform fee is always charged in full.
    const amountInPaise =
      feeRupees * 100 + this.applyDiscount(boostRupees * 100, discount?.discountPercent);

    if (amountInPaise === 0) {
      const payment = await this.prisma.payment.create({
        data: {
          userId,
          razorpayOrderId: `listing_publish_${listingId}_${Date.now()}`,
          amount: 0,
          currency: MARKET.currency,
          purpose: 'listing_publish',
          listingId,
          boostDays: boostDays ?? null,
          boostIncludesInstantAlerts: !!boostDays,
          discountCodeId: discount?.id,
          status: 'paid',
          paidAt: new Date(),
          ...context,
        },
      });
      if (discount?.id) {
        await this.prisma.discountCodeRedemption.create({
          data: { discountCodeId: discount.id, userId, paymentId: payment.id },
        });
      }
      if (proCreditRedeem) {
        await this.prisma.proBoostCredit.update({
          where: { id: proCreditRedeem.id },
          data: { redeemedAt: new Date(), listingId },
        });
      }
      await this.fulfillListingPublishPayment(payment);
      return {
        paymentId: payment.id,
        amount: 0,
        currency: MARKET.currency,
        activated: true,
      };
    }

    const order = await this.getRazorpay().orders.create({
      amount: amountInPaise,
      currency: MARKET.currency,
      receipt: `lpub_${listingId}_${Date.now()}`,
      notes: {
        purpose: 'listing_publish',
        listingId,
        boostDays: boostDays ? String(boostDays) : '',
        includeInstantAlerts: String(!!boostDays),
      },
    });

    const payment = await this.prisma.payment.create({
      data: {
        userId,
        razorpayOrderId: order.id,
        amount: amountInPaise,
        currency: MARKET.currency,
        purpose: 'listing_publish',
        listingId,
        boostDays: boostDays ?? null,
        boostIncludesInstantAlerts: !!boostDays,
        discountCodeId: discount?.id,
        ...context,
      },
    });

    return {
      paymentId: payment.id,
      razorpayOrderId: order.id,
      razorpayKeyId: this.config.get<string>('RAZORPAY_KEY_ID') ?? '',
      amount: amountInPaise,
      currency: MARKET.currency,
    };
  }

  /** The owner's explicit "no thanks, just post it" after backing out of the listing-publish
   * Razorpay checkout — called from the Review step's cancellation screen, never automatically.
   * Closes out the abandoned order (so it stops sitting at `created` forever — see
   * docs/plans/listing-publish-checkout-cancellation.md) and publishes the listing exactly as if
   * no boost/fee had ever been requested, same as `createListingPublishOrder`'s own
   * amountInPaise === 0 branch. Deliberately does not touch `boostDays` on the payment row — it
   * stays as a record of what was abandoned, not what happened. */
  async cancelListingPublishCheckout(userId: string, listingId: string): Promise<ListingDetailDto> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) throw new NotFoundException(`Listing ${listingId} not found`);
    if (listing.ownerId !== userId) throw new ForbiddenException("You don't own this listing");
    if (listing.publishState !== 'pending_checkout') {
      throw new BadRequestException('This listing is not awaiting publish checkout');
    }
    assertHasPhotos(listing);
    // "Post without Featured" drops the boost, never the platform fee.
    await assertNoUnpaidFee(this.prisma, listing);
    // Also how an app publishes an ad only saved at Preview that owes nothing.
    await this.listingsService.markSubmitted(listing);

    await this.prisma.payment.updateMany({
      where: { listingId, purpose: 'listing_publish', status: 'created' },
      data: { status: 'failed' },
    });

    await this.listingsService.completePendingPublish(listingId);
    return this.listingsService.getMine(userId, listingId);
  }

  private async tryRedeemProBoostCreditForListing(userId: string, listingId: string): Promise<void> {
    const owner = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { agentProUntil: true },
    });
    const isPro = (owner?.agentProUntil?.getTime() ?? 0) > Date.now();
    if (!isPro) return;
    const monthKey = utcMonthKey();
    const credit = await this.prisma.proBoostCredit.findUnique({
      where: { userId_monthKey: { userId, monthKey } },
    });
    if (!credit || credit.redeemedAt) return;
    await this.prisma.proBoostCredit.update({
      where: { id: credit.id },
      data: { redeemedAt: new Date(), listingId },
    });
  }

  private async fulfillListingPublishPayment(payment: {
    id: string;
    userId: string;
    listingId: string | null;
    boostDays: number | null;
    boostIncludesInstantAlerts: boolean;
    adsTrackingAuthorized: boolean | null;
    provider?: Payment['provider'];
  }): Promise<void> {
    if (!payment.listingId) return;
    await this.listingsService.completePendingPublish(
      payment.listingId,
      payment.adsTrackingAuthorized ?? undefined,
      'payment',
    );
    if (payment.boostDays) {
      // The App Store charges its full price, so an iPhone purchase never uses up an Agent Pro Feature credit.
      if (payment.boostDays === 7 && payment.provider !== 'apple') {
        await this.tryRedeemProBoostCreditForListing(payment.userId, payment.listingId);
      }
      const boostedUntil = await this.activateListingBoost(payment.listingId, payment.boostDays, payment.id);
      if (payment.boostIncludesInstantAlerts) {
        await this.activateInstantAlerts(payment.listingId, payment.id, boostedUntil);
        this.notifyBoostAndInstantAlertsActivated(payment.listingId, payment.boostDays);
      } else {
        this.notifyListingBoostActivated(payment.listingId, payment.boostDays);
      }
    }
  }

  async createSubscriptionOrder(
    userId: string,
    tier: SubscriptionTier,
    months: number,
    agentProUnits = 1,
    discountCode?: string,
    context: PurchaseContext = {},
  ): Promise<CreateSubscriptionOrderResponseDto> {
    if (tier === 'agentPro') {
      if (months !== 1) throw new BadRequestException('Agent/Broker Pro is available as a monthly subscription only');
    } else if (tier === 'sellerSlotPack') {
      if (months !== 1) throw new BadRequestException('Seller slot pack is monthly only');
    }

    const units = tier === 'agentPro' ? Math.max(1, Math.min(agentProUnits, 20)) : 1;
    const discount = await this.resolveDiscountCodeSafely(discountCode, userId);
    const subscriptionPlanSettings =
      (await this.prisma.subscriptionPlanSetting.findUnique({ where: { id: SUBSCRIPTION_PLAN_SETTINGS_ID } })) ??
      DEFAULT_SUBSCRIPTION_PLAN_SETTINGS;
    const amountInPaise = this.applyDiscount(
      subscriptionPriceFor(tier, months, units, subscriptionPlanSettings) * 100,
      discount?.discountPercent,
    );
    const purpose =
      tier === 'buyerPremium' ? 'buyer_premium' : tier === 'agentPro' ? 'agent_pro' : 'seller_slot_pack';

    const order = await this.getRazorpay().orders.create({
      amount: amountInPaise,
      currency: MARKET.currency,
      receipt: `${purpose}_${userId}_${Date.now()}`,
      notes: { purpose, tier, months: String(months), agentProUnits: String(units) },
    });

    const payment = await this.prisma.payment.create({
      data: {
        userId,
        razorpayOrderId: order.id,
        amount: amountInPaise,
        currency: MARKET.currency,
        purpose,
        subscriptionMonths: months,
        agentProUnits: tier === 'agentPro' ? units : null,
        discountCodeId: discount?.id,
        ...context,
      },
    });

    return {
      paymentId: payment.id,
      razorpayOrderId: order.id,
      razorpayKeyId: this.config.get<string>('RAZORPAY_KEY_ID') ?? '',
      amount: amountInPaise,
      currency: MARKET.currency,
    };
  }

  /** Pack size/price are never client-supplied — always read from the current
   * ContactRevealSetting row (or its defaults, if no admin has saved it yet), same
   * find-or-fallback style as RateLimitService.getSettings, just inlined here rather than via a
   * cross-module service call — this file's other create*Order methods are all direct-Prisma. */
  async createContactRevealCreditsOrder(
    userId: string,
    discountCode?: string,
    context: PurchaseContext = {},
  ): Promise<CreateContactRevealCreditsOrderResponseDto> {
    const settings =
      (await this.prisma.contactRevealSetting.findUnique({ where: { id: CONTACT_REVEAL_SETTINGS_ID } })) ??
      DEFAULT_CONTACT_REVEAL_SETTINGS;

    const discount = await this.resolveDiscountCodeSafely(discountCode, userId);
    const amountInPaise = this.applyDiscount(settings.creditPackPriceRupees * 100, discount?.discountPercent);

    const order = await this.getRazorpay().orders.create({
      amount: amountInPaise,
      currency: MARKET.currency,
      // Razorpay caps `receipt` at 56 chars — `contact_reveal_credits_<cuid>_<ms>` is 62 and
      // gets rejected with input_validation_failed. Keep this prefix short; the full purpose is
      // already on `notes` and the Payment row.
      receipt: `crc_${userId}_${Date.now()}`,
      notes: { purpose: 'contact_reveal_credits', creditPackSize: String(settings.creditPackSize) },
    });

    const payment = await this.prisma.payment.create({
      data: {
        userId,
        razorpayOrderId: order.id,
        amount: amountInPaise,
        currency: MARKET.currency,
        purpose: 'contact_reveal_credits',
        creditPackSize: settings.creditPackSize,
        discountCodeId: discount?.id,
        ...context,
      },
    });

    return {
      paymentId: payment.id,
      razorpayOrderId: order.id,
      razorpayKeyId: this.config.get<string>('RAZORPAY_KEY_ID') ?? '',
      amount: amountInPaise,
      currency: MARKET.currency,
    };
  }

  async handleWebhook(rawBody: Buffer, signature: string | undefined): Promise<void> {
    const secret = this.config.get<string>('RAZORPAY_WEBHOOK_SECRET') ?? '';
    if (!signature || !Razorpay.validateWebhookSignature(rawBody.toString(), signature, secret)) {
      throw new BadRequestException('Invalid webhook signature');
    }

    const event = JSON.parse(rawBody.toString()) as RazorpayWebhookPayload;
    if (event.event === 'refund.processed') {
      await this.handleRefund(event as unknown as RazorpayRefundPayload);
      return;
    }
    if (event.event !== 'payment.captured') return;

    const { id: razorpayPaymentId, order_id: razorpayOrderId } = event.payload.payment.entity;

    const payment = await this.prisma.payment.findUnique({ where: { razorpayOrderId } });
    if (!payment) {
      this.logger.warn(`Webhook for unknown order ${razorpayOrderId} — ignoring`);
      return;
    }
    if (payment.status === 'paid') return;

    const paidAt = new Date();
    await this.prisma.payment.update({
      where: { id: payment.id },
      data: { status: 'paid', razorpayPaymentId, paidAt },
    });

    // Reported here rather than from a browser tag, because the browser is not where most of
    // these happen: nine boost purchases from google/cpc clicks, every one with a gclid on file,
    // were recorded by Google Ads as zero conversions. Fire-and-forget, and after the row is
    // already marked paid — a reporting call must never delay or fail an activation.
    void this.reportPurchaseConversion({ ...payment, paidAt });
    // A sale the Android app must report to Google: sent now, and retried by its own job if this fails.
    if (payment.googleBillingToken) {
      void this.googlePlay.reportSale(payment.id).catch((error: unknown) => this.logger.error(`Google Play report failed: ${String(error)}`));
    }

    await this.fulfilPaidPayment(payment);
  }

  /** A refund changes nothing a payment bought: it is recorded for net sales, and reported to Google Play if the sale was. */
  private async handleRefund(event: RazorpayRefundPayload): Promise<void> {
    const refund = event.payload.refund.entity;
    const payment = await this.prisma.payment.findUnique({ where: { razorpayPaymentId: refund.payment_id } });
    if (!payment) {
      this.logger.warn(`Refund ${refund.id} is of an unknown payment ${refund.payment_id} — ignoring`);
      return;
    }
    await this.googlePlay.recordRefund(payment, {
      id: refund.id,
      amount: refund.amount,
      refundedAt: new Date(refund.created_at * 1000),
    });
  }

  /** Grants whatever a paid payment bought. Shared by the Razorpay webhook and the Apple
   * In-App Purchase path, so a boost, a subscription or a credit pack is activated by exactly the
   * same code whichever checkout took the money. The caller has already marked the payment
   * paid.
   *
   * `subscriptionEndsAt` is for Apple subscriptions, whose end date is whatever Apple says it is
   * (and moves with each renewal), rather than "now + N months" as for a one-off Razorpay purchase. */
  async fulfilPaidPayment(payment: Payment, subscriptionEndsAt?: Date): Promise<void> {
    if (payment.purpose === 'listing_publish' && payment.listingId) {
      await this.fulfillListingPublishPayment(payment);
      this.logger.log(`Listing publish fulfilled for ${payment.listingId}`);
    }

    if (payment.purpose === 'listing_boost' && payment.listingId && payment.boostDays) {
      // An iOS ad is held in pending_checkout until its boost is paid through In-App Purchase (there
      // is no Razorpay order to bundle it into), so the Apple boost is also what publishes it. Only
      // a held ad — never an awaiting_claim one — and a no-op for an already-live listing.
      const held = await this.prisma.listing.findUnique({
        where: { id: payment.listingId },
        select: { publishState: true },
      });
      // A scheduled ad (held off the site for the Posted confirmation time) goes live as soon as
      // Featured is paid, since the seller has just paid to be seen.
      if (held?.publishState === 'pending_checkout' || held?.publishState === 'scheduled') {
        await this.listingsService.completePendingPublish(
          payment.listingId,
          payment.adsTrackingAuthorized ?? undefined,
          'payment',
        );
      }
      const boostedUntil = await this.activateListingBoost(payment.listingId, payment.boostDays, payment.id);
      this.logger.log(`Boost activated for listing ${payment.listingId}`);
      if (payment.boostIncludesInstantAlerts) {
        await this.activateInstantAlerts(payment.listingId, payment.id, boostedUntil);
        this.logger.log(`Instant Alerts activated for listing ${payment.listingId} (bundled with boost)`);
        this.notifyBoostAndInstantAlertsActivated(payment.listingId, payment.boostDays);
      } else {
        this.notifyListingBoostActivated(payment.listingId, payment.boostDays);
      }
    }

    if (payment.purpose === 'instant_alerts' && payment.listingId) {
      await this.activateInstantAlerts(payment.listingId, payment.id);
      this.logger.log(`Instant Alerts activated for listing ${payment.listingId}`);
      this.notifyInstantAlertsActivated(payment.listingId);
    }

    if (payment.purpose === 'buyer_premium' && payment.subscriptionMonths) {
      const endsAt = subscriptionEndsAt ?? new Date(Date.now() + payment.subscriptionMonths * 30 * 24 * 60 * 60 * 1000);
      await this.prisma.userSubscription.create({
        data: { userId: payment.userId, tier: 'buyerPremium', endsAt, paymentId: payment.id },
      });
      await this.prisma.user.update({
        where: { id: payment.userId },
        data: { premiumUntil: endsAt },
      });
      this.logger.log(`buyerPremium activated for user ${payment.userId} until ${endsAt.toISOString()}`);
      this.notifyUserPurchaseActivated(payment.userId, 'buyer_premium_activated', (user) =>
        this.notificationsService.notifyBuyerPremiumActivated(user, endsAt),
      );
    }

    if (payment.purpose === 'seller_slot_pack' && payment.subscriptionMonths) {
      const endsAt = subscriptionEndsAt ?? new Date(Date.now() + payment.subscriptionMonths * 30 * 24 * 60 * 60 * 1000);
      await this.prisma.userSubscription.create({
        data: { userId: payment.userId, tier: 'sellerSlotPack', endsAt, paymentId: payment.id },
      });
      await this.prisma.user.update({
        where: { id: payment.userId },
        data: { sellerSlotPackUntil: endsAt },
      });
      this.logger.log(`sellerSlotPack activated for user ${payment.userId} until ${endsAt.toISOString()}`);
      const sellerSlotPackSettings =
        (await this.prisma.subscriptionPlanSetting.findUnique({ where: { id: SUBSCRIPTION_PLAN_SETTINGS_ID } })) ??
        DEFAULT_SUBSCRIPTION_PLAN_SETTINGS;
      this.notifyUserPurchaseActivated(payment.userId, 'seller_slot_pack_activated', (user) =>
        this.notificationsService.notifySellerSlotPackActivated(user, endsAt, sellerSlotPackSettings.sellerSlotPackTotalSlots),
      );
    }

    if (payment.purpose === 'agent_pro' && payment.subscriptionMonths) {
      const endsAt = subscriptionEndsAt ?? new Date(Date.now() + payment.subscriptionMonths * 30 * 24 * 60 * 60 * 1000);
      const units = Math.max(1, payment.agentProUnits ?? 1);
      await this.prisma.userSubscription.create({
        data: { userId: payment.userId, tier: 'agentPro', endsAt, paymentId: payment.id },
      });
      await this.prisma.user.update({
        where: { id: payment.userId },
        data: { agentProUntil: endsAt, agentProUnits: units },
      });
      await this.ensureProBoostCreditForMonth(payment.userId);
      this.logger.log(`agentPro (${units} units) for user ${payment.userId} until ${endsAt.toISOString()}`);
      const agentProSettings =
        (await this.prisma.subscriptionPlanSetting.findUnique({ where: { id: SUBSCRIPTION_PLAN_SETTINGS_ID } })) ??
        DEFAULT_SUBSCRIPTION_PLAN_SETTINGS;
      this.notifyUserPurchaseActivated(payment.userId, 'agent_pro_activated', (user) =>
        this.notificationsService.notifyAgentProActivated(user, endsAt, units * agentProSettings.proListingSlotsPerUnit),
      );
    }

    if (payment.purpose === 'contact_reveal_credits' && payment.creditPackSize) {
      const settings =
        (await this.prisma.contactRevealSetting.findUnique({ where: { id: CONTACT_REVEAL_SETTINGS_ID } })) ??
        DEFAULT_CONTACT_REVEAL_SETTINGS;
      const expiresAt = new Date(Date.now() + settings.creditExpiryMonths * 30 * 24 * 60 * 60 * 1000);
      await this.prisma.contactRevealCreditBatch.create({
        data: {
          userId: payment.userId,
          paymentId: payment.id,
          creditsGranted: payment.creditPackSize,
          creditsRemaining: payment.creditPackSize,
          expiresAt,
        },
      });
      this.logger.log(`${payment.creditPackSize} contact-reveal credits granted to user ${payment.userId}, expiring ${expiresAt.toISOString()}`);
      this.notifyUserPurchaseActivated(payment.userId, 'contact_reveal_credits_activated', (user) =>
        this.notificationsService.notifyContactRevealCreditsActivated(user, payment.creditPackSize as number, expiresAt),
      );
    }

    // Applies to every purpose above, not just one — a discount code is redeemable across all
    // paid products. Created only now (payment confirmed paid), never at order-creation, so an
    // abandoned checkout never consumes a redemption slot.
    if (payment.discountCodeId) {
      await this.prisma.discountCodeRedemption.create({
        data: { discountCodeId: payment.discountCodeId, userId: payment.userId, paymentId: payment.id },
      });
    }
  }

  /** A user's own purchase history, every purpose in one feed — see PaymentHistoryItemDto's own
   * doc comment for why. Newest first, cursor-paginated (same shape as ListingsService.
   * listForAdmin: `take: limit + 1` to know if there's another page, without a separate count
   * query). Includes every status (created/failed/refunded, not just paid) — an abandoned or
   * failed checkout is still something the user attempted and might reasonably wonder about,
   * not something to hide. */
  async listForUser(userId: string, cursor?: string, limit = 20): Promise<PaymentHistoryPage> {
    const rows = await this.prisma.payment.findMany({
      where: { userId },
      include: { listing: { select: { title: true } } },
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    return {
      items: page.map((p) => ({
        id: p.id,
        purpose: p.purpose,
        amount: p.amount,
        currency: p.currency,
        status: p.status,
        createdAt: p.createdAt.toISOString(),
        paidAt: p.paidAt?.toISOString() ?? null,
        ...(p.listingId ? { listingId: p.listingId, listingTitle: p.listing?.title } : {}),
        ...(p.boostDays ? { boostDays: p.boostDays } : {}),
        ...(p.subscriptionMonths ? { subscriptionMonths: p.subscriptionMonths } : {}),
        ...(p.agentProUnits ? { agentProUnits: p.agentProUnits } : {}),
        ...(p.creditPackSize ? { creditPackSize: p.creditPackSize } : {}),
      })),
      nextCursor: hasMore ? page[page.length - 1].id : null,
    };
  }
}
