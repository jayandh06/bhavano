"use client";

import { useEffect, useState } from "react";
import { getMarket } from "@bhavano/types/market";
import { zoneAbbreviation } from "@bhavano/types/zonedTime";
import { useAdminMarketId } from "./MarketContext";

/** The current time in the US market's zone (Eastern, EST or EDT by season), live in the top bar of the US admin, so a
 * reader working from India can tell at a glance what time it is for the people on the site. India's admin shows none:
 * its admins are on IST already. Rendered only after mount, since the server's clock and the browser's differ by the
 * time the page takes to arrive, which would be a hydration mismatch. */
export function MarketClock() {
  const marketId = useAdminMarketId();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    if (marketId !== "us") return;
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [marketId]);

  if (marketId !== "us") return null;
  const { locale, timeZone } = getMarket(marketId);
  const time = now?.toLocaleTimeString(locale, { timeZone, hour: "numeric", minute: "2-digit", second: "2-digit" });
  const day = now?.toLocaleDateString(locale, { timeZone, weekday: "short", month: "short", day: "numeric" });
  const zone = now ? zoneAbbreviation(timeZone, locale, now) : "";
  return (
    <span
      className="admin-nav-clock"
      title={`Current time in New York (${timeZone})`}
      aria-label={now ? `Current US Eastern time: ${day}, ${time} ${zone}` : undefined}
    >
      {now ? (
        <>
          <span className="admin-nav-clock-day">{day}, </span>
          <time dateTime={now.toISOString()}>{time}</time> <strong>{zone}</strong>
        </>
      ) : (
        // Holds the space until the first tick, so the bar doesn't shift when the time appears.
        <span style={{ visibility: "hidden" }}>00:00:00 AM EST</span>
      )}
    </span>
  );
}
