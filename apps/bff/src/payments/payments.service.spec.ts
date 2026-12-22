import { PURCHASE_CONVERSION_ACTION_IDS, purchaseConversionActionId } from '../ads/google-ads-conversion.provider';
import { createHmac } from 'node:crypto';
import { PaymentsService } from './payments.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { ConfigService } from '@nestjs/config';
import type { NotificationsService } from '../notifications/notifications.service';
import type { GoogleAdsConversionProvider } from '../ads/google-ads-conversion.provider';
import type { ListingsService } from '../listings/listings.service';
import type { ReferralsService } from '../referrals/referrals.service';

/**
 * What the webhook reports to Google Ads, and — more importantly — what it refuses to report.
 *
 * This upload exists because the client-side tag only fires in a browser: nine boost purchases
 * from `google/cpc` clicks, every one with a gclid on file, were recorded by Ads as zero
 * conversions. The rules below are the ones that must not drift, because none of them fails
 * loudly: an ATT-denied buyer uploaded anyway is a privacy breach that looks like success, and a
 * wrong amount is a number nobody can spot from the outside.
 */
function make(overrides: { user?: Record<string, unknown> | null } = {}) {
  const uploadClickConversion = jest.fn().mockResolvedValue(undefined);
  const prisma = {
    payment: { findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    listing: { findUnique: jest.fn() },
    discountCode: { findUnique: jest.fn() },
    discountCodeRedemption: { count: jest.fn().mockResolvedValue(0) },
    user: {
      findUnique: jest.fn().mockResolvedValue(
        'user' in overrides
          ? overrides.user
          : { email: 'buyer@example.com', phone: '9876543210', acquisitionGclid: 'CjwKCAgclid' },
      ),
    },
  } as unknown as PrismaService;

  const completePendingPublish = jest.fn().mockResolvedValue(undefined);
  const getMine = jest.fn();
  const service = new PaymentsService(
    prisma,
    { get: jest.fn().mockReturnValue('') } as unknown as ConfigService,
    {} as NotificationsService,
    { uploadClickConversion } as unknown as GoogleAdsConversionProvider,
    { completePendingPublish, getMine, markSubmitted: jest.fn() } as unknown as ListingsService,
    { getRedeemableCreditSummary: jest.fn().mockResolvedValue(null) } as unknown as ReferralsService,
    { reportSale: jest.fn(), recordRefund: jest.fn() } as never,
  );
  return { service, uploadClickConversion, prisma, completePendingPublish, getMine };
}

const PAID = {
  id: 'pay_1',
  userId: 'u1',
  purpose: 'listing_boost',
  boostDays: 7 as number | null,
  amount: 9950,
  currency: 'INR',
  paidAt: new Date('2026-09-20T09:00:00Z'),
  adsTrackingAuthorized: null as boolean | null,
  platform: null as string | null,
};

/** The method is private by design — nothing outside the webhook should report a conversion. */
const report = (service: PaymentsService, payment: Record<string, unknown>) =>
  (service as unknown as { reportPurchaseConversion: (p: unknown) => Promise<void> }).reportPurchaseConversion(payment);

describe('PaymentsService — purchase conversion upload', () => {
  it('reports the amount actually charged, in rupees, against the purpose’s own action', async () => {
    const { service, uploadClickConversion } = make();

    await report(service, PAID);

    expect(uploadClickConversion).toHaveBeenCalledWith({
      // "Boost purchase (offline)" — the UPLOAD_CLICKS action, not the browser tag's WEBPAGE one.
      conversionActionId: '7781548730',
      // 9950 paise → ₹99.50. Discounts are already reflected in `amount`, so this is what the
      // buyer actually paid rather than list price.
      value: 99.5,
      currency: 'INR',
      // The payment id, which is what makes a Razorpay webhook retry update the same event
      // instead of counting a second conversion.
      transactionId: 'pay_1',
      eventTimestamp: PAID.paidAt,
      eventSource: 'WEB',
      gclid: 'CjwKCAgclid',
      email: 'buyer@example.com',
      phone: '9876543210',
    });
  });

  it('never uploads for a buyer who denied App Tracking Transparency', async () => {
    const { service, uploadClickConversion, prisma } = make();

    await report(service, { ...PAID, adsTrackingAuthorized: false });

    expect(uploadClickConversion).not.toHaveBeenCalled();
    // Bails before even reading the buyer — no identity is touched for someone who said no.
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('marks an in-app purchase as APP, which is the whole reason the column exists', async () => {
    const { service, uploadClickConversion } = make();

    await report(service, { ...PAID, platform: 'app' });

    expect(uploadClickConversion.mock.calls[0][0].eventSource).toBe('APP');
  });

  it.each([
    ['instant_alerts', '7781548730'],
    ['contact_reveal_credits', '7781653126'],
    ['buyer_premium', '7781648601'],
    ['agent_pro', '7781648601'],
    ['seller_slot_pack', '7781648601'],
  ])('maps %s to its conversion action', async (purpose, actionId) => {
    const { service, uploadClickConversion } = make();

    await report(service, { ...PAID, purpose });

    expect(uploadClickConversion.mock.calls[0][0].conversionActionId).toBe(actionId);
  });

  // No id until the action exists in the Ads account: a fee-only sale stays on "Boost purchase" till then.
  it.each([null, 15])('reports a posting fee payment (boostDays %s) to the action in force', async (boostDays) => {
    const { service, uploadClickConversion } = make();

    await report(service, { ...PAID, purpose: 'listing_publish', boostDays });

    expect(uploadClickConversion.mock.calls[0][0].conversionActionId).toBe(
      purchaseConversionActionId({ purpose: 'listing_publish', boostDays }),
    );
  });

  it('gives a posting fee its own action only when no Featured came with it', () => {
    const boost = PURCHASE_CONVERSION_ACTION_IDS.listing_boost;
    expect(purchaseConversionActionId({ purpose: 'listing_publish', boostDays: null }, 'fee')).toBe('fee');
    expect(purchaseConversionActionId({ purpose: 'listing_publish', boostDays: 15 }, 'fee')).toBe(boost);
    expect(purchaseConversionActionId({ purpose: 'listing_boost', boostDays: 15 }, 'fee')).toBe(boost);
    expect(purchaseConversionActionId({ purpose: 'listing_publish', boostDays: null }, '')).toBe(boost);
  });

  it('uploads nothing for a purpose it has no action for, rather than guessing one', async () => {
    const { service, uploadClickConversion } = make();

    await report(service, { ...PAID, purpose: 'something_new' });

    expect(uploadClickConversion).not.toHaveBeenCalled();
  });

  it('still reports a buyer with no gclid — enhanced conversions can match on email alone', async () => {
    const { service, uploadClickConversion } = make({
      user: { email: 'buyer@example.com', phone: null, acquisitionGclid: null },
    });

    await report(service, PAID);

    const arg = uploadClickConversion.mock.calls[0][0];
    expect(arg.gclid).toBeUndefined();
    expect(arg.email).toBe('buyer@example.com');
  });

  it('swallows an upload failure — reporting must never disturb a paid purchase', async () => {
    const { service, uploadClickConversion } = make();
    uploadClickConversion.mockRejectedValueOnce(new Error('Ads API down'));

    await expect(report(service, PAID)).resolves.toBeUndefined();
  });
});

/**
 * Every create*Order method (createBoostOrder, createListingPublishOrder,
 * createInstantAlertsOrder, createSubscriptionOrder, createContactRevealCreditsOrder) passes its
 * discountCode through resolveDiscountCodeSafely rather than the throwing resolveDiscountCode
 * directly. This is the regression case: every current caller auto-applies ACTIVE_PROMO_CODE
 * (packages/types/src/promoCode.ts) on every checkout, not just when a buyer typed one in, so once
 * that code expires or is deactivated, an unguarded resolveDiscountCode call turns "no discount
 * available" into "reject the entire purchase" — which is exactly what happened when BHAVANO-SEP
 * expired. resolveDiscountCode itself is still private and untouched; this only pins the wrapper's
 * degrade-not-throw contract, since that's what every checkout path now actually depends on.
 */
const resolveSafely = (service: PaymentsService, code: string | undefined, userId = 'u1') =>
  (
    service as unknown as {
      resolveDiscountCodeSafely: (c: string | undefined, u: string) => Promise<{ id: string; discountPercent: number } | null>;
    }
  ).resolveDiscountCodeSafely(code, userId);

describe('PaymentsService — resolveDiscountCodeSafely', () => {
  it('resolves an active, unexpired code normally', async () => {
    const { service, prisma } = make();
    (prisma.discountCode.findUnique as jest.Mock).mockResolvedValue({
      id: 'dc1',
      code: 'BHAVANO-SEP',
      active: true,
      expiresAt: null,
      maxRedemptions: null,
      maxRedemptionsPerUser: 1,
      discountPercent: 50,
    });

    await expect(resolveSafely(service, 'BHAVANO-SEP')).resolves.toEqual({ id: 'dc1', discountPercent: 50 });
  });

  it('degrades to no discount, not a thrown error, once the code has expired', async () => {
    const { service, prisma } = make();
    (prisma.discountCode.findUnique as jest.Mock).mockResolvedValue({
      id: 'dc1',
      code: 'BHAVANO-SEP',
      active: true,
      expiresAt: new Date(Date.now() - 60_000), // a minute in the past, whenever this test runs
      maxRedemptions: null,
      maxRedemptionsPerUser: 1,
      discountPercent: 50,
    });

    await expect(resolveSafely(service, 'BHAVANO-SEP')).resolves.toBeNull();
  });

  it('degrades to no discount when the code has been deactivated', async () => {
    const { service, prisma } = make();
    (prisma.discountCode.findUnique as jest.Mock).mockResolvedValue({
      id: 'dc1',
      code: 'BHAVANO-SEP',
      active: false,
      expiresAt: null,
      maxRedemptions: null,
      maxRedemptionsPerUser: 1,
      discountPercent: 50,
    });

    await expect(resolveSafely(service, 'BHAVANO-SEP')).resolves.toBeNull();
  });

  it('degrades to no discount for a code that does not exist at all', async () => {
    const { service, prisma } = make();
    (prisma.discountCode.findUnique as jest.Mock).mockResolvedValue(null);

    await expect(resolveSafely(service, 'NOT-A-REAL-CODE')).resolves.toBeNull();
  });

  it('degrades to no discount once the redemption cap is reached', async () => {
    const { service, prisma } = make();
    (prisma.discountCode.findUnique as jest.Mock).mockResolvedValue({
      id: 'dc1',
      code: 'BHAVANO-SEP',
      active: true,
      expiresAt: null,
      maxRedemptions: 100,
      maxRedemptionsPerUser: 1,
      discountPercent: 50,
    });
    (prisma.discountCodeRedemption.count as jest.Mock).mockResolvedValue(100);

    await expect(resolveSafely(service, 'BHAVANO-SEP')).resolves.toBeNull();
  });

  it('returns null with no code passed, same as resolveDiscountCode', async () => {
    const { service } = make();

    await expect(resolveSafely(service, undefined)).resolves.toBeNull();
  });
});

/**
 * The "Post without Featured" fallback on the Review step's cancelled-checkout screen — see
 * docs/plans/listing-publish-checkout-cancellation.md. Must only ever act on the caller's own,
 * still-unresolved listing, and must close out the abandoned order rather than leaving it at
 * `created` forever.
 */
describe('PaymentsService — cancelListingPublishCheckout', () => {
  const PENDING_LISTING = { id: 'l1', ownerId: 'u1', publishState: 'pending_checkout' };

  it('marks the abandoned order failed and publishes the listing without a boost', async () => {
    const { service, prisma, completePendingPublish, getMine } = make();
    (prisma.listing.findUnique as jest.Mock).mockResolvedValue(PENDING_LISTING);
    getMine.mockResolvedValue({ id: 'l1', publishState: 'live' });
    // No platform fee set: dropping the boost is free.
    Object.assign(prisma, { platformFeeSetting: { findUnique: jest.fn().mockResolvedValue(null) } });

    const result = await service.cancelListingPublishCheckout('u1', 'l1');

    expect(prisma.payment.updateMany).toHaveBeenCalledWith({
      where: { listingId: 'l1', purpose: 'listing_publish', status: 'created' },
      data: { status: 'failed' },
    });
    expect(completePendingPublish).toHaveBeenCalledWith('l1');
    expect(result).toEqual({ id: 'l1', publishState: 'live' });
  });

  it('never publishes past an unpaid platform fee', async () => {
    const { service, prisma, completePendingPublish } = make();
    (prisma.listing.findUnique as jest.Mock).mockResolvedValue({ ...PENDING_LISTING, category: 'apartment' });
    const fee = { propertyListingFee: 50, coworkingPgStorageListingFee: 50, furnitureInteriorsListingFee: 0, allowLivePublishWithPendingPayment: false };
    Object.assign(prisma, { platformFeeSetting: { findUnique: jest.fn().mockResolvedValue(fee) } });

    await expect(service.cancelListingPublishCheckout('u1', 'l1')).rejects.toThrow('platform fee');
    expect(prisma.payment.updateMany).not.toHaveBeenCalled();
    expect(completePendingPublish).not.toHaveBeenCalled();
  });

  it('refuses a listing that does not belong to the caller', async () => {
    const { service, prisma, completePendingPublish } = make();
    (prisma.listing.findUnique as jest.Mock).mockResolvedValue(PENDING_LISTING);

    await expect(service.cancelListingPublishCheckout('someone-else', 'l1')).rejects.toThrow(
      "You don't own this listing",
    );
    expect(completePendingPublish).not.toHaveBeenCalled();
  });

  it('refuses a listing that already went live or was never pending checkout', async () => {
    const { service, prisma, completePendingPublish } = make();
    (prisma.listing.findUnique as jest.Mock).mockResolvedValue({ ...PENDING_LISTING, publishState: 'live' });

    await expect(service.cancelListingPublishCheckout('u1', 'l1')).rejects.toThrow(
      'This listing is not awaiting publish checkout',
    );
    expect(completePendingPublish).not.toHaveBeenCalled();
  });

  it('404s rather than silently no-op-ing on an id that does not exist', async () => {
    const { service, prisma } = make();
    (prisma.listing.findUnique as jest.Mock).mockResolvedValue(null);

    await expect(service.cancelListingPublishCheckout('u1', 'missing')).rejects.toThrow('not found');
  });
});

/** The Android app's US sales are reported to Google Play, from the same webhook that confirms them. */
describe('PaymentsService.handleWebhook: sales reported to Google Play', () => {
  const send = async (event: unknown, payment: Record<string, unknown> | null) => {
    const googlePlay = { reportSale: jest.fn().mockResolvedValue(true), recordRefund: jest.fn().mockResolvedValue(undefined) };
    const prisma = {
      payment: { findUnique: jest.fn().mockResolvedValue(payment), update: jest.fn() },
    };
    const service = new PaymentsService(
      prisma as never,
      { get: () => 'secret' } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      googlePlay as never,
    );
    Object.assign(service, { reportPurchaseConversion: jest.fn(), fulfilPaidPayment: jest.fn() });
    const body = Buffer.from(JSON.stringify(event));
    await service.handleWebhook(body, createHmac('sha256', 'secret').update(body).digest('hex'));
    return { googlePlay, prisma };
  };
  const captured = { event: 'payment.captured', payload: { payment: { entity: { id: 'rzp_1', order_id: 'order_1' } } } };
  const refunded = {
    event: 'refund.processed',
    payload: { refund: { entity: { id: 'rfnd_1', payment_id: 'rzp_1', amount: 500, created_at: 1_800_000_000 } } },
  };

  it("reports a paid sale that carries Google's token, and no other", async () => {
    const withToken = await send(captured, { id: 'p1', status: 'created', googleBillingToken: 'tok' });
    expect(withToken.googlePlay.reportSale).toHaveBeenCalledWith('p1');
    const without = await send(captured, { id: 'p2', status: 'created', googleBillingToken: null });
    expect(without.googlePlay.reportSale).not.toHaveBeenCalled();
  });

  it('records the refund of such a sale, and ignores any other', async () => {
    const withToken = await send(refunded, { id: 'p1', status: 'paid', googleBillingToken: 'tok' });
    expect(withToken.prisma.payment.findUnique).toHaveBeenCalledWith({ where: { razorpayPaymentId: 'rzp_1' } });
    expect(withToken.googlePlay.recordRefund).toHaveBeenCalledWith('p1', {
      id: 'rfnd_1',
      amount: 500,
      refundedAt: new Date(1_800_000_000_000),
    });
    expect(withToken.prisma.payment.update).not.toHaveBeenCalled();
    for (const payment of [{ id: 'p2', googleBillingToken: null }, null]) {
      expect((await send(refunded, payment)).googlePlay.recordRefund).not.toHaveBeenCalled();
    }
  });
});
