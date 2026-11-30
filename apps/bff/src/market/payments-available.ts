import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { bothAppsSell } from '@bhavano/types/market';
import { MARKET } from './market-config';

const unavailable = () => new ForbiddenException({ code: 'PAYMENTS_UNAVAILABLE', message: 'Payments are not available yet.' });

/** Refuses what only the iPhone app can complete (an Apple purchase) where that app does not sell, even if the website does. */
export function assertIosPaymentsEnabled(): void {
  if (!MARKET.paymentsEnabled || !MARKET.iosPaymentsEnabled) throw unavailable();
}

/** Refuses what offers a purchase to people in either app (a Featured message) unless both apps sell. */
export function assertBothAppsSell(): void {
  if (!bothAppsSell(MARKET)) throw unavailable();
}

/** Refuses anything that would take money where nothing is sold. Free grants do not pass through here. */
export function assertPaymentsEnabled(): void {
  if (!MARKET.paymentsEnabled) throw unavailable();
}

/** Google's tokens are long, but not this long. */
const MAX_TOKEN_LENGTH = 4096;

/**
 * Whether an order sent by a phone app may be taken, and what to keep from it. The website is not asked. Where the Android app sells
 * under Google's alternative billing, its order must carry Google's token. `free` is a credit being spent: nothing is sold.
 */
export function appSale(client?: string, appPlatform?: string, googleToken?: string, free = false): { googleBillingToken?: string } {
  if (client !== 'app' || free) return {};
  const needsGoogle = new BadRequestException({ code: 'GOOGLE_BILLING_REQUIRED', message: 'Please update the app to buy this.' });
  if (appPlatform === 'android') {
    if (!MARKET.paymentsEnabled || !MARKET.androidPaymentsEnabled) throw unavailable();
    if (!MARKET.androidReportsToGoogle) return {};
    const token = googleToken?.trim();
    if (!token || token.length > MAX_TOKEN_LENGTH) throw needsGoogle;
    return { googleBillingToken: token };
  }
  if (appPlatform) {
    assertIosPaymentsEnabled();
    return {};
  }
  // A build too old to say which phone it is, so both apps must sell.
  assertBothAppsSell();
  if (MARKET.androidReportsToGoogle) throw needsGoogle;
  return {};
}
