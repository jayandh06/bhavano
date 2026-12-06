import { zoneAbbreviation } from "@bhavano/types/zonedTime";
import { currentAdminMarket } from "./market";

/** Every timestamp in the admin app renders in the market's own time zone, regardless of the server or viewer's own zone:
 * India's admin shows IST (Asia/Kolkata), the US admin shows Eastern time (America/New_York, EST or EDT by season). The
 * app host runs UTC, so passing `timeZone` isn't optional decoration: without it, `Date.prototype.toLocale*` methods fall
 * back to the runtime's own zone, which for a date near midnight can silently render the wrong calendar day, not just
 * the wrong clock time. */

/** Date only, no time-of-day — e.g. "2 Sept 2026" (India) or "Sep 2, 2026" (US). No zone suffix: a bare date doesn't
 * carry the same at-a-glance ambiguity a clock time does, but the timeZone is still load-bearing for which day it
 * resolves to. */
export function formatDate(value: string | Date): string {
  const { locale, timeZone } = currentAdminMarket();
  return new Date(value).toLocaleDateString(locale, { timeZone, dateStyle: "medium" });
}

/** A short date with no time, e.g. "2 Sept 2026" / "Sep 2, 2026", or without the year when `withYear` is false. */
export function formatShortDate(value: string | Date, withYear = true): string {
  const { locale, timeZone } = currentAdminMarket();
  return new Date(value).toLocaleDateString(locale, {
    timeZone,
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  });
}

/** Date and time — e.g. "2 Sept 2026, 5:36 pm IST" or "Sep 2, 2026, 8:06 AM EDT". The explicit suffix is the point:
 * without it, a reader has no way to tell this isn't their own browser's local time. The US suffix is EST or EDT for
 * the timestamp's own date. */
export function formatDateTime(value: string | Date): string {
  const { locale, timeZone } = currentAdminMarket();
  const at = new Date(value);
  const formatted = at.toLocaleString(locale, { timeZone, dateStyle: "medium", timeStyle: "short" });
  return `${formatted} ${zoneAbbreviation(timeZone, locale, at)}`;
}

/** The market's zone as a short label for headings and filter labels, e.g. "IST", or "EST"/"EDT" for today's date. */
export function marketZoneLabel(): string {
  const { locale, timeZone } = currentAdminMarket();
  return zoneAbbreviation(timeZone, locale);
}
