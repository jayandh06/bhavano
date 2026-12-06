/**
 * Calendar days and clock labels in a market's time zone (`MarketConfig.timeZone`), for code that runs on a server in
 * UTC and in browsers anywhere: the admin app and the BFF's admin endpoints.
 *
 * India (Asia/Kolkata) has one fixed offset, so the old code hard-coded "+05:30". The US (America/New_York) moves
 * between EST (-05:00) and EDT (-04:00), so every offset here is worked out for the instant in question. For India the
 * strings these return are exactly what the hard-coded versions produced, e.g. `2026-12-06T00:00:00.000+05:30`.
 */
/** `YYYY-MM-DD` for the calendar day `at` falls on in `timeZone`. */
export declare function dayInZone(at: Date, timeZone: string): string;
/** The zone's UTC offset at `at`, in minutes east of UTC: 330 for IST, -300 for EST, -240 for EDT. */
export declare function zoneOffsetMinutes(at: Date, timeZone: string): number;
/** The first instant of `day` in `timeZone`, e.g. `2026-12-06T00:00:00.000-05:00`. */
export declare function zonedDayStart(day: string, timeZone: string): string;
/** The last millisecond of `day` in `timeZone`, e.g. `2026-12-06T23:59:59.999-05:00`. */
export declare function zonedDayEnd(day: string, timeZone: string): string;
/** Today in `timeZone`, as `YYYY-MM-DD`. */
export declare function todayInZone(timeZone: string, now?: Date): string;
/** `YYYY-MM-DD` for the first day of a `days`-day window ending today in `timeZone` (1 is today itself). */
export declare function daysAgoInZone(days: number, timeZone: string, now?: Date): string;
/** The zone's short name at `at` in `locale`: "IST" for India, "EST" or "EDT" for New York depending on the date. */
export declare function zoneAbbreviation(timeZone: string, locale: string, at?: Date): string;
