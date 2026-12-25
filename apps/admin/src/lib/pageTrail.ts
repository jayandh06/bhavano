import { readablePageViewQuery, type PublishedBy } from "@bhavano/types/pageViewQuery";
import { parsePostFieldEventPath, pinShiftLabel, POST_FIELD_PATH_PREFIX, postFieldTargetLabel, startChoiceLabel } from "@bhavano/types/postFieldEvents";
import { marketPath, type MarketId } from "@bhavano/types/market";

/** Which on-site link sent a visitor to `/post` — decodes the `?from=` query param every
 * `/post/*` synthetic path now carries (see
 * docs/plans/post-ad-funnel-step-tracking-and-entry-attribution.md and
 * packages/types/src/postEntry.ts, the shared slug list web/mobile both build these from). */
export const POST_ENTRY_LABELS: Record<string, string> = {
  header_desktop: "main header",
  header_mobile: "mobile header",
  utility_bar: "utility bar",
  drawer: "drawer",
  footer: "footer",
  my_listings_empty: "My Listings empty state",
  plans_table: "plans comparison table",
  plans_page: "plans page",
  requirements_feed: "requirements feed",
  ad_landing_card: "ad landing card",
  diwali_banner: "Diwali banner",
  home_intent: "homepage choice row",
  post_another_ad: "Post another ad button",
  bottom_tab: "bottom tab",
};

/** `/home-intent/<choice>` is a tap on the homepage's "What would you like to do?" row (HomeIntentRow.tsx). */
const HOME_INTENT_LABELS: Record<string, string> = {
  buy: "Buy",
  rent: "Rent",
  post: "Post my property",
};

function entrySuffix(params: URLSearchParams): string {
  const from = params.get("from");
  if (!from) return "";
  return ` — from ${POST_ENTRY_LABELS[from] ?? from}`;
}

const POST_STEP_LABELS: Record<string, string> = {
  category: "Category",
  "transaction-type": "Transaction type",
  details: "Details",
  preview: "Preview",
  offer: "Featured offer",
};

/** `/post/action?screen=...&event=...` is a click on the Featured offer screen or the "Your ad is
 * live!" screen, written by the web wizard (apps/web/src/lib/postActionTrail.ts). Event names to
 * readable text; an unknown one is shown as-is. */
const POST_ACTION_LABELS: Record<string, string> = {
  opened: "opened the Featured screen",
  closed: "closed it without buying",
  plan_selected: "chose a plan",
  pay_tapped: "tapped Pay",
  pay_fee_only: "tapped Post for the fee only",
  paid: "paid",
  activated: "Featured activated (no charge)",
  free_boost_used: "used a free Featured credit",
  cancelled: "closed the payment window",
  error: "checkout error",
  skipped: "tapped No thanks",
  make_featured: "tapped Make it Featured",
  share_whatsapp: "shared on WhatsApp",
  share_facebook: "shared on Facebook",
  share_poster: "shared the ad poster",
  view_ad: "tapped View my ad",
  edit_ad: "tapped Edit",
  post_another: "tapped Post another ad",
  my_listings: "tapped My listings",
  feedback: "tapped Feedback on posting",
};

/** `/post/login-required?step=...` carries the wizard's own internal `Step` value (web/mobile
 * PostAdWizard.tsx's `type Step`), not the kebab-case path slug above — `"review"`/
 * `"transactionType"`, not `"preview"`/`"transaction-type"`. Separate map, same labels. */
const WIZARD_STEP_LABELS: Record<string, string> = {
  category: "Category",
  transactionType: "Transaction type",
  details: "Details",
  review: "Preview",
};

/** Display form of a Page-visits trail entry.
 *
 * `/post/category`, `/post/transaction-type`, `/post/details`, `/post/preview` (each
 * `?from=<slug>`) are the wizard's own step arrivals — a client-state change, not a real
 * navigation, so PostAdWizard's StepTracker writes one of these synthetically on every step
 * instead of leaving category/transactionType/details invisible here (only preview and success
 * used to be). `/post/login-required?step=...` is the same trick for the login wall. See
 * docs/plans/post-ad-funnel-step-tracking-and-entry-attribution.md.
 *
 * The web wizard writes `/post/error?stage=publish&reason=...` when Publish or checkout fails
 * (see reportPostError in the web PostAdWizard) — PageView stores only a path, so the reason rides
 * in the query string, percent-encoded. Shown decoded and flagged so an error reads as one at a
 * glance instead of as a page nobody visited.
 *
 * `/post/boost-recovery?event=...&trigger=...` is the same trick for the boost recovery dialog
 * (see reportBoostRecoveryEvent in the web PostAdWizard, docs/plans/boost-recovery-dialog.md) —
 * GTM/GA4 sees these separately via pushDataLayerEvent, but that never reaches this trail, which
 * only reads PageView rows.
 *
 * `/post/fee-only-nudge?event=shown|paid|kept_featured|closed|back&trigger=back|exit|return` is the message on Preview that
 * takes Featured off and offers the platform fee alone when a seller starts to leave (reportFeeOnlyNudgeEvent in the web
 * PostAdWizard, docs/plans/fee-and-featured-payment-dropoff-2026-12.md).
 *
 * `/login-nudge?event=...&surface=...` is the same trick again, for the listing-detail login ask
 * (see reportLoginNudgeEvent in web's ListingLoginNudge.tsx) — shown/logged-in/dismissed for
 * either the dismissible card ("web_prompt") or Google One Tap ("one_tap"), the only way to see
 * whether an anonymous visitor who was pinged to log in actually did.
 *
 * `/post/exit-reason?event=shown|answered|dismissed|post_for_me&trigger=…&reason=…` is the post form's exit question and
 * `/post/finish-prompt?event=shown|clicked|dismissed` the site-wide "Finish your ad" prompt (PostExitPrompt.tsx and
 * UnfinishedAdPrompt.tsx in web, docs/plans/recover-sellers-who-leave-without-posting.md).
 *
 * `/get-app?event=click|dismiss&placement=…&to=…` is web's get-the-app controls (reportGetAppEvent,
 * docs/plans/drive-users-to-android-app.md); `/app-install?source=…&medium=…&campaign=…` is the
 * mobile app's first launch after a fresh install, carrying the Play install referrer
 * (recordInstallReferrerOnce). */
/** The web post form's exit question answers (PostExitPrompt.tsx). */
const EXIT_REASON_LABELS: Record<string, string> = {
  location: "the location / map",
  photos: "photos",
  fields: "too many questions",
  browsing: "just looking",
  other: "something else",
};

/** The trail rows our own server writes, not the visitor's browser or app. */
const AD_LIVE_PATH = "/post/success";
const REQUIREMENT_POSTED_PATH = "/requirement/success";

/** `by=` on an ad-live row (PUBLISHED_BY in @bhavano/types/pageViewQuery), as words. */
const PUBLISHED_BY_LABELS: Record<PublishedBy, string> = {
  seller: "Ad went live \u2014 the seller posted it",
  payment: "Ad went live \u2014 payment received",
  schedule: "Ad went live \u2014 at its scheduled time",
  staff: "Ad went live \u2014 published by staff",
  auto: "Ad went live \u2014 automatically, after waiting unpaid",
};

/** Why a photo was unreadable, in words: "read_NotReadableError" becomes "the browser could not read the file, NotReadableError". */
function photoRefusalCause(cause: string): string {
  if (cause === "empty") return "the file was empty";
  if (cause === "not_image") return "the file was not an image";
  if (cause === "undecodable") return "too big to send and could not be opened";
  if (cause.startsWith("read_")) return `the browser could not read the file, ${cause.slice("read_".length)}`;
  if (cause.startsWith("convert_")) return `resizing failed, ${cause.slice("convert_".length)}`;
  return cause;
}

/** The path without its query, and the query's params. Null params when the path can't be parsed. */
function splitPath(path: string): { pathname: string; params: URLSearchParams } {
  const at = path.indexOf("?");
  return at === -1
    ? { pathname: path, params: new URLSearchParams() }
    : { pathname: path.slice(0, at), params: new URLSearchParams(path.slice(at + 1)) };
}

const CALLBACK_EVENT_LABELS: Record<string, string> = {
  tapped: "Tapped Request a callback",
  code_sent: "Callback request: code sent to their number",
  sent: "Callback request sent to the owner",
  contact_login: "Tapped View contact while logged out",
  message_login: "Tapped Message while logged out",
};

export function trailEntry(path: string): { text: string; isError: boolean } {
  const { pathname, params: query } = splitPath(path);
  if (pathname === AD_LIVE_PATH) {
    const by = query.get("by") as PublishedBy | null;
    return { text: (by && PUBLISHED_BY_LABELS[by]) || "Ad went live (who published it wasn't recorded)", isError: false };
  }
  if (pathname === REQUIREMENT_POSTED_PATH) return { text: "Requirement posted", isError: false };
  if (pathname === `${AD_LIVE_PATH}/share-whatsapp`) return { text: "Ad live \u2014 shared on WhatsApp", isError: false };
  if (pathname === `${AD_LIVE_PATH}/share-poster`) return { text: "Ad live \u2014 shared the ad poster", isError: false };
  if (path.startsWith("/home-intent/")) {
    const choice = path.slice("/home-intent/".length);
    return { text: `Homepage choice — tapped ${HOME_INTENT_LABELS[choice] ?? choice}`, isError: false };
  }
  if (path.startsWith("/get-app")) return { text: getAppLabel(path), isError: false };
  if (path.startsWith("/app-install")) return { text: appInstallLabel(path), isError: false };
  for (const [slug, label] of Object.entries(POST_STEP_LABELS)) {
    if (!path.startsWith(`/post/${slug}`)) continue;
    try {
      const params = new URL(path, "https://x.invalid").searchParams;
      return { text: `Reached ${label} step${entrySuffix(params)}`, isError: false };
    } catch {
      return { text: path, isError: false };
    }
  }
  if (path.startsWith("/post/login-required")) {
    try {
      const params = new URL(path, "https://x.invalid").searchParams;
      const step = params.get("step") ?? "unknown";
      return { text: `Login wall shown (at ${WIZARD_STEP_LABELS[step] ?? step})`, isError: false };
    } catch {
      return { text: path, isError: false };
    }
  }
  if (path.startsWith("/callback-request?")) {
    const kind = { pg: " (PG ad)", rent: " (rent ad)", sell: " (sale ad)" }[query.get("kind") ?? ""] ?? "";
    const event = query.get("event") ?? "unknown";
    return { text: `${CALLBACK_EVENT_LABELS[event] ?? `Callback request: ${event}`}${kind}`, isError: false };
  }
  if (path.startsWith("/login-nudge")) {
    try {
      const params = new URL(path, "https://x.invalid").searchParams;
      const event = params.get("event") ?? "unknown";
      const surface = params.get("surface") === "one_tap" ? "One Tap" : "card";
      const label =
        event === "shown"
          ? `Login nudge shown (${surface})`
          : event === "login"
            ? `Login nudge — logged in (${surface})`
            : event === "dismissed"
              ? `Login nudge — dismissed (${surface})`
              : `Login nudge: ${event} (${surface})`;
      return { text: label, isError: false };
    } catch {
      return { text: path, isError: false };
    }
  }
  if (path.startsWith("/post/action")) {
    try {
      const params = new URL(path, "https://x.invalid").searchParams;
      const screenParam = params.get("screen");
      if (screenParam === "slotcap") {
        // "Your slots are full": shown on the first step or when publish was refused, then which way they went.
        const event = params.get("event") ?? "unknown";
        const surface = params.get("surface") ?? "";
        const [where, what] = surface.split("_");
        const place = where === "category" ? "before filling in the form" : "on Publish";
        const label =
          event === "shown"
            ? `Slots full — notice shown (${place})`
            : event === "clicked"
              ? `Slots full — tapped ${what === "pack" ? "Seller pack" : what === "pro" ? "Agent Pro" : "Close an ad"} (${place})`
              : event === "check_again"
                ? "Slots full — tapped \"I closed one, try again\""
                : `Slots full: ${event}`;
        return { text: label, isError: event === "shown" && where === "review" };
      }
      if (screenParam === "upsell" && params.get("surface") === "interest_contact") {
        // The owner's interested list (Admin -> Settings -> Seeker contact): unlocking a person's number, or the "Make it Featured" link beside it.
        const event = params.get("event") ?? "unknown";
        const what = event === "unlock_tapped" ? "tapped Unlock contact" : event === "clicked" ? "tapped Make it Featured" : event;
        return { text: `Interested list \u2014 ${what}`, isError: false };
      }
      if (screenParam === "share") {
        const event = params.get("event") ?? "unknown";
        const where = params.get("surface") === "listing_page" ? "their listing page" : "My listings";
        return { text: `Owner share \u2014 ${POST_ACTION_LABELS[event] ?? event} (${where})`, isError: false };
      }
      if (screenParam === "upsell") {
        const where = params.get("surface") === "listing_page" ? "their listing page" : "My listings";
        const event = params.get("event") ?? "unknown";
        const what = event === "shown" ? "shown" : event === "clicked" ? "tapped Make it Featured" : event === "dismissed" ? "dismissed (Not now)" : event;
        return { text: `Featured prompt \u2014 ${what} (${where})`, isError: false };
      }
      const screen = screenParam === "offer" ? "Featured offer" : screenParam === "boost" ? "Featured upgrade" : screenParam === "preview" ? "Preview" : "Ad live";
      const event = params.get("event") ?? "unknown";
      const days = params.get("days");
      const what = POST_ACTION_LABELS[event] ?? event;
      return { text: `${screen} \u2014 ${what}${days ? ` (${days} days)` : ""}`, isError: event === "error" };
    } catch {
      return { text: path, isError: false };
    }
  }
  if (path.startsWith(POST_FIELD_PATH_PREFIX)) {
    const e = parsePostFieldEventPath(path);
    if (!e) return { text: path, isError: false };
    const where = e.field ? postFieldTargetLabel(e.field) : "the form";
    if (e.event === "photo_rejected") {
      const [reason, cause] = (e.field ?? "unknown").split(":");
      return { text: `Photo refused (${reason}${cause ? `: ${photoRefusalCause(cause)}` : ""})`, isError: true };
    }
    if (e.event === "saved_without_photos") return { text: "Saved the ad to add photos later", isError: false };
    if (e.event === "photo_files_opened") return { text: "Photos \u2014 tapped Choose from Files instead", isError: false };
    if (e.event === "photo_files_used") {
      const failed = e.field === "failed";
      return { text: `Photos \u2014 picked from Files, ${failed ? "still not usable" : "worked"}`, isError: failed };
    }
    if (e.event === "pin_set") {
      const how = { search: "from search", tap: "by tapping the map", drag: "by dragging the pin", gps: "from current location", map: "by moving the map", link: "from a pasted Maps link" }[e.field ?? ""];
      return {
        text: `Details \u2014 set the map pin${how ? ` ${how}` : ""}${e.ms !== null ? ` (after ${Math.round(e.ms / 1000)}s)` : ""}`,
        isError: false,
      };
    }
    if (e.event === "pin_settled") {
      const moves = e.left ?? 1;
      return {
        text: `Details \u2014 finished the location, pin placed ${moves} ${moves === 1 ? "time" : "times"} (${pinShiftLabel(e.field).toLowerCase()})`,
        isError: false,
      };
    }
    if (e.event === "pin_lookup_failed") return { text: "Details \u2014 the pin's address could not be looked up", isError: true };
    if (e.event === "start_tap" || e.event === "start_exit") {
      const seconds = e.ms !== null ? ` (after ${Math.round(e.ms / 1000)}s)` : "";
      const choice = startChoiceLabel(e.field);
      return {
        text: e.event === "start_tap" ? `First screen \u2014 tapped ${choice}${seconds}` : `First screen \u2014 left, ${e.field ? `last tapped ${choice}` : "nothing tapped"}${seconds}`,
        isError: false,
      };
    }
    const question = e.field ?? "a question";
    const took = e.ms !== null ? ` (${Math.round(e.ms / 1000)}s)` : "";
    if (e.event === "question_done") {
      return { text: `Guided \u2014 answered ${question}${took}${e.left !== null ? `, ${e.left} left` : ""}`, isError: false };
    }
    if (e.event === "question_skipped") return { text: `Guided \u2014 skipped ${question}`, isError: false };
    if (e.event === "question_back") return { text: `Guided \u2014 went back to ${question}`, isError: false };
    if (e.event === "switched_to_form") return { text: `Guided \u2014 switched to the full form at ${question}`, isError: false };
    const text =
      e.event === "first_touch"
        ? `Details \u2014 started filling in (${where}${e.ms !== null ? `, after ${Math.round(e.ms / 1000)}s` : ""})`
        : e.event === "preview_blocked"
          ? `Details \u2014 tapped Preview, blocked by ${where}${e.left !== null ? ` (${e.left} left)` : ""}`
          : e.event === "chip_tapped"
            ? `Details \u2014 tapped the "left" chip (${where})`
            : `Details \u2014 left without previewing, last touched ${where}${e.ms !== null ? ` after ${Math.round(e.ms / 1000)}s` : ""}${
                e.left !== null ? ` (${e.left} left)` : ""
              }`;
    return { text, isError: e.event === "preview_blocked" };
  }
  if (path.startsWith("/post/boost-recovery")) {
    try {
      const params = new URL(path, "https://x.invalid").searchParams;
      const event = params.get("event") ?? "unknown";
      const trigger = params.get("trigger");
      const label =
        event === "shown"
          ? `Boost recovery shown${trigger ? ` (${trigger === "idle" ? "60s idle" : trigger === "skip" ? "tapped Skip" : "tapped Post ad"})` : ""}`
          : event === "accepted"
            ? "Boost recovery — added Boost"
            : event === "dismissed"
              ? "Boost recovery — skipped"
              : `Boost recovery: ${event}`;
      return { text: label, isError: false };
    } catch {
      return { text: path, isError: false };
    }
  }
  if (path.startsWith("/post/fee-only-nudge")) {
    try {
      const params = new URL(path, "https://x.invalid").searchParams;
      const event = params.get("event") ?? "unknown";
      const trigger = params.get("trigger");
      const how =
        trigger === "back"
          ? "pressed Back"
          : trigger === "exit"
            ? "mouse left the window"
            : trigger === "return"
              ? "came back to the tab"
              : trigger;
      const text =
        event === "shown"
          ? `Fee-only offer shown, Featured taken off${how ? ` (${how})` : ""}`
          : event === "paid"
            ? "Fee-only offer \u2014 tapped Pay fee and publish"
            : event === "kept_featured"
              ? "Fee-only offer \u2014 put Featured back"
              : event === "closed"
                ? "Fee-only offer \u2014 closed, stayed on Preview"
                : event === "back"
                  ? "Fee-only offer \u2014 went back to edit"
                  : `Fee-only offer: ${event}`;
      return { text, isError: false };
    } catch {
      return { text: path, isError: false };
    }
  }
  if (path.startsWith("/post/exit-reason")) {
    try {
      const params = new URL(path, "https://x.invalid").searchParams;
      const event = params.get("event") ?? "unknown";
      const trigger = params.get("trigger");
      const reason = params.get("reason") ?? "";
      const text =
        event === "shown"
          ? `Exit question shown (${trigger === "idle" ? "a minute idle" : "heading to leave"})`
          : event === "answered"
            ? `Exit question \u2014 ${EXIT_REASON_LABELS[reason] ?? reason}`
            : event === "dismissed"
              ? "Exit question \u2014 closed without answering"
              : event === "post_for_me"
                ? "Exit question \u2014 tapped Let us post it for you"
                : `Exit question: ${event}`;
      return { text, isError: false };
    } catch {
      return { text: path, isError: false };
    }
  }
  if (path.startsWith("/post/finish-prompt")) {
    try {
      const event = new URL(path, "https://x.invalid").searchParams.get("event") ?? "unknown";
      const what = event === "shown" ? "shown" : event === "clicked" ? "tapped Finish it" : event === "dismissed" ? "hidden" : event;
      return { text: `"Finish your ad" prompt \u2014 ${what}`, isError: false };
    } catch {
      return { text: path, isError: false };
    }
  }
  if (!path.startsWith("/post/error")) return { text: path, isError: false };
  try {
    const params = new URL(path, "https://x.invalid").searchParams;
    const stage = params.get("stage") ?? "unknown";
    const reason = params.get("reason") ?? "";
    return { text: `Error on ${stage}${reason ? ` — ${reason}` : ""}`, isError: true };
  } catch {
    return { text: path, isError: true };
  }
}

const GET_APP_PLACEMENTS: Record<string, string> = {
  strip: "bottom bar",
  post_success: "ad-posted screen",
  my_listings: "My listings",
  footer: "footer",
  header: "header",
  header_mobile: "phone header icon",
  contact: "message thread",
  saved_search: "saved search",
};

function getAppLabel(path: string): string {
  try {
    const params = new URL(path, "https://x.invalid").searchParams;
    const placementKey = params.get("placement") ?? "";
    const placement = GET_APP_PLACEMENTS[placementKey] ?? (placementKey || "unknown");
    const to = params.get("to");
    if (params.get("event") === "dismiss") return `Get app — dismissed (${placement})`;
    // Only an Open-app tap carries an in-app destination; a plain Play Store link has none.
    if (!to) return `Get app — tapped Google Play (${placement})`;
    return `Get app — tapped Open app (${placement})${to ? ` → ${to}` : ""}`;
  } catch {
    return path;
  }
}

const INSTALL_MEDIUMS: Record<string, string> = {
  qr: "QR code",
  open_in_app_strip: "website bottom bar",
  get_app_card: "website app card",
  footer_link: "website footer link",
  play_badge: "website Google Play badge",
  play_icon: "website Google Play icon",
  header_link: "website header link",
};

function appInstallLabel(path: string): string {
  try {
    const params = new URL(path, "https://x.invalid").searchParams;
    const source = params.get("source");
    const medium = params.get("medium") ?? "";
    const campaign = params.get("campaign");
    if (source === "bhavano_web") {
      return `App installed — from ${INSTALL_MEDIUMS[medium] ?? medium}${campaign ? ` (${campaign})` : ""}`;
    }
    if (source === "google-play" && medium === "organic") return "App installed — Play Store search/browse";
    if (source) return `App installed — ${[source, medium, campaign].filter(Boolean).join(" / ")}`;
    return "App installed — source unknown";
  } catch {
    return path;
  }
}

const SITE_URL = "https://www.bhavano.com";

/** A stored path as the public site's address has it. Paths are recorded without the market's prefix ("/premium" on the
 * US site is www.bhavano.com/us/premium), so showing or linking one as stored points at India. */
export function publicPath(path: string, marketId: MarketId = "in"): string {
  return marketPath(marketId, path);
}

/** The public site's address on this machine: PUBLIC_SITE_URL (server-only; e.g.
 * http://localhost:3000 in development) or the live site. For links the admin must open on the
 * right environment, such as "View as user", where a dev admin would otherwise land on production. */
export function publicSiteUrl(path: string, marketId: MarketId = "in"): string {
  const base = (typeof process !== "undefined" && process.env.PUBLIC_SITE_URL) || SITE_URL;
  return `${base.replace(/\/$/, "")}${publicPath(path, marketId)}`;
}

/** The address of a stored path on this market's public site. */
export function publicUrl(path: string, marketId: MarketId = "in"): string {
  return `${SITE_URL}${publicPath(path, marketId)}`;
}


const EVENT_MARKER_PREFIXES = [
  "/callback-request?",
  "/login-nudge",
  "/post/exit-reason",
  "/post/finish-prompt",
  "/post/action",
  "/post/field",
  "/post/boost-recovery",
  "/post/fee-only-nudge",
  "/post/error",
  "/post/login-required",
  "/get-app",
  "/home-intent",
  "/app-install",
  AD_LIVE_PATH,
  REQUIREMENT_POSTED_PATH,
];

/** The real page to open for a trail entry, or null for an event marker (see trailEntry above) —
 * those aren't pages anyone can visit, just an event encoded as a path, so there's nothing to
 * link to. */
export function trailEntryHref(path: string, query?: string | null, marketId: MarketId = "in"): string | null {
  if (EVENT_MARKER_PREFIXES.some((prefix) => path.startsWith(prefix))) return null;
  return publicUrl(`${path}${query ? `?${query}` : ""}`, marketId);
}

/** Who caused a trail entry, so a tap reads differently from a prompt the site put up or a row our server wrote.
 * Paths are all the trail stores, so this is worked out from the path. */
export type TrailKind = "page" | "action" | "shown" | "problem" | "system" | "staff";

export const TRAIL_KINDS: Record<TrailKind, { label: string; hint: string }> = {
  page: { label: "Visitor opened", hint: "The visitor opened this page or reached this step of the post form." },
  action: { label: "Visitor action", hint: "The visitor tapped, filled in, paid, shared or closed something." },
  shown: { label: "Shown to visitor", hint: "The site put this in front of the visitor. They did not ask for it." },
  problem: { label: "Problem", hint: "Something failed or stopped the visitor." },
  system: { label: "Automatic", hint: "Recorded by our system, not by a tap: an ad going live, or the app's first launch." },
  staff: { label: "Staff", hint: "Someone on our team did this in admin." },
};

export function trailKind(pv: { path: string; query?: string | null }): TrailKind {
  const { pathname, params } = splitPath(pv.path);
  if (pathname === AD_LIVE_PATH) {
    const by = new URLSearchParams(pv.query ?? "").get("by");
    return by === "staff" ? "staff" : by === "seller" ? "action" : "system";
  }
  if (pathname === REQUIREMENT_POSTED_PATH || pathname === "/app-install") return "system";
  if (trailEntry(pv.path).isError) return "problem";
  if (trailEntryHref(pv.path, pv.query) !== null) return "page";
  if (pathname === "/post/login-required" || params.get("event") === "shown") return "shown";
  return "action";
}

const PAGE_NAMES: Record<string, string> = {
  "/": "Home",
  "/about": "About",
  "/account": "Account",
  "/blog": "Blog",
  "/checkout": "Checkout",
  "/cities": "All cities",
  "/contact": "Contact",
  "/favourites": "Favourites",
  "/help": "Help",
  "/messages": "Messages",
  "/my-listings": "My listings",
  "/my-requirements": "My requirements",
  "/plans": "Plans",
  "/post": "Post an ad",
  "/premium": "Plans",
  "/privacy": "Privacy policy",
  "/profile": "Profile",
  "/purchases": "Purchases",
  "/referrals": "Referrals",
  "/requirement/new": "Post a requirement",
  "/requirements": "Requirements",
  "/requirements/matching": "Matching requirements",
  "/saved": "Favourites",
  "/saved-searches": "Saved searches",
  "/terms": "Terms",
  "/tools": "Tools",
  "/trust": "Trust and safety",
};

const PAGE_NAME_PATTERNS: [RegExp, string][] = [
  [/^\/my-listings\/[^/]+\/edit$/, "Edit an ad"],
  [/^\/(my-requirements|requirement)\/[^/]+\/refine$/, "Edit a requirement"],
  [/^\/messages\/new\//, "New message"],
  [/^\/messages\//, "Message thread"],
  [/^\/listings?\/[^/]+$/, "Listing"],
  [/^\/agent\//, "Agent profile"],
  [/^\/claim\//, "Claim an ad"],
  [/^\/feedback\/post\//, "Feedback on posting"],
  [/^\/blog\//, "Blog article"],
  [/^\/tools\//, "Calculator"],
  [/^\/requirements\//, "Requirements"],
  // The canonical listing address ends in {slug}-{id}: a uuid or a cuid (LISTING_SLUG_ID in web's cityFromRoute.ts).
  [/([0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}|-[a-z0-9]{20,})$/i, "Listing"],
  [/\/(buy|rent-lease)(\/|$)/, "Search results"],
];

/** A page's plain name ("My listings", "Listing"), or null when the path says it better than we can (a city page, a page
 * added since). Event markers and post-form steps have their own words, so they get none. */
export function trailPageName(path: string): string | null {
  if (trailEntryHref(path) === null || trailEntry(path).text !== path) return null;
  return PAGE_NAMES[path] ?? PAGE_NAME_PATTERNS.find(([pattern]) => pattern.test(path))?.[1] ?? null;
}

/** What to show for a page view: the path with the filters that were on it, read as words
 * (/bengaluru/rent-lease?bedrooms=2&minPrice=15000). Event markers keep their own encoding in the
 * path, so they pass through unchanged. */
export function trailPath(pv: { path: string; query?: string | null }): string {
  return pv.query ? `${pv.path}?${readablePageViewQuery(pv.query)}` : pv.path;
}

/** What the trail writes for a page view: an event keeps its words, and a page's path reads as the public site's. */
export function trailText(pv: { path: string; query?: string | null }, marketId: MarketId = "in"): string {
  const text = trailEntry(trailPath(pv)).text;
  if (trailEntryHref(pv.path, pv.query) === null || !text.startsWith(pv.path)) return text;
  return `${publicPath(pv.path, marketId)}${text.slice(pv.path.length)}`;
}


/** A gap longer than this between two page views is treated as the visitor having left: the page before it is an exit,
 * the one after an entry, and no time-on-page is claimed across it. It also splits a grouped (several-session) trail,
 * whose page views don't say which session they came from. */
export const TRAIL_BREAK_MS = 30 * 60 * 1000;

type TrailView = { path: string; query?: string | null; createdAt: string };

export interface TrailRow<V extends TrailView = TrailView> {
  /** The view to show: for a folded run, the last one (the filters they ended on). */
  pv: V;
  /** 1-based position of the run's first view in the raw trail. */
  index: number;
  /** When the run started. */
  at: string;
  /** Time from this page's first view to the next page view, or null when there is none to measure to (an exit). Event
   * markers have none: they are not pages. */
  timeOnPageMs: number | null;
  isEvent: boolean;
  isEntry: boolean;
  isExit: boolean;
  /** Further views of the same page folded into this row (filter changes or reloads). */
  folded: number;
  /** True when a folded view's filters differed from the one before it. */
  foldedFilterChanges: boolean;
}

/**
 * The trail as rows (B6 in docs/plans/admin-page-visits-v2-and-dark-theme.md): consecutive views of the same page,
 * differing only in their filters, fold into one row ("+3 filter changes"); each page gets the time until the next
 * page; the first page and the last are marked entry and exit, as are pages either side of a 30-minute break.
 * `complete: false` (the trail was cut short) leaves the last page unmarked, since the visit went on past it.
 */
export function trailRows<V extends TrailView>(views: V[], opts: { complete?: boolean } = {}): TrailRow<V>[] {
  const complete = opts.complete ?? true;
  const rows: TrailRow<V>[] = [];
  views.forEach((pv, i) => {
    const isEvent = trailEntryHref(pv.path, pv.query) === null;
    const prev = rows[rows.length - 1];
    const sincePrev = i > 0 ? Date.parse(pv.createdAt) - Date.parse(views[i - 1].createdAt) : 0;
    if (prev && !isEvent && !prev.isEvent && prev.pv.path === pv.path && sincePrev <= TRAIL_BREAK_MS) {
      if ((prev.pv.query ?? "") !== (pv.query ?? "")) prev.foldedFilterChanges = true;
      prev.pv = pv;
      prev.folded += 1;
      return;
    }
    rows.push({ pv, index: i + 1, at: pv.createdAt, timeOnPageMs: null, isEvent, isEntry: false, isExit: false, folded: 0, foldedFilterChanges: false });
  });

  const pages = rows.filter((r) => !r.isEvent);
  pages.forEach((row, i) => {
    const next = pages[i + 1];
    const prev = pages[i - 1];
    const gapToNext = next ? Date.parse(next.at) - Date.parse(row.at) : null;
    // The run's own last view is still on this page, so measure from the run's start.
    if (gapToNext !== null && gapToNext <= TRAIL_BREAK_MS) row.timeOnPageMs = gapToNext;
    const brokeBefore = prev ? Date.parse(row.at) - Date.parse(prev.pv.createdAt) > TRAIL_BREAK_MS : true;
    const breaksAfter = next ? Date.parse(next.at) - Date.parse(row.pv.createdAt) > TRAIL_BREAK_MS : complete;
    row.isEntry = brokeBefore;
    row.isExit = breaksAfter;
  });
  return rows;
}

/** "45s" / "2m 10s" / "1h 5m": how long someone stayed on a page. */
export function formatTimeOnPage(ms: number): string {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return seconds % 60 ? `${minutes}m ${seconds % 60}s` : `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
