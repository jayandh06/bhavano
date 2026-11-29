import { FeaturedUpsellCard } from "./FeaturedUpsellCard";
import { fetchFeaturedUpsellSettings } from "@/lib/bff";
import { websiteUrl } from "@bhavano/types/websiteUrl";
import Link from "next/link";
import type { Area, City, ListingDetailDto } from "@bhavano/types";
import { postedByLabel } from "@bhavano/types/sellerType";
import { toGuestSave } from "@bhavano/types/guestSaves";
import {
  categoryFieldsFor,
  fieldIsVisible,
  formatFieldLabel,
  formatFieldValue,
  groupFieldsBySection,
  amenityBadgeLabel,
} from "@bhavano/types/categoryFields";
import { resolveDefaultCity } from "@/lib/defaultCity";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { buildListingPath } from "@/lib/listingPath";
import { ListingDetailActions } from "./ListingDetailActions";
import { ListingDescription } from "./ListingDescription";
import { ListingMediaGallery } from "./ListingMediaGallery";
import { ListingReportButton } from "./ListingReportButton";
import { ListingPrice } from "./PriceWithWords";
import { ViewTracker } from "./ViewTracker";
import { ListingLoginNudge } from "./ListingLoginNudge";
import { fetchLoginNudgeSettings } from "@/lib/bff";
import { Icon, isIconName } from "./Icon";
import { SERVER_MARKET } from "@/lib/serverMarket";
import { SCHOOL_VIEW_NOTE } from "@bhavano/types/assignedSchools";

/** Mirrors the map in my-listings/page.tsx — kept local rather than shared/exported since it's a
 * 4-value lookup, not worth coupling the two components over. */
const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  sold: "Sold",
  rented: "Rented",
  deactivated: "Deactivated",
};

/** A plain cached image, not the interactive Maps JavaScript API — this page is by far the
 * highest-traffic surface in the product, so cost here scales with page *views*, unlike the
 * posting flow's map which loads once per post. `listing.lat`/`lng` are already a jittered
 * approximation of the seller's real pin (computed server-side in ListingsService), never the
 * exact location — see docs/plans/google-maps-location-picker.md. Same NEXT_PUBLIC_ key as the
 * posting flow's map; enable "Maps Static API" alongside "Maps JavaScript API" for it in Google
 * Cloud Console. */
function staticMapUrl(lat: number, lng: number): string {
  const params = new URLSearchParams({
    center: `${lat},${lng}`,
    zoom: "15",
    size: "880x220",
    markers: `color:0x0b3d2e|${lat},${lng}`,
    key: process.env.NEXT_PUBLIC_GOOGLE_MAPS_JS_KEY ?? "",
  });
  return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
}

/** Plain Google Maps URL scheme (no API key involved) — omitting `origin` tells Google Maps to
 * route from the visitor's current location, prompting for geolocation permission itself. */
function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

/** The full listing-detail page body — shared by the SEO catch-all route so it renders
 * identically regardless of which URL depth resolved to this listing. */
export async function ListingDetailView({
  listing,
  popularCities,
  allCities,
  cityAreas,
  cityName,
  userName,
  accessToken,
}: {
  listing: ListingDetailDto;
  popularCities: City[];
  /** Needed to resolve the *viewer's* city — see the header below. */
  allCities: City[];
  /** For the footer's "Areas in {City}" block. Optional so a caller that doesn't have them can
   * still render the page — the block just doesn't appear. */
  cityAreas?: Area[];
  /** The *listing's* city, not the viewer's — the footer's location blocks are about the place
   * being looked at. `listing.cityName` is the same value; taken as a prop so the caller's
   * already-resolved City row stays the single source of that name. */
  cityName?: string;
  userName?: string | null;
  /** Session BFF token, forwarded to the header's Messages count badge. Resolved by the caller
   * (this component does no auth of its own). */
  accessToken?: string;
}) {
  const attributes = listing.attributes as Record<string, string | string[]>;
  const postedBy = postedByLabel(listing.postedBy, listing.postedByAgency, listing.postedByReraVerified);
  // A field's stored value only makes sense to show once its `dependsOn` condition (if any) is
  // currently met — e.g. a brokerage fee shouldn't display for a listing where "posted by
  // broker" has since been edited back to "no". Same visibility rule the posting/edit forms use
  // (see `fieldIsVisible` in @bhavano/types/categoryFields), so all three agree. Amenities are
  // additionally dropped when "no" — they read as a badge list of what the place *has*, so a
  // present-but-negative flag (e.g. "🏊 Swimming pool: No") would just be noise here, unlike on
  // the posting/edit forms where every amenity needs to stay editable either way.
  const visibleFields = categoryFieldsFor(listing.category, SERVER_MARKET.id).filter((field) => {
    if (!(field.key in attributes)) return false;
    if (!fieldIsVisible(field, listing.transactionType, attributes, SERVER_MARKET.id)) return false;
    if (field.section === "amenities" && attributes[field.key] !== "yes") return false;
    // The amount's own label ("Brokerage Fee (%)") already says which type was picked.
    if (field.key === "brokerageFeeType") return false;
    return true;
  });
  const displaySections = groupFieldsBySection(visibleFields, SERVER_MARKET.id);

  // The header describes where the *visitor* is browsing, not where this listing happens to be.
  // It used to take both from the listing, so opening an Ahmedabad flat while browsing all
  // cities left the chip reading "Showing ads near Ahmedabad" and the Rent & Lease tab active —
  // a browsing context the visitor never chose. It is also literally untrue: on a detail page
  // nobody is being shown ads near anywhere. The listing's own location is stated in the body,
  // under the title, where it belongs.
  const viewerCity = await resolveDefaultCity(allCities);
  // Best-effort: a failed settings read costs the login ask on this view, never the listing.
  const loginNudge = !accessToken && !listing.isOwner ? await fetchLoginNudgeSettings().catch(() => null) : null;

  // The owner's own page only, and only while the ad is not Featured; a failed read just means no card.
  const featuredUpsell = listing.isOwner && !listing.isBoosted ? await fetchFeaturedUpsellSettings() : null;

  return (
    <div className="min-h-screen bg-bg text-text">
      <Header
        cityName={viewerCity?.name}
        popularCities={popularCities}
        allCities={allCities}
        searchQuery=""
        activeCategory="all"
        userName={userName}
        accessToken={accessToken}
        areaName={listing.area}
      />
      <ViewTracker listingId={listing.id} recordInterest={!!accessToken && !listing.isOwner} />
      {featuredUpsell?.listingCardEnabled && (
        <FeaturedUpsellCard
          settings={featuredUpsell}
          listing={{
            id: listing.id,
            category: listing.category,
            title: listing.title,
            status: listing.status,
            isBoosted: listing.isBoosted,
            createdAt: listing.createdAt,
            viewCount: listing.viewCount,
            likeCount: listing.likeCount,
          }}
        />
      )}
      {loginNudge && (
        <ListingLoginNudge listingId={listing.id} settings={loginNudge} googleClientId={process.env.GOOGLE_CLIENT_ID} />
      )}
      {/* 1280px, the same container as the header above it and every browse page — this was the
        * one page at 880, which read as the content being indented relative to its own header.
        *
        * The extra width goes to a second column rather than to the prose. Widening a single
        * column to 1280 would give a 100+ character measure and a hero cropped to a letterbox;
        * the space was empty on the right, so that is where the respond panel now lives. The main
        * column ends up about the width it already was, which is the point — the layout stopped
        * wasting the right half, it did not stretch the text.
        *
        * minmax(0,1fr), not 1fr: a grid item defaults to min-width:auto and refuses to shrink
        * below its content, so a long unbroken title would otherwise push the sidebar off. */}
      <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-8 pt-6 pb-20">
        <Link href="/" className="text-[13px] text-muted mb-4 inline-block">
          ← Back to listings
        </Link>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
          <div className="min-w-0">
            <ListingMediaGallery
              photosFull={listing.photosFull}
              videos={listing.videos}
              title={listing.title}
              tag={listing.tag}
              closedLabel={listing.status !== "active" ? STATUS_LABELS[listing.status] : null}
              imgColors={listing.imgColors}
              imgLabel={listing.imgLabel}
            >
              {/* Passed as children so the thumbnail strip renders below this rather than pinned
                * under the hero — the strip and the hero share a selected index, so they have to stay
                * in one component even though the page wants something between them. */}
              <div className="flex justify-between items-start gap-4 mb-2">
                <div className="font-lora text-[28px] font-bold text-green">
                  <ListingPrice item={listing} />
                </div>
                {listing.priceQualifier && (
                  <div className="text-[13px] font-bold text-muted bg-surface-alt px-3 py-[5px] rounded-md whitespace-nowrap">
                    {listing.priceQualifier}
                  </div>
                )}
              </div>
              {listing.annualRate && <p className="text-[13px] font-semibold text-text-soft mb-2">{listing.annualRate}</p>}
              {listing.priceOnRequest && !listing.ownerUnverified && (
                <p className="text-[13px] text-muted mb-2">
                  Plans and pricing vary — reach out to the owner for a quote.
                </p>
              )}

              <h1 className="font-lora text-[22px] font-semibold m-0 mb-2">
                {listing.title}
              </h1>
              <div className="flex items-center justify-between gap-3 text-sm text-muted mb-3">
                <div>
                  <Icon name="pin" /> {listing.area}, {listing.cityName}
                  {postedBy && <span className="ml-2 font-semibold text-text-soft">· {postedBy}</span>}
                </div>
                {!listing.isOwner && (
                  <ListingReportButton
                    listingTitle={listing.title}
                    listingUrl={`${process.env.NEXT_PUBLIC_SITE_URL ?? "https://bhavano.com"}${buildListingPath(listing)}`}
                    defaultName={userName}
                  />
                )}
              </div>
            </ListingMediaGallery>
            {listing.lat !== undefined && listing.lng !== undefined && (
              <div className="mb-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={staticMapUrl(listing.lat, listing.lng)}
                  alt={`Approximate location of ${listing.title}`}
                  // Below the fold on a phone: do not let it compete with the hero photo for the first bytes.
                  loading="lazy"
                  decoding="async"
                  className="w-full h-[180px] object-cover rounded-xl"
                />
                <a
                  href={directionsUrl(listing.lat, listing.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 mt-2 w-full bg-green text-on-green border-0 rounded-lg p-[13px] text-[15px] font-extrabold tracking-[0.01em] cursor-pointer shadow-[0_1px_4px_rgba(0,0,0,0.18)] transition-[filter] hover:brightness-110 active:brightness-95"
                >
                  <Icon name="compass" /> Get directions
                </a>
              </div>
            )}
            <div className="text-xs text-muted mb-4 flex gap-3.5">
              <span className="flex items-center gap-1"><Icon name="eye" /> {listing.viewCount} views</span>
            </div>

          {listing.description && <ListingDescription text={listing.description} className="mb-6" />}

          {/* No chip row here. It repeated what the labelled sections below already say — a
            * "3bhk" chip a few hundred pixels above "Bedrooms: 3", in the seller's spelling
            * rather than the app's. The chips exist for the card, which renders none of this. */}

          {visibleFields.length > 0 && (
            <div className="flex flex-col gap-3 mb-6">
              {displaySections.map(({ section, label, fields }) => (
                <div
                  key={section}
                  className="border border-border rounded-xl p-5 bg-surface"
                >
                  <div className="font-bold text-sm mb-3">{label}</div>
                  {section === "amenities" ? (
                    // Amenities read as a badge list of what's present, not a label/value pair —
                    // every entry here already passed the "yes" filter above, so the icon + name
                    // alone says everything the value would have.
                    <div className="flex flex-wrap gap-2">
                      {fields.map((field) => (
                        <span
                          key={field.key}
                          className="text-[13px] font-semibold text-text-soft bg-surface-alt px-3 py-1.5 rounded-md"
                        >
                          {isIconName(field.iconName) && <Icon name={field.iconName} className="mr-1.5 text-muted" />}
                          {amenityBadgeLabel(field, attributes)}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="grid [grid-template-columns:repeat(auto-fill,minmax(180px,1fr))] gap-2.5">
                      {fields.map((field) => (
                        <div key={field.key} className="text-[13px] text-text-soft">
                          <span className="font-semibold">
                            {isIconName(field.iconName) && <Icon name={field.iconName} className="mr-1.5 text-muted" />}
                            {formatFieldLabel(field)}
                          </span>
                          :{" "}
                          {field.key === "website" && websiteUrl(attributes[field.key]) ? (
                            <a
                              href={websiteUrl(attributes[field.key]) ?? undefined}
                              target="_blank"
                              rel="noopener noreferrer nofollow"
                              className="text-green font-semibold break-all"
                            >
                              {String(attributes[field.key])}
                            </a>
                          ) : (
                            formatFieldValue(field, attributes[field.key], SERVER_MARKET.id)
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {section === "schools" && <p className="mt-3 mb-0 text-[12px] text-muted">{SCHOOL_VIEW_NOTE}</p>}
                </div>
              ))}
            </div>
          )}
          </div>

          {/* Card styling only from lg: below that this is still the plain run of content at the
            * bottom of the page it has always been, in the same order. A phone was never the
            * problem here — 880px does not constrain a 390px screen — so nothing changes. */}
          <aside className="lg:border lg:border-border lg:rounded-2xl lg:p-5 lg:bg-surface">
            {listing.status !== "active" ? (
              <p className="text-[13px] text-muted">
                This ad has been marked {STATUS_LABELS[listing.status]} and is no longer accepting responses.
              </p>
            ) : (
              <ListingDetailActions
                listingId={listing.id}
                listingTitle={listing.title}
                guestSave={toGuestSave(listing)}
                initialIsFavourited={listing.isFavourited}
                initialLikeCount={listing.likeCount}
                isOwner={listing.isOwner}
                ownerUnverified={listing.ownerUnverified}
                contactUnavailable={listing.contactUnavailable}
                isLoggedIn={!!accessToken}
                initialContactRevealed={listing.contactRevealed}
                initialOwnerPhone={listing.ownerPhone}
                initialOwnerEmail={listing.ownerEmail}
                revealMethod={listing.revealMethod}
                creditPackSize={listing.creditPackSize}
                creditPackPriceRupees={listing.creditPackPriceRupees}
              />
            )}
          </aside>
        </div>
      </div>
      {/* Was missing entirely on this route, which is the one search traffic actually lands on —
        * so the deepest, most content-rich pages on the site passed no link equity to the city
        * and area pages at all, and a visitor who finished reading a listing had nowhere to go.
        * Same props the browse pages pass (see BrowseListingsView). */}
      <Footer currentCityName={cityName ?? listing.cityName} cityAreas={cityAreas} allCities={allCities} />
    </div>
  );
}


