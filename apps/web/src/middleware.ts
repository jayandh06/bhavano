import { NextRequest, NextResponse } from "next/server";
import type { NextFetchEvent } from "next/server";
import { isBotUserAgent } from "@bhavano/types/botUserAgent";
import { sanitizePageViewQuery } from "@bhavano/types/pageViewQuery";
import { citySlugForRoute } from "@/lib/cityFromRoute";
import { shouldReplaceAcquisition } from "@/lib/acquisitionCookie";
import { sessionCookieOptions } from "@/lib/sessionCookie";
import { cookieName } from "@/lib/cookieNames";
import { visitorIp } from "@/lib/clientIp";
import { VIEWING_AS_COOKIE } from "@/lib/viewingAs";

const ACQUISITION_COOKIE = cookieName("bhavano_acq");
const SESSION_COOKIE = cookieName("bhavano_sid");
const CITY_COOKIE = cookieName("bhavano_city");
const REFERRAL_COOKIE = cookieName("bhavano_ref");
// 30 days — long enough to still attribute a signup that happens a few visits after the user's
// first-ever landing, without pinning the cookie down indefinitely.
const ACQUISITION_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
// Same window as the acquisition cookie, for the same reason — see
// docs/plans/bhavano-referral-program-implementation.md's Phase 1. Unlike bhavano_acq (first-touch,
// written once and never overwritten), this one is latest-wins: every visit carrying a `ref` param
// refreshes it, matching the source doc's "if they open several links before signing up, the
// latest one wins" rule.
const REFERRAL_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
// 90 days. Longer than the acquisition window above because this is a stated preference, not an
// attribution horizon — someone who picked Chennai in March still lives in Chennai in May.
const CITY_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 90;
const BFF_URL = process.env.BFF_INTERNAL_URL ?? "http://localhost:4000";

interface ResolvedSource {
  source: string;
  medium?: string;
  campaign?: string;
  /** Google Ads click-identifying params, from the account's Final URL suffix
   * (gclid={gclid}&campaignid={campaignid}&adgroupid={adgroupid}&adid={creative}) — resolved
   * independently of source/medium/campaign below, since a Google Ads click carries these
   * regardless of whether the link was also UTM-tagged. */
  gclid?: string;
  /** Facebook / Instagram click id; on organic Facebook clicks too, so it is stored but never treated as "paid". */
  fbclid?: string;
  campaignId?: string;
  adGroupId?: string;
  adId?: string;
}

/**
 * Resolves where a visitor came from — UTM params if the landing link was tagged, else the
 * external Referer header's hostname, else "direct" — plus, independently, any Google Ads click
 * params on the URL. Shared by both cookies below: the permanent first-touch one and the
 * per-session visit log, since it's the same computation either way.
 */
function resolveSource(request: NextRequest): ResolvedSource {
  const { searchParams } = request.nextUrl;
  const gclid = searchParams.get("gclid") ?? undefined;
  // A Meta (Facebook / Instagram) ad carries its ids in the ad's URL parameters (meta_campaign_id={{campaign.id}} and so on); they fill the same three fields a Google Ads click does.
  const googleAdsParams = {
    gclid,
    fbclid: searchParams.get("fbclid") ?? undefined,
    campaignId: searchParams.get("campaignid") ?? searchParams.get("meta_campaign_id") ?? undefined,
    adGroupId: searchParams.get("adgroupid") ?? searchParams.get("meta_adset_id") ?? undefined,
    adId: searchParams.get("adid") ?? searchParams.get("meta_ad_id") ?? undefined,
  };

  const utmSource = searchParams.get("utm_source");
  if (utmSource) {
    return {
      source: utmSource,
      medium: searchParams.get("utm_medium") ?? undefined,
      campaign: searchParams.get("utm_campaign") ?? undefined,
      ...googleAdsParams,
    };
  }

  // A bare gclid with no utm_source is Google Ads' own auto-tagging having fired — a stronger
  // signal than an absent UTM param, so it wins over the referrer/"direct" fallback below. An
  // explicit utm_source (handled above) still takes precedence over this.
  if (gclid) {
    return { source: "google", medium: "cpc", ...googleAdsParams };
  }

  const refererHost = safeHostname(request.headers.get("referer"));
  if (refererHost && !isOwnHost(refererHost, request)) {
    return { source: refererHost, medium: "referral", ...googleAdsParams };
  }
  return { source: "direct", ...googleAdsParams };
}

/** Whether a Referer host is really us, so internal navigation isn't logged as somebody else's
 * referral.
 *
 * This used to compare against `request.nextUrl.hostname` alone, and that never matched in
 * production: behind Caddy, `nextUrl` carries the internal origin the container was reached on,
 * not the public name. So *every* internal navigation was logged as a referral — which is why
 * `www.bhavano.com` itself showed up as a referral source 28 times in a day (an apex/www mismatch
 * could never produce that; only a comparison against something that is neither can), alongside
 * 347 sessions in a week as `bhavano.com`. Both were inflating referral and hiding what those
 * visitors actually arrived from.
 *
 * So the public host is taken from the headers that actually carry it, with `nextUrl` kept as a
 * last resort for the dev server. `x-forwarded-host` before `host` because a proxy that rewrites
 * Host records the original there. Hosts are compared with a leading `www.` stripped, so the apex
 * and www names count as each other — and with no hardcoded domain, so this keeps working on
 * localhost and any preview host. A different subdomain (admin.bhavano.com, say) is still a
 * referral, which is right: separate property, not another door into this one.
 *
 * These headers are client-supplied and could be spoofed, which is harmless here: the only
 * consequence is recording "direct" instead of a referral for that one session. Nothing about
 * access, routing or rendering is decided from this. */
function isOwnHost(refererHost: string, request: NextRequest): boolean {
  const bare = (host: string) => host.toLowerCase().replace(/:\d+$/, "").replace(/^www\./, "");
  const candidates = [
    request.headers.get("x-forwarded-host"),
    request.headers.get("host"),
    request.nextUrl.hostname,
  ];
  const referer = bare(refererHost);
  return candidates.some((candidate) => candidate && bare(candidate) === referer);
}

/** The visitor's IP: see `lib/clientIp` for which `X-Forwarded-For` entry that is. */
function clientIp(request: NextRequest): string | undefined {
  return visitorIp(request.headers.get("x-forwarded-for"));
}

function safeHostname(url: string | null): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).hostname;
  } catch {
    return undefined;
  }
}

/**
 * Four things happen here. The first three are first-touch/first-visit-of-session only (skipped
 * entirely once their cookie already exists) or, for the fourth, log on every request instead:
 *
 * 1. `bhavano_acq` — a permanent (30-day) cookie capturing the user's very first-ever landing
 *    source, read at signup time (see lib/bff.ts) and persisted once onto the new User row.
 * 2. `bhavano_sid` — a session cookie (no maxAge, dies when the browser closes) identifying this
 *    browsing session. The first request of each session fires an async, non-blocking call to
 *    the BFF to log a Visit row (source/medium/campaign/landing path) for it — one row per
 *    session, not per page load. If that session later logs in, AuthService links the Visit to
 *    the user (see auth.service.ts's linkVisitToUser).
 * 3. `bhavano_city` — the city the visitor is currently looking at, so the homepage and the
 *    account/static pages can open on it next time instead of always on Bengaluru. This has to
 *    live here rather than in the pages that resolve the city, because a Server Component cannot
 *    set a cookie during render. Read by `lib/defaultCity.ts`; see
 *    docs/plans/visitor-location-default-city.md.
 * 4. The page-view trail (`PageView`, keyed by the same `bhavano_sid`) — unlike 1-3, this fires
 *    on every real navigation, not just the session's first, so it isn't gated by the
 *    already-have-both-cookies early return further down. See PageView's schema comment for why
 *    it's a separate row per view rather than an update to the Visit row from #2.
 *
 * See docs/plans/analytics-bot-filtering-and-attribution.md for why each guard below exists,
 * what it measured, and the one gap it accepts (client-side navigations go uncounted).
 *
 * All four are skipped entirely for requests that aren't a person looking at a page — prefetches,
 * prerenders, crawlers, and background link-walkers. Those four guards run first, before any
 * cookie is set or anything is logged; each carries its own note on what it caught in production.
 */
export function middleware(request: NextRequest, event: NextFetchEvent): NextResponse {
  // Next.js's client router prefetches every `<Link>` it can see (Footer alone renders one per
  // city — 40+ links — and the homepage/listing/browse grids add dozens more per page), issuing
  // a real HTTP request for each one's RSC payload, tagged with this header. Nothing below this
  // point is a real visit: skip it, or the *last prefetch to resolve* — not the last page the
  // visitor actually chose — silently overwrites bhavano_city, and bhavano_acq/bhavano_sid get
  // set (and a Visit row logged) for pages nobody looked at. This was the cause of the "city
  // changes to something random after browsing for a bit" reports: any page whose Footer/grid
  // happened to render a link to `/{city}` (a bare city browse route, which `citySlugForRoute`
  // below treats as a deliberate city choice) would eventually get prefetched and silently win.
  //
  // IMPORTANT: this check is inert on Next 16 and has been since the upgrade. Next strips its own
  // routing headers before invoking middleware — verified 2026-09-16 by logging every
  // `next-*`/`rsc`/`sec-*` header the middleware actually receives while sending
  // `Next-Router-Prefetch: 1` and `RSC: 1` explicitly: both arrive as null, and the only one that
  // survives is `sec-fetch-dest`. So this never fired, which is the real reason Next's own
  // prefetching kept being logged as page views long after this guard shipped. What actually
  // stops it now is the navigation gate below (a prefetch is `sec-fetch-dest: empty`). Kept
  // anyway: it costs one header read, and it starts working again the day Next stops stripping it.
  if (request.headers.get('next-router-prefetch')) return NextResponse.next();
  // Staff viewing the site as a user ("View as user", lib/viewingAs.ts): not a visit by anyone,
  // and logging it would put staff browsing in that user's trail. See docs/plans/admin-view-as-user.md.
  if (request.cookies.has(VIEWING_AS_COOKIE) || request.nextUrl.pathname.endsWith('/impersonate')) return NextResponse.next();
  // A second, independent prefetch source: Chrome's own "Preload pages" setting (the Privacy
  // Preserving Prefetch Proxy) speculatively fetches links in the background through an
  // anonymizing Google-operated proxy — visible server-side only as a `Sec-Purpose: prefetch` (or
  // the legacy unprefixed `Purpose: prefetch`) request header, never `next-router-prefetch` (that
  // header is Next-internal and has nothing to do with this). Caught in production as a single
  // session logging 348 page views in ~6 minutes, entirely from a Google-owned "hosting" IP whose
  // reverse DNS was literally `*.fetch.tunnel.googlezip.net` — the same city-cookie-corruption and
  // phantom-Visit/PageView risk the check above exists for, just via a browser feature instead of
  // Next's router.
  // `prerender` as well as `prefetch`: Chrome's speculation rules can promote a prefetch to a
  // full prerender, which sends `Sec-Purpose: prerender` — no "prefetch" substring, so the
  // original check let it through, and unlike a prefetch it *does* look like a real navigation
  // to the gate below (a prerender is a genuine document load, just into a hidden tab). Nobody
  // has seen the page either way, so it isn't a visit.
  const purpose = (request.headers.get('sec-purpose') ?? request.headers.get('purpose'))?.toLowerCase();
  if (purpose?.includes('prefetch') || purpose?.includes('prerender')) return NextResponse.next();
  // A third source of phantom sessions, and by far the largest: crawlers. They discard cookies,
  // so every request arrives with no bhavano_sid and the block below dutifully logs a brand-new
  // Visit for it — one row per request, forever, which is why the admin Page visits screen showed
  // a thousand single-page "sessions" from each of seven sibling PetalBot IPs. 99.85% of all
  // visit rows were this. Dropped before any cookie is set or anything is logged, same as the
  // two prefetch guards above; see isBotUserAgent's own doc for why not-counting is the only real
  // fix here (grouping by IP would merge unrelated people behind carrier NAT).
  if (isBotUserAgent(request.headers.get('user-agent'))) return NextResponse.next();
  // The guard that actually stops background fetching, and the reason it has to exist: the three
  // above all identify a background fetch by a header the *fetcher* volunteers, and the one that
  // matters most — Next's own prefetch header — never arrives (see the note on it above). What
  // that let through, measured on 2026-09-16: 2,327 of 2,716 logged page views (86%) arrived
  // under 250ms after the previous one in the same session, each path was logged 3.51 times on
  // average (worst: 42), and the paths were exactly "every link on the page" — the nav's /post,
  // /messages and /favourites plus the visible listing cards, in one sub-second burst, repeated.
  // One session was credited with 656 views across 161 paths.
  //
  // So stop asking who sent the request and ask what kind of request it is. `Sec-Fetch-Dest` is a
  // browser-set header (not a Next one), so unlike the above it does survive to here:
  //   - `document`      a genuine top-level page load. Counted.
  //   - header absent   a client too old or too plain to send `Sec-Fetch-*`; counted rather than
  //                     dropped, since dropping it would silently lose real traffic. Scripted
  //                     clients that land here are isBotUserAgent's problem, not this one's.
  //   - anything else   `empty` (every RSC request, prefetch or not), `iframe`, `embed`: not a
  //                     person opening a page. Same treatment as a prefetch — no cookie, no
  //                     Visit, no PageView. Deliberately the same early return, since the
  //                     bhavano_city corruption the first guard was written for applies here too
  //                     (and, that guard being inert, this is what finally fixes it).
  //
  // The known cost: a client-side `<Link>` navigation is an RSC request, so it reads as `empty`
  // and is NOT counted here — the trail from middleware alone is "pages opened as documents".
  // SoftNavPageViews (root layout) closes that gap with a client ping on real pathname changes.
  // There is no way to separate a real client-side navigation from a prefetch in middleware,
  // because the two differ *only* by the header Next strips. Listing views are unaffected
  // (ListingCard opens in a new tab, a real document load).
  const fetchDest = request.headers.get('sec-fetch-dest');
  if (fetchDest !== null && fetchDest !== 'document') return NextResponse.next();

  const hasAcquisitionCookie = request.cookies.has(ACQUISITION_COOKIE);
  const hasSessionCookie = request.cookies.has(SESSION_COOKIE);
  // Computed here (rather than only inside the `!hasSessionCookie` block below) so the page-view
  // log below and the cookie this request may set agree on the same id even on a session's very
  // first request.
  const sessionId = request.cookies.get(SESSION_COOKIE)?.value ?? crypto.randomUUID();

  // Page-view trail (PageView, distinct from the once-per-session Visit row below) — logged for
  // every real navigation this middleware sees, unlike the acquisition/city bookkeeping further
  // down, which short-circuits once a session is already established. See PageView's schema
  // comment for what "every" means in practice and why this is fire-and-forget.
  event.waitUntil(
    fetch(`${BFF_URL}/analytics/pageview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // ip/userAgent are only read if this session has no Visit row yet, in which case the BFF
      // backfills one from them (AnalyticsService.backfillMissingVisit) — the once-per-session
      // /analytics/visit call below is a single fire-and-forget attempt, and a session that
      // loses it was otherwise invisible in admin analytics for good.
      body: JSON.stringify({
        sessionId,
        path: request.nextUrl.pathname,
        // Which filters the page was showing: /rent-lease alone does not say what was looked at.
        query: sanitizePageViewQuery(request.nextUrl.search) ?? undefined,
        ip: clientIp(request),
        userAgent: request.headers.get("user-agent") ?? undefined,
      }),
    }).catch(() => {
      // Best-effort — a dropped page-view log should never affect the page request itself.
    }),
  );

  // undefined = this page says nothing about the city; null = it says "all cities".
  // `rememberCity=0` is the search bar's own marker (see SearchBar.tsx/cityFromRoute.ts) — a
  // search result page still names a real city in its path, but showing it once is not the
  // visitor choosing it as their new default the way the city switcher is.
  const citySlug = citySlugForRoute(
    request.nextUrl.pathname,
    request.nextUrl.searchParams.get("city"),
    request.nextUrl.searchParams.get("rememberCity") !== "0",
  );
  const currentCity = request.cookies.get(CITY_COOKIE)?.value;
  // Only write when it actually changes, so the steady state stays a bare NextResponse.next()
  // with no Set-Cookie on every page view.
  const cityChanged =
    citySlug !== undefined && (citySlug === null ? currentCity !== undefined : currentCity !== citySlug);
  // A referral link's `?ref=<userId>` has to refresh bhavano_ref (latest-wins) on every visit that
  // carries one, so this can't join the other three in being skipped once the session's already
  // established — an already-cookied returning visitor clicking a *new* share link still needs to
  // overwrite the old referrer.
  const refParam = request.nextUrl.searchParams.get("ref");
  const resolved = resolveSource(request);
  // A visitor whose cookie says direct or organic, but who now arrives from an ad click, would otherwise be remembered as direct
  // for 30 days and the ad would never get credit for their sign-up. See docs/plans/ad-first-click-attribution.md.
  const upgradeAcquisition =
    hasAcquisitionCookie && shouldReplaceAcquisition(request.cookies.get(ACQUISITION_COOKIE)?.value, resolved);
  if (hasAcquisitionCookie && hasSessionCookie && !cityChanged && !refParam && !upgradeAcquisition) {
    // The one cookie written on every page view: the session lasts 30 minutes from the last one (lib/sessionCookie.ts).
    const steady = NextResponse.next();
    steady.cookies.set(SESSION_COOKIE, sessionId, sessionCookieOptions(process.env.NODE_ENV === "production"));
    return steady;
  }

  const response = NextResponse.next();

  // Explicit rather than left to default: every one of these three cookies was set without it,
  // and a stricter privacy mode (a browser's own tracking-prevention heuristics, or a
  // cookie-blocking extension) is more likely to distrust — cap, or drop outright — a cookie
  // that doesn't declare Secure, even when the connection genuinely is HTTPS throughout (Caddy
  // terminates TLS in front of every deployed environment). Gated on NODE_ENV rather than
  // hardcoded true: the local dev server runs on plain http://localhost, where a Secure cookie
  // is refused by the browser outright, silently breaking the exact mechanism this is meant to
  // protect.
  const secureCookie = process.env.NODE_ENV === "production";

  if (cityChanged) {
    if (citySlug === null) {
      response.cookies.delete(CITY_COOKIE);
    } else {
      response.cookies.set(CITY_COOKIE, citySlug, {
        httpOnly: true,
        sameSite: "lax",
        secure: secureCookie,
        path: "/",
        maxAge: CITY_COOKIE_MAX_AGE_SECONDS,
      });
    }
  }

  if (!hasAcquisitionCookie || upgradeAcquisition) {
    response.cookies.set(ACQUISITION_COOKIE, JSON.stringify(resolved), {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookie,
      path: "/",
      maxAge: ACQUISITION_COOKIE_MAX_AGE_SECONDS,
    });
  }

  // See docs/plans/bhavano-referral-program-implementation.md's Phase 1. Deliberately not gated on
  // `!hasAcquisitionCookie`/`!hasSessionCookie` like the two blocks above — a referral link can be
  // the visitor's 2nd, 10th, or 50th visit, not just their first.
  if (refParam) {
    response.cookies.set(REFERRAL_COOKIE, refParam, {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookie,
      path: "/",
      maxAge: REFERRAL_COOKIE_MAX_AGE_SECONDS,
    });
    event.waitUntil(
      fetch(`${BFF_URL}/referrals/click`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referralCode: refParam, sessionId }),
      }).catch(() => {
        // Best-effort — a dropped click log should never affect the page request itself, and
        // never should block/slow down a referral link resolving to the shared listing.
      }),
    );
  }

  // Written on every page view, not only the first: the session lasts 30 minutes from the last one, so a person who comes back
  // inside that window (a second tap on the same link from another app) continues the session instead of starting another.
  response.cookies.set(SESSION_COOKIE, sessionId, sessionCookieOptions(secureCookie));

  if (!hasSessionCookie) {
    event.waitUntil(
      fetch(`${BFF_URL}/analytics/visit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          source: resolved.source,
          medium: resolved.medium,
          campaign: resolved.campaign,
          gclid: resolved.gclid,
          fbclid: resolved.fbclid,
          campaignId: resolved.campaignId,
          adGroupId: resolved.adGroupId,
          adId: resolved.adId,
          landingPath: request.nextUrl.pathname,
          ip: clientIp(request),
          userAgent: request.headers.get("user-agent") ?? undefined,
          // Set by apps/mobile's appWebUrl() helper on every bhavano.com link the app opens in
          // its system browser (Boost/Instant Alerts checkout, Terms/Privacy, etc.) — the only
          // way this middleware can tell "the app's browser" apart from a person's own mobile
          // browser, since general in-app usage (browsing listings, messaging) never reaches this
          // web app at all. First-touch only, same as everything else in this block: a session
          // that started outside the app keeps reading as whatever device type its own User-Agent
          // implies even if the app later reuses that session's cookies.
          fromApp: request.nextUrl.searchParams.get("app") === "1",
        }),
      }).catch(() => {
        // Best-effort — a dropped visit log should never affect the page request itself.
      }),
    );
  }

  return response;
}

export const config = {
  // Skip API routes, Next internals, and anything that looks like a static file (has a dot in
  // the last path segment) — only real page navigations need first-touch/session capture.
  // "/" is listed by itself for a build with a base path: there the pattern below needs something after "/us/", so the US home page
  // alone ran no middleware and started no visit.
  matcher: ["/", "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
