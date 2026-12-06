import { Body, Controller, Get, HttpCode, Headers, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import type {
  BoostPricingPreviewDto,
  CreateBoostOrderResponseDto,
  CreateContactRevealCreditsOrderResponseDto,
  CreateInstantAlertsOrderResponseDto,
  CreateListingPublishOrderResponseDto,
  CreateSubscriptionOrderResponseDto,
  ListingDetailDto,
} from '@bhavano/types';
import { CreateListingPublishOrderDto } from './dto/create-listing-publish-order.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { RequestUser } from '../auth/guards/auth.guard';
import { PaymentsService } from './payments.service';
import { APPLE_FORWARDED_HEADER, AppleIapService } from './apple/apple-iap.service';
import { AppleNotificationDto, CreateAppleIntentDto, VerifyAppleTransactionDto } from './dto/apple-iap.dto';
import { parseTrackingAuthorized } from '../ads/tracking-authorized';
import { appSale } from '../market/payments-available';
import { CreateBoostOrderDto } from './dto/create-boost-order.dto';
import { CreateSubscriptionOrderDto } from './dto/create-subscription-order.dto';
import { CreateContactRevealCreditsOrderDto } from './dto/create-contact-reveal-credits-order.dto';
import { CreateInstantAlertsOrderDto } from './dto/create-instant-alerts-order.dto';
import { PreviewBoostPricingDto } from './dto/preview-boost-pricing.dto';

/** The request headers an order is judged by. */
type PurchaseHeaders = Partial<Record<'x-tracking-authorized' | 'x-client' | 'x-app-platform' | 'x-google-billing-token', string>>;

/** What the order needs to remember about the client for the sake of the conversion upload that
 * happens much later, in a webhook with none of this context: whether ad tracking was allowed
 * (iOS ATT — see ads/tracking-authorized.ts) and which client the purchase was made from.
 * `x-client` is absent from every mobile build shipped before it existed, so null means unknown
 * rather than web. An app's order is refused here if its store's rules do not allow it (`appSale`);
 * where Google must be told of the sale, its token is kept with the order. */
function purchaseContext(headers: PurchaseHeaders, free = false): {
  adsTrackingAuthorized?: boolean;
  platform?: string;
  googleBillingToken?: string;
} {
  const clientHeader = headers['x-client'];
  const authorized = parseTrackingAuthorized(headers['x-tracking-authorized']);
  return {
    ...appSale(clientHeader, headers['x-app-platform'], headers['x-google-billing-token'], free),
    ...(authorized === false ? { adsTrackingAuthorized: false } : {}),
    ...(clientHeader === 'app' || clientHeader === 'web' ? { platform: clientHeader } : {}),
  };
}

@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly appleIap: AppleIapService,
  ) {}

  @Post('orders')
  @UseGuards(AuthGuard)
  createOrder(
    @Body() dto: CreateBoostOrderDto,
    @CurrentUser() user: RequestUser,
    @Headers() headers: PurchaseHeaders = {},
  ): Promise<CreateBoostOrderResponseDto> {
    return this.paymentsService.createBoostOrder(
      user.id,
      dto.listingId,
      dto.boostDays,
      dto.discountCode,
      { ...purchaseContext(headers, dto.useReferralCredit === true), ...(dto.source ? { source: dto.source } : {}) },
      dto.useReferralCredit,
    );
  }

  @Get('boost-pricing-preview')
  @UseGuards(AuthGuard)
  previewBoostPricing(
    @Query() dto: PreviewBoostPricingDto,
    @CurrentUser() user: RequestUser,
  ): Promise<BoostPricingPreviewDto> {
    return this.paymentsService.previewBoostPricing(user.id, dto.category, dto.discountCode, dto.listingId);
  }

  @Post('subscriptions')
  @UseGuards(AuthGuard)
  createSubscriptionOrder(
    @Body() dto: CreateSubscriptionOrderDto,
    @CurrentUser() user: RequestUser,
    @Headers() headers: PurchaseHeaders = {},
  ): Promise<CreateSubscriptionOrderResponseDto> {
    return this.paymentsService.createSubscriptionOrder(
      user.id,
      dto.tier,
      dto.months,
      dto.agentProUnits,
      dto.discountCode,
      purchaseContext(headers),
    );
  }

  @Post('listing-publish-order')
  @UseGuards(AuthGuard)
  createListingPublishOrder(
    @Body() dto: CreateListingPublishOrderDto,
    @CurrentUser() user: RequestUser,
    @Headers() headers: PurchaseHeaders = {},
  ): Promise<CreateListingPublishOrderResponseDto> {
    return this.paymentsService.createListingPublishOrder(
      user.id,
      dto.listingId,
      dto.boostDays,
      dto.discountCode,
      purchaseContext(headers),
    );
  }

  /** The Review step's "Post without Featured" button, after the advertiser backs out of the
   * listing-publish Razorpay checkout — see docs/plans/listing-publish-checkout-cancellation.md.
   * Owner-scoped, not the webhook: this is an explicit choice, not a payment confirmation. */
  @Post('listing-publish-order/:listingId/cancel')
  @UseGuards(AuthGuard)
  cancelListingPublishCheckout(
    @Param('listingId') listingId: string,
    @CurrentUser() user: RequestUser,
  ): Promise<ListingDetailDto> {
    return this.paymentsService.cancelListingPublishCheckout(user.id, listingId);
  }

  @Post('instant-alerts')
  @UseGuards(AuthGuard)
  createInstantAlertsOrder(
    @Body() dto: CreateInstantAlertsOrderDto,
    @CurrentUser() user: RequestUser,
    @Headers() headers: PurchaseHeaders = {},
  ): Promise<CreateInstantAlertsOrderResponseDto> {
    return this.paymentsService.createInstantAlertsOrder(
      user.id,
      dto.listingId,
      dto.discountCode,
      purchaseContext(headers),
    );
  }

  @Post('contact-reveal-credits')
  @UseGuards(AuthGuard)
  createContactRevealCreditsOrder(
    @Body() dto: CreateContactRevealCreditsOrderDto,
    @CurrentUser() user: RequestUser,
    @Headers() headers: PurchaseHeaders = {},
  ): Promise<CreateContactRevealCreditsOrderResponseDto> {
    return this.paymentsService.createContactRevealCreditsOrder(
      user.id,
      dto.discountCode,
      purchaseContext(headers),
    );
  }

  // ---- iOS In-App Purchase (docs/plans/ios-in-app-purchase.md) --------------------------------

  /** Step 1: the app says what it wants to buy; the server records it and returns the id that goes
   * to StoreKit as the `appAccountToken`. */
  @Post('apple/intent')
  @UseGuards(AuthGuard)
  createAppleIntent(@Body() dto: CreateAppleIntentDto, @CurrentUser() user: RequestUser) {
    if (dto.type === 'subscription') return this.appleIap.createIntent(user.id, { type: 'subscription', productId: dto.productId ?? '' });
    if (dto.type === 'credits') return this.appleIap.createIntent(user.id, { type: 'credits' });
    if (dto.type === 'listing_fee') return this.appleIap.createIntent(user.id, { type: 'listing_fee', listingId: dto.listingId ?? '' });
    if (dto.type === 'listing_fee_boost') {
      return this.appleIap.createIntent(user.id, { type: 'listing_fee_boost', listingId: dto.listingId ?? '', boostDays: dto.boostDays ?? 0 });
    }
    return this.appleIap.createIntent(user.id, { type: 'boost', listingId: dto.listingId ?? '', boostDays: dto.boostDays ?? 0 });
  }

  /** Step 2: after StoreKit completes, the app sends Apple's signed transaction. Also what
   * Restore Purchases calls. Safe to repeat. */
  @Post('apple/verify')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  verifyAppleTransaction(@Body() dto: VerifyAppleTransactionDto, @CurrentUser() user: RequestUser) {
    return this.appleIap.verifyPurchase(user.id, dto.signedTransaction);
  }

  /** App Store Server Notifications V2 — Apple calls this server-to-server (renewals, expiry,
   * refunds). Public: authenticated by the signature on the payload, not by a session. */
  @Post('apple/notifications')
  @HttpCode(200)
  async appleNotifications(
    @Body() dto: AppleNotificationDto,
    @Headers(APPLE_FORWARDED_HEADER) forwarded?: string,
  ): Promise<{ success: true }> {
    await this.appleIap.handleNotification(dto.signedPayload, !!forwarded);
    return { success: true };
  }

  /** Public (no AuthGuard) — Razorpay calls this server-to-server, authenticated by HMAC
   * signature instead of a Bearer token. Needs the exact raw body (see main.ts's
   * `rawBody: true`), not the JSON-parsed one, to verify that signature. */
  @Post('webhook')
  @HttpCode(200)
  async webhook(@Req() req: RawBodyRequest<Request>, @Headers('x-razorpay-signature') signature?: string): Promise<{ success: true }> {
    await this.paymentsService.handleWebhook(req.rawBody ?? Buffer.from(''), signature);
    return { success: true };
  }
}
