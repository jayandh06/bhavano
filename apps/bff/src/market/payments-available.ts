import { ForbiddenException } from '@nestjs/common';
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
