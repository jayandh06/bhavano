import { daysAgoInZone, todayInZone, zonedDayEnd, zonedDayStart } from "@bhavano/types/zonedTime";
import { currentAdminMarket } from "./market";

/** Shared calendar-day math for every admin screen's date-range filter, in the admin market's time zone: IST for India,
 * Eastern (EST/EDT) for the US.
 *
 * Dates round-trip through the URL as plain `YYYY-MM-DD` (so a native `<input type="date">` reads them back directly)
 * and only get widened to real instants right before a BFF call — `marketDayStart`/`marketDayEnd` do that widening.
 * `marketToday`/`marketDaysAgo` compute the `YYYY-MM-DD` values themselves, for both the quick presets
 * (DateRangeFilter) and each page's own default-to-"1 day" fallback when no range is in the URL at all.
 */

/** An inclusive range from the start of the "from" day to the last millisecond of the "to" day, each carrying the
 * market zone's offset on that day: `+05:30` for India (unchanged from before), `-05:00` or `-04:00` for the US. */
export function marketDayStart(d: string | undefined): string | undefined {
  return d ? zonedDayStart(d, currentAdminMarket().timeZone) : undefined;
}

export function marketDayEnd(d: string | undefined): string | undefined {
  return d ? zonedDayEnd(d, currentAdminMarket().timeZone) : undefined;
}

/** Today's calendar day in the market's zone as `YYYY-MM-DD`. */
export function marketToday(): string {
  return todayInZone(currentAdminMarket().timeZone);
}

/** `YYYY-MM-DD` for the start of a `days`-day window ending today in the market's zone — `marketDaysAgo(1)` is today
 * itself (a 1-day window), `marketDaysAgo(7)` is 6 days before today (a 7-day window inclusive of today), and so on. */
export function marketDaysAgo(days: number): string {
  return daysAgoInZone(days, currentAdminMarket().timeZone);
}
