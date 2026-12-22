"use client";

import Link from "next/link";
import { pushDataLayerEvent } from "@/lib/gtm";
import { withBasePath } from "@/lib/basePath";
import type { HomeIntent, HomeIntentKey } from "@/lib/homeIntent";

/** A tap is written as a synthetic page view (`/home-intent/<choice>`), like AdLandingCard's, so
 * admin Page visits shows it. Showing the row writes nothing: that would make every bounce two pages. */
function recordTap(choice: HomeIntentKey) {
  pushDataLayerEvent("home_intent_click", { choice });
  void fetch(withBasePath("/api/analytics/pageview"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: `/home-intent/${choice}` }),
    keepalive: true,
  }).catch(() => {
    // Best-effort: a lost tap must not get in the visitor's way.
  });
}

/** Buy / Rent / Post my property, in the homepage hero. Plain links, in the server HTML; the only
 * reason this is a Client Component is the tap tracking. See docs/plans/homepage-intent-row.md. */
export function HomeIntentRow({ intents }: { intents: HomeIntent[] }) {
  return (
    <nav aria-labelledby="home-intent-label" className="mt-3.5 sm:mt-4 sm:flex sm:items-center sm:gap-4">
      <p id="home-intent-label" className="m-0 mb-1.5 sm:mb-0 text-meta font-semibold text-text">
        What would you like to do?
      </p>
      <div className="flex gap-2">
        {intents.map(({ key, label, href }) => (
          <Link
            key={key}
            href={href}
            onClick={() => recordTap(key)}
            className={`flex-auto sm:flex-none inline-flex items-center justify-center h-11 px-3 sm:px-6 rounded-lg border border-green text-[14px] font-bold no-underline whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green ${
              key === "post" ? "bg-green text-on-green" : "bg-surface text-green hover:bg-surface-alt"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
