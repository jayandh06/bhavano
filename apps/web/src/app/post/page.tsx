import Link from "next/link";
import { auth } from "@/auth";
import { fetchAreas, fetchPlanPricing, fetchPostFormSettings, fetchProfile, fetchSeekerContactSettings } from "@/lib/bff";
import { listingSlotCapBody } from "@bhavano/types/listingSlots";
import { isListingCategory, isTransactionType } from "@/lib/browseRoute";
import { resolvePostEntry } from "@bhavano/types/postEntry";
import { parseLocationMapVariant } from "@/lib/locationMapVariant";
import { normalizeRolloutPercent, parsePostFormVariant } from "@/lib/postFormVariant";
import { resolveDefaultCity } from "@/lib/defaultCity";
import { resolvePageCityContext } from "@/lib/pageCityContext";
import { isAccessTokenValid, isAdminAccessToken } from "@/lib/session";
import { resolveVideoEntitlement } from "@bhavano/types/videoLimits";
import { Footer } from "@/components/home/Footer";
import { PageHeader } from "@/components/home/PageHeader";
import { PostAdWizard } from "@/components/home/PostAdWizard";
import { PostPageTracker } from "@/components/home/PostPageTracker";
import { entitlementFor } from "@bhavano/types/market";
import { SERVER_MARKET } from "@/lib/serverMarket";

export default async function PostAdPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const citySlug = typeof sp.city === "string" ? sp.city : undefined;
  // Set by AdLandingCard ("Post my villa" → villa, sell). Anything unrecognised is ignored and the
  // wizard opens at the category step as usual.
  const presetCategory = typeof sp.category === "string" && isListingCategory(sp.category) ? sp.category : undefined;
  const presetTransactionType =
    typeof sp.transactionType === "string" && isTransactionType(sp.transactionType) ? sp.transactionType : undefined;
  // Which on-site link sent this visitor here — see
  // docs/plans/post-ad-funnel-step-tracking-and-entry-attribution.md. Falls back to "direct" for
  // a typed URL, bookmark, back/forward, or an unrecognised value.
  const entry = resolvePostEntry(sp.from);
  // The redesigned Details form (docs/plans/post-ad-simpler-form.md) is rolled out by percentage, set in admin under Settings > Post ad
  // form and read here per request (cached about 30 seconds). `?form=v1|v2|guided` forces a version for testing; admins always get v2.
  const formOverride = parsePostFormVariant(sp.form);
  const formSettings = await fetchPostFormSettings();
  const formV2Percent = normalizeRolloutPercent(formSettings.v2Percent);
  const formGuidedPercent = normalizeRolloutPercent(formSettings.guidedPercent);
  // `resolvePageCityContext`'s `allCities` is fetched with `all=true` — not just the popular
  // subset — so a previously-selected tier-2 city is still a real option in the wizard's
  // dropdown, not just a dangling id with no matching entry.
  const [session, { city: slugCity, cityAreas: slugCityAreas, allCities }] = await Promise.all([
    auth(),
    resolvePageCityContext(citySlug),
  ]);
  const accessToken = session?.accessToken;
  const loggedIn = isAccessTokenValid(accessToken);

  // No `?city=` in the URL (or it named one that no longer resolves) — every other page is fine
  // falling back to "all cities" here, but the wizard's own city dropdown needs *some* concrete
  // default to preselect, and with nothing supplied it fell back to whichever city sorts first
  // alphabetically ("Ahmedabad"), which has nothing to do with where the seller actually is.
  // `resolveDefaultCity` reuses the same `bhavano_city` cookie every other page already reads —
  // set by browsing a specific city, or by "Auto-detect my current location" (an explicit click,
  // reverse-geocoded GPS) — never a silent guess. See docs/plans/remove-automatic-ip-city-
  // detection.md for why this app deliberately doesn't auto-guess location on page load.
  const city = slugCity ?? (await resolveDefaultCity(allCities));
  const cityAreas = slugCity ? slugCityAreas : city ? await fetchAreas(city.id, undefined, true) : [];

  // Resolved server-side and passed down as a plain value — the wizard must never recompute tier
  // itself from a possibly-stale agentProUntil (see resolveVideoEntitlement's doc comment). No
  // listing exists yet at posting time, so only Agent Pro (not a boost) can elevate this.
  // Defaults to the base tier if the profile fetch fails — a video-limit hiccup should never
  // block posting a listing entirely.
  // The wizard's city list is only the fallback for a pin outside every city we list, so it needs the markets we serve
  // (37 of the 758 cities in the table), plus the city already chosen. Sending all of them put about 200 KB of city data
  // into the page's HTML. A draft or a pin that resolves to another city adds it on arrival (see applyDraft/onPinChange).
  const wizardCities = allCities.filter((c) => c.isServed || c.id === city?.id);

  const profile = loggedIn ? await fetchProfile(accessToken).catch(() => null) : null;
  const videoEntitlement = entitlementFor(SERVER_MARKET.paymentsEnabled, resolveVideoEntitlement(profile ?? { agentProUntil: null }));
  // Every slot already in use: say so on the first step instead of after the whole form is filled in. Plan prices are read
  // only in that case, and a failed read just leaves the notice out (publish still refuses with the same details).
  const slotNotice =
    profile && profile.activeListingCount >= profile.listingSlotAllowance
      ? await fetchPlanPricing().then(
          ({ subscription }) => listingSlotCapBody(profile.activeListingCount, profile.listingSlotAllowance, subscription),
          () => undefined,
        )
      : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <PageHeader cityName={city?.name} />
      <PostPageTracker loggedIn={loggedIn} entry={entry} />
      {/* 1280px to match every other page, so the back link and heading start at the same left
        * edge as the logo above them instead of floating in a narrower centred column. The form
        * keeps its 780px measure for readability, left-aligned rather than centred under a
        * left-aligned heading. */}
      <div className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 pt-6 pb-20">
        <Link href="/" className="text-[13px] text-muted mb-4 inline-block">
          ← Back to listings
        </Link>
        <h1 className="font-lora text-2xl font-semibold m-0 mb-5">Post an ad</h1>
        {/* The wizard fills the container; only the login prompt is left out of it, since a
          * one-line prompt and its button want the middle of the page rather than a left edge.
          * The wizard was capped at 780px when it was centred, which left a third of a desktop
          * screen empty once the column moved to the left. Its own grids widen with the space
          * instead — more columns, not wider fields. */}
        {/* The form, logged in or not.
          *
          * This used to be a login wall: a modal opened over an empty page on arrival, so a
          * visitor from an ad that promised a free listing met a sign-up box before seeing that
          * the form is short and free. Nothing in the wizard touches the server until Publish —
          * photos are File objects held in memory — so the account was never needed to fill it
          * in, only to submit it. The ask moved there.
          *
          * Keyed on the resolved default city: a client-side nav to /post with a different
          * ?city= is a search-param-only change on the same route, so React would otherwise
          * reuse the already-mounted wizard instance and its stale `useState(defaultCityId)`
          * init instead of picking up the new default. The category preset is in the key for
          * the same reason. */}
        <div>
          <PostAdWizard
            key={`${city?.id ?? "none"}:${presetCategory ?? ""}:${presetTransactionType ?? ""}`}
            cities={wizardCities}
            defaultCityId={city?.id}
            accessToken={accessToken}
            loggedIn={loggedIn}
            videoEntitlement={videoEntitlement}
            presetCategory={presetCategory}
            presetTransactionType={presetTransactionType}
            sellerType={profile?.sellerType ?? null}
            isAdmin={isAdminAccessToken(accessToken)}
            entry={entry}
            formOverride={formOverride}
            formV2Percent={formV2Percent}
            formGuidedPercent={formGuidedPercent}
            mapOverride={parseLocationMapVariant(sp.map)}
            mapMovePercent={normalizeRolloutPercent(formSettings.mapMovePercent)}
            slotNotice={slotNotice}
            leadContactOn={(await fetchSeekerContactSettings()).enabled}
          />
        </div>
      </div>
      <Footer currentCityName={city?.name} cityAreas={cityAreas} allCities={allCities} />
    </div>
  );
}
