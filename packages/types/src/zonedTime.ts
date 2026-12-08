/**
 * Calendar days and clock labels in a market's time zone (`MarketConfig.timeZone`), for code that runs on a server in
 * UTC and in browsers anywhere: the admin app and the BFF's admin endpoints.
 *
 * India (Asia/Kolkata) has one fixed offset, so the old code hard-coded "+05:30". The US (America/New_York) moves
 * between EST (-05:00) and EDT (-04:00), so every offset here is worked out for the instant in question. For India the
 * strings these return are exactly what the hard-coded versions produced, e.g. `2026-12-06T00:00:00.000+05:30`.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(key: string, make: () => Intl.DateTimeFormat): Intl.DateTimeFormat {
  let f = formatters.get(key);
  if (!f) {
    f = make();
    formatters.set(key, f);
  }
  return f;
}

/** `YYYY-MM-DD` for the calendar day `at` falls on in `timeZone`. */
export function dayInZone(at: Date, timeZone: string): string {
  // en-CA formats as YYYY-MM-DD.
  return formatter(`day|${timeZone}`, () =>
    new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }),
  ).format(at);
}

/** The zone's UTC offset at `at`, in minutes east of UTC: 330 for IST, -300 for EST, -240 for EDT. */
export function zoneOffsetMinutes(at: Date, timeZone: string): number {
  const name =
    formatter(`offset|${timeZone}`, () => new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" }))
      .formatToParts(at)
      .find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const m = /^GMT([+-])(\d{2}):?(\d{2})?$/.exec(name);
  if (!m) return 0; // "GMT" itself
  const minutes = Number(m[2]) * 60 + Number(m[3] ?? 0);
  return m[1] === "-" ? -minutes : minutes;
}

function offsetSuffix(minutes: number): string {
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}

/** The instant a wall-clock time on `day` (`HH:MM:SS.mmm`) happens in `timeZone`, as an ISO string carrying that
 * zone's offset. Checked twice, so a day on which the clocks change still gets the offset in force at that time. */
function zonedIso(day: string, clock: string, timeZone: string): string {
  const asUtc = Date.parse(`${day}T${clock}Z`);
  let offset = zoneOffsetMinutes(new Date(asUtc), timeZone);
  const corrected = zoneOffsetMinutes(new Date(asUtc - offset * 60_000), timeZone);
  if (corrected !== offset) offset = corrected;
  return `${day}T${clock}${offsetSuffix(offset)}`;
}

/** The first instant of `day` in `timeZone`, e.g. `2026-12-06T00:00:00.000-05:00`. */
export function zonedDayStart(day: string, timeZone: string): string {
  return zonedIso(day, "00:00:00.000", timeZone);
}

/** The last millisecond of `day` in `timeZone`, e.g. `2026-12-06T23:59:59.999-05:00`. */
export function zonedDayEnd(day: string, timeZone: string): string {
  return zonedIso(day, "23:59:59.999", timeZone);
}

/** Today in `timeZone`, as `YYYY-MM-DD`. */
export function todayInZone(timeZone: string, now: Date = new Date()): string {
  return dayInZone(now, timeZone);
}

/** `YYYY-MM-DD` for the first day of a `days`-day window ending today in `timeZone` (1 is today itself). */
export function daysAgoInZone(days: number, timeZone: string, now: Date = new Date()): string {
  const today = todayInZone(timeZone, now);
  return new Date(Date.parse(`${today}T00:00:00Z`) - (days - 1) * DAY_MS).toISOString().slice(0, 10);
}

/** The zone's short name at `at` in `locale`: "IST" for India, "EST" or "EDT" for New York depending on the date. */
export function zoneAbbreviation(timeZone: string, locale: string, at: Date = new Date()): string {
  return (
    formatter(`abbr|${timeZone}|${locale}`, () => new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: "short" }))
      .formatToParts(at)
      .find((p) => p.type === "timeZoneName")?.value ?? timeZone
  );
}
