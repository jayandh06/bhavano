import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { MARKET } from './market-config';

const unavailable = () => new ForbiddenException({ code: 'PAYMENTS_UNAVAILABLE', message: 'Payments are not available yet.' });

/** Refuses what only an app can complete (an Apple purchase) or what offers a purchase inside one (a Featured message), where the
 * apps do not sell, even if the website does. */
export function assertAppPaymentsEnabled(): void {
  if (!MARKET.paymentsEnabled || !MARKET.appPaymentsEnabled) throw unavailable();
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
  // An iPhone, or a build too old to say which phone it is.
  assertAppPaymentsEnabled();
  if (!appPlatform && MARKET.androidReportsToGoogle) throw needsGoogle;
  return {};
}
