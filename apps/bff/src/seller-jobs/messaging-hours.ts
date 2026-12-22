import { MARKET_TIME_ZONE } from '../market/market-config';

/** Sellers are messaged, and their ads released, between 09:00 and 21:00 market time only. */
const FROM_HOUR = 9;
const UNTIL_HOUR = 21;

export function isSellerMessagingHour(now: Date): boolean {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: MARKET_TIME_ZONE }).format(now),
  );
  return hour >= FROM_HOUR && hour < UNTIL_HOUR;
}
