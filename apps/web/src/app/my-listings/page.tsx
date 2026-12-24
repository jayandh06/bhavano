import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ListingDetailDto, ListingStatus, MyReferralsDto } from "@bhavano/types";
import { ownerStatusLabel } from "@bhavano/types/listingStatusInfo";
import { requirementMatchHref, requirementMatchText } from "@/lib/requirementMatchLink";
import { featuredEndsSoon } from "@bhavano/types/featuredRenewal";
import { listingPriceText } from "@bhavano/types/priceWords";
import { goLiveTimeText } from "@bhavano/types/goLive";
import { postHref } from "@/lib/postHref";
import { auth } from "@/auth";
import { BffAuthError, fetchFeaturedUpsellSettings, fetchSeekerContactSettings, fetchMyListings, fetchMyReferrals, fetchProfile, previewBoostPricing } from "@/lib/bff";
import { ACTIVE_PROMO_CODE } from "@bhavano/types/promoCode";
import { ListingSlotMeter } from "@/components/home/ListingSlotMeter";
import { buildListingPath } from "@/lib/listingPath";
import { resolvePageCityContext } from "@/lib/pageCityContext";
import { Footer } from "@/components/home/Footer";
import { PageHeader } from "@/components/home/PageHeader";
import { RequireLoginPrompt } from "@/components/home/RequireLoginPrompt";
import { BoostButton } from "@/components/home/BoostButton";
import { ListingInterestsPanel } from "@/components/home/ListingInterestsPanel";
import { CallbackRequestsPanel } from "@/components/home/CallbackRequestsPanel";
import { AutoOpenPurchaseModal } from "@/components/home/AutoOpenPurchaseModal";
import { FeaturedUpsellDialog } from "@/components/home/FeaturedUpsellDialog";
import {
  AutoOpenPublishCheckout,
  CompletePublishPaymentButton,
  PublishCheckoutRecoveryProvider,
} from "@/components/home/PublishCheckoutRecovery";
import { RenewButton } from "@/components/home/RenewButton";
import { OwnerWhatsAppShare } from "@/components/home/OwnerWhatsAppShare";
import { OwnerFacebookShare } from "@/components/home/OwnerFacebookShare";
import { GetAppCard } from "@/components/home/GetAppCard";
import { VideoManager } from "@/components/home/VideoManager";
import { Icon } from "@/components/home/Icon";
import { marketDateFormatter, type MarketId } from "@bhavano/types/market";
import { SERVER_MARKET } from "@/lib/serverMarket";

const renewedAtFormatter = (id: MarketId) => marketDateFormatter(id, { day: "numeric", month: "short", year: "numeric" });

const STATUS_COLORS: Record<ListingStatus, string> = {
  active: "var(--green)",
  sold: "var(--muted)",
  rented: "var(--muted)",
  deactivated: "var(--danger)",
};

export default async function MyListingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const citySlug = typeof sp.city === "string" ? sp.city : undefined;
  const [session, { city, cityAreas, allCities }] = await Promise.all([auth(), resolvePageCityContext(citySlug)]);

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <PageHeader cityName={city?.name} />
      <div className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 pt-6 pb-20">
        <Link href="/" className="text-[13px] text-muted mb-4 inline-block">
          ← Back to listings
        </Link>
        <h1 className="font-lora text-2xl font-semibold m-0 mb-5">Your listings</h1>

        {!session?.accessToken ? (
          <RequireLoginPrompt message="Log in to view and edit the ads you've posted." />
        ) : (
          <MyListingsGrid
            accessToken={session.accessToken}
            cityName={city?.name}
            openBoostId={typeof sp.openBoost === "string" ? sp.openBoost : undefined}
            openPublishCheckoutId={
              typeof sp.openPublishCheckout === "string" ? sp.openPublishCheckout : undefined
            }
          />
        )}
      </div>
      <Footer currentCityName={city?.name} cityAreas={cityAreas} allCities={allCities} />
    </div>
  );
}

async function MyListingsGrid({
  accessToken,
  cityName,
  openBoostId,
  openPublishCheckoutId,
}: {
  accessToken: string;
  cityName?: string;
  /** `?openBoost=<id>` — set when the visitor arrived from a Boost link in an email or WhatsApp
   * message, which is the case that needs its price resolved here rather than in the browser. */
  openBoostId?: string;
  openPublishCheckoutId?: string;
}) {
  let listings;
  let profile;
  let referrals: MyReferralsDto | null;
  try {
    [listings, profile, referrals] = await Promise.all([
      fetchMyListings(accessToken),
      fetchProfile(accessToken),
      // Only feeds the banner — never worth failing the page over.
      fetchMyReferrals(accessToken).catch(() => null),
    ]);
  } catch (error) {
    if (error instanceof BffAuthError) {
      return <RequireLoginPrompt message="Log in to view and edit the ads you've posted." />;
    }
    throw error;
  }

  // The WhatsApp reminder's button always comes here; an ad waiting for photos has nothing to pay for yet.
  if (openPublishCheckoutId && listings.some((item) => item.id === openPublishCheckoutId && item.photosPending)) {
    redirect(`/my-listings/${openPublishCheckoutId}/photos`);
  }

  if (listings.length === 0) {
    return (
      <>
        <ListingSlotMeter profile={profile} />
        <p className="text-muted text-sm">
        You haven&apos;t posted anything yet —{" "}
        <Link href={postHref(cityName, "my_listings_empty")} className="text-green font-bold">
          post your first ad
        </Link>
        .
      </p>
      </>
    );
  }

  const activeListings = listings.filter((item) => item.status === "active");
  const pastListings = listings.filter((item) => item.status !== "active");

  // The deep-linked dialog's price, resolved server-side.
  //
  // It used to be fetched by the dialog itself on mount, which is fine for an in-app click but not
  // for arriving from a message: the visitor logs in first, and the price then depended on a
  // client round trip racing a just-established session and a `router.refresh()` still in flight.
  // The symptom was a dialog that showed no price until it was touched. Resolving it here means
  // the price is part of the page the browser is handed — there is no timing left to get wrong.
  //
  // Best-effort: a failure leaves the dialog to its own fetch (with its retries), which is exactly
  // the behaviour this replaces rather than a new failure mode.
  const upsellSettings = await fetchFeaturedUpsellSettings();
  const openBoostListing = openBoostId ? listings.find((item) => item.id === openBoostId) : undefined;
  const openBoostPricing = openBoostListing
    ? await previewBoostPricing(accessToken, openBoostListing.category, ACTIVE_PROMO_CODE).catch(
        (error: unknown) => {
          // Logged, not swallowed. If this ever fails, the dialog falls back to fetching for
          // itself and the visitor may see no price — and a silent catch is why the last round of
          // this bug had to be diagnosed from a screenshot instead of a log line.
          console.error(
            `[my-listings] boost price preview failed for ${openBoostListing.id} (${openBoostListing.category}):`,
            error instanceof Error ? error.message : error,
          );
          return undefined;
        },
      )
    : undefined;

  return (
    <PublishCheckoutRecoveryProvider>
      <Suspense fallback={null}>
        <AutoOpenPublishCheckout listings={listings} />
      </Suspense>
      {SERVER_MARKET.paymentsEnabled && (
        <AutoOpenPurchaseModal
          listings={listings.map((l) => ({ id: l.id, category: l.category }))}
          initialPricing={openBoostPricing}
        />
      )}
      {upsellSettings.enabled && (
        <FeaturedUpsellDialog
          settings={upsellSettings}
          leadContactOn={(await fetchSeekerContactSettings()).enabled}
          listings={listings.map((l) => ({
            id: l.id,
            category: l.category,
            title: l.title,
            status: l.status,
            publishState: l.publishState,
            isBoosted: l.isBoosted,
            createdAt: l.createdAt,
            viewCount: l.viewCount,
            likeCount: l.likeCount,
            interestCount: l.interestCount,
          }))}
        />
      )}
      <ListingSlotMeter profile={profile} />
      {SERVER_MARKET.paymentsEnabled && referrals && activeListings.some((item) => item.status === "active") && (
        <ReferralBanner referrals={referrals} />
      )}
      {activeListings.map((item) => (
        <MyListingRow key={item.id} item={item} accessToken={accessToken} referralCode={profile.id} />
      ))}
      {activeListings.some((item) => item.status === "active") && (
        <GetAppCard
          placement="my_listings"
          appPath="my-listings"
          heading="Never miss an enquiry"
          body="The Bhavano app notifies you the moment someone messages about your ad, so you can reply first."
        />
      )}
      {pastListings.length > 0 && (
        <>
          <h2 className="font-lora text-[19px] font-semibold m-0 mt-5">Past listings</h2>
          <p className="text-[13px] text-muted m-0 -mt-1">
            These have been marked sold, rented, or deactivated and are no longer visible to buyers.
          </p>
          {pastListings.map((item) => (
            <MyListingRow key={item.id} item={item} accessToken={accessToken} referralCode={profile.id} />
          ))}
        </>
      )}
    </PublishCheckoutRecoveryProvider>
  );
}

/** The requirements doc's "My Ads banner": the balance when there is one, the pitch otherwise. */
function ReferralBanner({ referrals }: { referrals: MyReferralsDto }) {
  const credits = referrals.availableCredits;
  const soonest = credits[0];
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[color:var(--gold)]/40 bg-surface-alt/60 px-4 py-3">
      <div className="flex items-start gap-2 text-[13px] text-text-soft min-w-0">
        <Icon name="boost" className="text-[color:var(--gold)] mt-[2px] shrink-0" />
        {soonest ? (
          <span>
            <span className="font-bold text-text">
              {credits.length === 1 ? "You have a free Feature" : `You have ${credits.length} free Features`}
            </span>{" "}
            — tap Feature on any ad to use it. Expires {renewedAtFormatter(SERVER_MARKET.id).format(new Date(soonest.expiresAt))}.
          </span>
        ) : (
          <span>
            <span className="font-bold text-text">Share your ad and earn free Features.</span> When a friend joins from
            your link and posts their own ad, you get a free {referrals.boostDays}-day Feature.
          </span>
        )}
      </div>
      <Link href="/referrals" className="text-[13px] font-bold text-green whitespace-nowrap">
        Your referrals →
      </Link>
    </div>
  );
}

function MyListingRow({
  item,
  accessToken,
  referralCode,
}: {
  item: ListingDetailDto;
  accessToken: string;
  referralCode: string;
}) {
  const isPendingPublish = item.publishState === "pending_checkout";
  // Always available while active — see docs/plans/explicit-close-not-auto-expire.md. Nothing is
  // actually counting down anymore, so Renew is a purely optional refresh, not gated by a window.
  const canRenew = item.status === "active";
  const lastRenewedAt = item.renewalHistory?.[0]?.renewedAt;

  return (
    <div className="flex flex-wrap justify-between items-center gap-4 border border-border rounded-[10px] p-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="font-bold text-[15px]">{item.title}</span>
          <span
            className="text-[11px] font-bold rounded-md px-2 py-0.5 border"
            style={{ color: STATUS_COLORS[item.status], borderColor: STATUS_COLORS[item.status] }}
          >
            {ownerStatusLabel(item.status)}
          </span>
          {isPendingPublish && (
            <span className="text-[11px] font-bold rounded-md px-2 py-0.5 border border-danger text-danger">
              {item.photosPending ? "Waiting for photos" : item.previewOnly ? "Not posted yet" : "Not live — payment pending"}
            </span>
          )}
          {item.publishState === "scheduled" && item.publishAt && (
            <span className="text-[11px] font-bold rounded-md px-2 py-0.5 border border-gold text-gold-ink">
              Going live at {goLiveTimeText(item.publishAt)}
            </span>
          )}
          {item.isBoosted && (
            <span className="text-[11px] font-bold rounded-md px-2 py-0.5 border border-gold text-gold-ink inline-flex items-center gap-1"><Icon name="featured" filled /> Featured</span>
          )}
        </div>
        <div className="text-[13px] text-muted mt-1">
          {listingPriceText(item, "full")} {item.priceQualifier} · {item.area}, {item.cityName}
        </div>
        {isPendingPublish && (
          <p className="text-[12.5px] text-danger m-0 mt-1.5">
            Not visible to buyers until you {item.photosPending ? "add photos" : item.previewOnly ? "post it" : "complete payment"}.
          </p>
        )}
        <div className="flex gap-3 text-[11.5px] text-muted mt-1.5">
          <span className="flex items-center gap-1"><Icon name="eye" /> {item.viewCount}</span>
          <span className="flex items-center gap-1"><Icon name="heart" /> {item.likeCount}</span>
          {(item.interestCount ?? 0) > 0 && (
            <span className="flex items-center gap-1 text-green font-bold">
              {item.interestCount} interested
            </span>
          )}
        </div>
        {(item.matchingRequirementCount ?? 0) > 0 && (
          <Link href={requirementMatchHref(item)} prefetch={false} className="inline-block text-[12px] font-bold text-green mt-1.5">
            {requirementMatchText(item.matchingRequirementCount ?? 0)} →
          </Link>
        )}
        {item.renewCount > 0 && (
          <div className="text-[11.5px] text-muted mt-1">
            Renewed {item.renewCount} time{item.renewCount === 1 ? "" : "s"}
            {lastRenewedAt && ` · last on ${renewedAtFormatter(SERVER_MARKET.id).format(new Date(lastRenewedAt))}`}
          </div>
        )}
        <CallbackRequestsPanel listingId={item.id} listingTitle={item.title} count={item.callbackRequestCount ?? 0} newCount={item.newCallbackRequestCount ?? 0} />
        <ListingInterestsPanel listingId={item.id} interestCount={item.interestCount ?? 0} />
      </div>
      {/* No `shrink-0` here on purpose — it disabled this group's own `flex-wrap`. Once the
        * outer row (above) wraps this group onto its own line at a narrow width, `shrink-0` kept
        * it sized to the sum of every button present (Renew + Boost + Instant Alerts + View +
        * Edit, whichever combination applies) rather than the card's actual available width, so
        * the rightmost button — Edit, last in this list — rendered past the card/viewport edge
        * with nothing to catch the overflow. Removing it lets the group shrink to fit, so its own
        * `flex-wrap` actually gets to do its job: buttons wrap onto a second line inside the
        * card instead of running off it. */}
      <div className="flex flex-wrap items-center gap-2.5">
        {isPendingPublish ? (
          item.photosPending ? (
            <Link href={`/my-listings/${item.id}/photos`} className="text-[12.5px] font-bold text-on-green bg-green rounded-lg px-3 py-2">
              Add photos
            </Link>
          ) : (
            <CompletePublishPaymentButton listing={item} />
          )
        ) : (
          <>
            {canRenew && <RenewButton listingId={item.id} />}
            {item.status === "active" && !item.isBoosted && (
              <BoostButton listingId={item.id} category={item.category} />
            )}
            {/* A Featured ad shows no button until its last 3 days, when it offers a renewal that adds to the days left. */}
            {item.status === "active" && item.isBoosted && featuredEndsSoon(item.boostedUntil) && (
              <BoostButton listingId={item.id} category={item.category} label="Renew Feature" />
            )}
            {item.status === "active" && (
              <>
                <OwnerWhatsAppShare
                  listing={item}
                  placement="my_listings"
                  variant="compact"
                  referralCode={referralCode}
                />
                <OwnerFacebookShare listing={item} placement="my_listings" referralCode={referralCode} />
              </>
            )}
            <Link
              href={buildListingPath(item)}
              aria-label="View listing"
              title="View listing"
              className="text-[15px] font-bold text-green border-[1.5px] border-green rounded-lg px-2.5 py-2 inline-flex items-center cursor-pointer bg-transparent"
            >
              <Icon name="eye" />
            </Link>
          </>
        )}
        <Link
          href={`/my-listings/${item.id}/edit`}
          aria-label="Edit listing"
          title="Edit listing"
          className="text-[15px] font-bold text-on-green bg-green rounded-lg px-2.5 py-2 inline-flex items-center"
        >
          <Icon name="edit" />
        </Link>
      </div>
      {item.status === "active" && !isPendingPublish && (
        <div className="basis-full border-t border-border pt-3 mt-1">
          <VideoManager listing={item} accessToken={accessToken} />
        </div>
      )}
    </div>
  );
}
