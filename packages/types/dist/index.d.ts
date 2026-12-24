import type { OwnerAlertChannel } from "./ownerAlerts";
import type { VideoEntitlement } from "./videoLimits";
import type { PhotoEntitlement } from "./photoLimits";
import type { FeaturedPerformanceDto } from "./featuredPerformance";
import type { BoostDurationDays } from "./boostPricing";
import type { AreaUnit } from "./areaUnit";
import type { RequirementAttributes } from "./requirementQuestions";
export type ListingCategory = "house" | "apartment" | "villa" | "pg" | "storage" | "coworking" | "furniture" | "interiors" | "plot" | "commercial" | "condo" | "townhouse" | "multifamily" | "manufactured" | "room";
export type TransactionType = "buy" | "sell" | "rent" | "lease";
export type ListingStatus = "active" | "sold" | "rented" | "deactivated";
/** Whether a newly created listing is visible in browse and has fired post-live side effects.
 * `awaiting_claim`: an admin prepared it for a seller, hidden until that seller claims it — see
 * docs/plans/admin-assisted-posting.md. */
export type ListingPublishState = "live" | "pending_checkout" | "awaiting_claim" | "scheduled";
export type ListingCondition = "new" | "used";
/** How the ad itself was created. "direct" (the owner posted it through the wizard) is the
 * only path that exists today and the default for every row; "manual"/"google_api" are for
 * future admin tooling. Admin-visible only — see ListingDetailDto.source. */
export type ListingSource = "direct" | "manual" | "google_api";
/** Which outreach channel's claim link was actually clicked to complete a listing claim — see
 * Listing.claimSource and ListingsService.claimListing. `assisted` is the link an admin shares
 * after posting on a seller's behalf. */
export type ClaimSource = "email" | "whatsapp" | "assisted";
export type UserRole = "user" | "admin";
/** approved = normal/visible; flagged = an admin took it offline pending a fix from the
 * owner — this IS the soft-delete, there's no separate "deleted" state. */
export type ModerationState = "approved" | "flagged";
/** inquiry = buyer/seller chat about a listing; moderation = admin↔owner thread about a
 * flagged listing; announcement = staff-to-owner tip/offer about a listing (the Boost message).
 * Kept distinct so an admin's thread can't collide with a real buyer's, and so a sales message
 * can't be mistaken for a moderation warning. */
export type ConversationType = "inquiry" | "moderation" | "announcement";
export type LoginMethod = "otp" | "google" | "apple";
export type RateLimitKind = "publish" | "view" | "ai_generate";
/** Internal workflow state for a captured requirement — not a moderation state, since a
 * Requirement is not public content yet. */
export type RequirementStatus = "open" | "working" | "closed";
/** Why a requirement stopped being live. `fulfilled` vs `withdrawn` is the only measure of
 * whether the feature actually works, so they are never collapsed into one "closed". */
export type RequirementClosedReason = "fulfilled" | "withdrawn" | "expired" | "dismissed";
export type ListingSlotUpsell = import("./listingSlots").ListingSlotUpsell;
export type { ListingSlotCapErrorBody } from "./listingSlots";
export type PaymentPurpose = "listing_boost" | "listing_publish" | "buyer_premium" | "agent_pro" | "seller_slot_pack" | "contact_reveal_credits" | "instant_alerts";
export type PaymentStatus = "created" | "paid" | "failed" | "refunded";
/** buyerPremium = Bhavano Plus; agentPro = broker slots + storefront; sellerSlotPack = +5 slots (10 total). */
export type SubscriptionTier = "buyerPremium" | "agentPro" | "sellerSlotPack";
/** How a poster describes themselves — asked once when posting, editable in the profile. See
 * docs/plans/broker-paid-bundles.md, Phase 0. */
export type SellerType = "owner" | "agent";
/** Homepage top-level browsing tab — organized around seeker intent, not a flat
 * (category x transactionType) grid. "buy"/"rentLease" filter by transactionType
 * (+ an optional propertyType sub-filter); "pg"/"furniture" filter by category alone. */
export type HomeCategoryFilter = "buy" | "rentLease" | "pg" | "coworking" | "furniture" | "interiors";
/** Sub-filter shown under the Buy / Rent & Lease tabs only. */
export type PropertyTypeFilter = "house" | "apartment" | "villa" | "condo" | "townhouse" | "multifamily" | "manufactured" | "room" | "storage" | "coworking" | "plot" | "commercial";
export interface City {
    id: string;
    name: string;
    state: string;
    lat: number;
    lng: number;
    isPopular: boolean;
    /** One of the 37 markets Bhavano serves; only these are listed in the city pickers. Other
     * cities exist only for listings already filed under them. */
    isServed?: boolean;
}
export interface Area {
    id: string;
    name: string;
    cityId: string;
    lat: number | null;
    lng: number | null;
}
/** Shape the BFF returns for homepage listing cards — already formatted for direct rendering. */
export interface ListingCardDto {
    id: string;
    category: ListingCategory;
    transactionType: TransactionType;
    /** URL slug generated from the title at creation — combine with `id` to build the
     * canonical SEO path (see apps/web/src/lib/listingPath.ts). */
    slug: string;
    tag: string;
    /** Exact figure — "₹35,00,000" / "₹5,000/cent" / "Contact for price". Edit forms and JSON-LD
     * strip this back to digits, so it must stay a plain grouped number, never words. */
    price: string;
    /** Word form — "₹35 Lakh" / "₹5 Thousand/cent" / "Contact for price". Every surface shows it
     * alongside the exact `price`, "₹35,00,000 (35 Lakh)" (`priceWithWords` in
     * @bhavano/types/priceWords). See docs/plans/listing-price-in-words.md. */
    priceInWords: string;
    /** Only when `price` is a rate per unit of area ("₹5,000/sq ft"): what the whole listing costs.
     * Clients lead with this and show the rate as a second line — `listingHeadlinePrice` in
     * @bhavano/types/priceWords. Missing from an older BFF, which leaves just the rate. */
    totalPrice?: ListingTotalPriceDto | null;
    priceQualifier: string;
    /** True when `price` reads "Contact for price" rather than a real ₹ amount — pg/coworking
     * only (see ListingsService.assertValidPrice), for a poster whose plans vary by option and
     * hasn't set one yet. Buyer-facing pages use this instead of string-matching `price` to decide
     * whether to render the "reach out for a quote" note or include a price in JSON-LD. */
    priceOnRequest: boolean;
    title: string;
    area: string;
    cityName: string;
    specs: string[];
    imgLabel: string;
    imgColors: [string, string];
    photos: string[];
    viewCount: number;
    likeCount: number;
    /** Whether the requesting (logged-in) viewer has favourited this listing — always
     * false for anonymous requests, since favouriting requires login. */
    isFavourited: boolean;
    /** True while `Listing.boostedUntil` is in the future — drives the "⭐ Featured" badge and
     * the boosted-first sort. See docs/plans/monetization-boosted-listings-premium-tiers.md. */
    isBoosted: boolean;
    /** When the Feature period ends. Sent only to the listing's owner (so My listings can offer a renewal in the last 3 days); absent for everyone else. */
    boostedUntil?: string | null;
    /** True when the owner has a fast-reply track record (see quickResponder.ts). Absent otherwise.
     * The cards show it on Featured ads. */
    quickResponder?: boolean;
    /** True while `Listing.instantAlertsUntil` is in the future — drives the owner-only "Instant
     * Alerts active" state on my-listings/the post-ad success screen (never shown to a non-owner).
     * See docs/plans/instant-alerts-paid-message-notifications.md. */
    hasInstantAlerts: boolean;
    /** Whether at least one processed (status "done") video exists — drives a "▶ Video" browse-card
     * badge. Deliberately not the full `videos[]` array here (see ListingDetailDto.videos) since
     * browse pages render 20+ cards and none of them play video. See docs/plans/listing-video-uploads.md. */
    hasVideo: boolean;
    /** Where the browse map (docs/plans/desktop-split-map-view.md) puts this listing. Never the
     * seller's exact pin: their own pin offset by a fixed amount (up to ~150m, the same for every
     * request, so it cannot be averaged back), or the area's centroid with `approximate: true` when no
     * pin was dropped. Absent when neither exists. */
    mapPoint?: {
        lat: number;
        lng: number;
        approximate: boolean;
    };
    /** The poster's declared `User.sellerType` — drives the "Owner" / "Agent" label. Null when they
     * never answered (older accounts, bulk imports), which shows no label rather than a guess. */
    postedBy: SellerType | null;
    /** The poster's agency name, when they're an agent and gave one. */
    postedByAgency: string | null;
    /** Agent listing whose poster's RERA number an admin has verified. */
    postedByReraVerified: boolean;
    /** The viewer posted this listing. Hides the contact actions on the card, for the same reason
     * as on the detail page — always false for an anonymous viewer, who owns nothing. */
    isOwner: boolean;
    /** The viewer's referral code (their user id), only on their own listings, so the card's share
     * link credits them. Never set for anyone else's listing — it would expose the owner's id. */
    viewerReferralCode?: string;
    /** Still owned by the Bulk Import account (a scraped business that hasn't claimed it) — there's
     * no real owner on Bhavano to message, so clients hide Message and show a "not verified yet"
     * note instead. Doesn't by itself mean contact is unreachable — see `contactUnavailable`. */
    ownerUnverified: boolean;
    /** US only: we added this listing from an agent's public ad; nobody posted it here. Clients label it. */
    fromPublicAd?: boolean;
    /** True only when there is truly nothing to reveal: `ownerUnverified` and the linked scraped
     * contact (if any) has neither phone nor email on file. Independent of the viewer's login
     * state (unlike `revealMethod`, which is only ever computed for a logged-in viewer) — gates
     * whether clients show "View Contact" at all, separately from `ownerUnverified` gating
     * Message. Always false for a normal (non-bulk-import-owned) listing. */
    contactUnavailable: boolean;
    /** Whether the requesting viewer has already unlocked this listing's owner contact — always
     * derived server-side from a real ContactReveal row (see docs/plans/contact-reveal-credits.md),
     * never a cached flag. `ownerPhone`/`ownerEmail` are only ever populated when this is true; the
     * raw JSON response never carries them otherwise, so there's nothing to hide client-side.
     * Present on both the browse-card and detail responses so "View Contact" works from either. */
    contactRevealed: boolean;
    ownerPhone: string | null;
    ownerEmail: string | null;
    /** Only meaningful when `contactRevealed` is false — what unlocking would cost this viewer,
     * so the "View Contact" button can show the right label without a second round trip.
     * Undefined for an anonymous viewer (not logged in yet). */
    revealMethod?: "free" | "credit" | "insufficient";
    /** The current admin-configured credit pack, inlined here (rather than a separate settings
     * fetch) so the purchase sheet can render off this same response — present whenever
     * `revealMethod` is `"credit"` or `"insufficient"`. */
    creditPackSize?: number;
    creditPackPriceRupees?: number;
}
/** A per-unit-priced listing's total — `Listing.price` itself, which is always stored as the total. */
export interface ListingTotalPriceDto {
    /** "₹60,00,000" */
    price: string;
    /** "₹60 Lakh" */
    priceInWords: string;
    /** The area the rate is multiplied by — "1,200 sq ft". */
    area: string;
}
export interface ListingsPage {
    items: ListingCardDto[];
    nextCursor: string | null;
    total: number;
    /** The homepage's Featured rail, computed in the same request as `items` rather than a separate
     * round-trip — present only when the request set `featuredRailSize` (see
     * ListListingsDto.featuredRailSize), undefined for every other caller (e.g. BrowseListingsView,
     * mobile). An empty array is a real "no boosted matches," distinct from undefined ("no rail
     * requested at all"). */
    featuredRail?: ListingCardDto[];
}
/** Listings around an area, for an area page with too few of its own. Distances are from the middle of the area, to the nearest half
 * kilometre. See docs/plans/area-nearby-listings.md. */
export interface NearbyListingsDto {
    radiusKm: number;
    /** Listings in other areas within `radiusKm`; the counts below are of these. */
    total: number;
    forSale: number;
    forRent: number;
    categories: {
        category: ListingCategory;
        count: number;
    }[];
    bedrooms: {
        bedrooms: number;
        count: number;
    }[];
    /** The closest few, nearest first. */
    items: {
        listing: ListingCardDto;
        distanceKm: number;
    }[];
    /** Other areas with listings, nearest first. `listings` is everything live in that area. */
    areas: {
        areaId: string;
        name: string;
        distanceKm: number;
        listings: number;
    }[];
}
/** Minimal shape for sitemap.xml generation — every active, non-expired listing. */
export interface ListingSitemapEntry {
    id: string;
    slug: string;
    category: ListingCategory;
    transactionType: TransactionType;
    cityName: string;
    area: string;
    /** When the ad's content last changed (posted, or edited by its owner or an admin), not when a view or like was counted. */
    updatedAt: string;
    /** Bedrooms, for the bedroom pages (/city/rent-lease/apartment/2bhk); null for categories without bedrooms. */
    bedrooms?: number | null;
    /** US only: nobody can be contacted about it, so browse pages leave it out (its own page still works). */
    hiddenFromBrowse?: boolean;
}
/** A real (category, transactionType, city) combination with active inventory — feeds the
 * footer's "Popular searches" so it reflects actual listings instead of hardcoded examples. */
export interface PopularSearchDto {
    cityName: string;
    category: ListingCategory;
    transactionType: TransactionType;
    count: number;
}
export interface ListingDetailDto extends ListingCardDto {
    /** US commercial rent as a yearly rate per square foot ("$24.50/sq ft/yr"); absent for everything else. */
    annualRate?: string;
    /** The seller's own prose. Null for anything posted before the field existed — most listings.
     * Distinct from `specs`, which are the short chips the card renders in one row. */
    description: string | null;
    /** Raw unit code when `price` (inherited from `ListingCardDto`) is a per-unit figure rather
     * than the whole-rupee total — null for a plain whole-price listing, which is every listing
     * before this field existed. `ListingCardDto.price` itself already has the "/unit" suffix baked
     * into its formatted string for plain display (see `ListingsService`'s price formatting) — this
     * field exists only so an edit form can reconstruct its own "total vs per-unit" toggle state
     * and re-derive the raw per-unit number, the same way it already reverse-parses the formatted
     * `price` string back into a number for editing. */
    priceUnit: AreaUnit | null;
    status: ListingStatus;
    /** `pending_checkout` and `scheduled` listings are owner-visible only until they go live. */
    publishState: ListingPublishState;
    /** Saved from the Preview step and not posted by the seller yet (`publishState` is `pending_checkout`). */
    previewOnly?: boolean;
    /** Saved to add photos later: hidden, and not payable, until it has MIN_PHOTOS. */
    photosPending?: boolean;
    /** When the ad actually went live — null while `publishState` is `pending_checkout` or `scheduled`. */
    publishedAt: string | null;
    /** When a `scheduled` ad is due to go live (Posted confirmation time); null otherwise. */
    publishAt: string | null;
    moderationState: ModerationState;
    adminReviewed: boolean;
    moderatedAt: string | null;
    attributes: Record<string, unknown>;
    createdAt: string;
    updatedAt: string;
    expiresAt: string;
    /** Full-size (1600px-wide) variant URLs, same order as `photos` (the preview variants) —
     * used for the detail page gallery instead of the card-sized preview images. */
    photosFull: string[];
    /** listingPhotos.photoNo for each entry, same order as `photosFull` — lets the admin rotate
     * control identify a photo by its real number rather than assuming array index === photoNo,
     * which would silently break if a photo were ever deleted out of the middle of the sequence. */
    photoNos: number[];
    /** listingPhotos.rotation for each entry, same order as `photosFull` — the current manual
     * correction in degrees. NOT used for cache-busting (see photoUpdatedAts) — it cycles
     * (0/90/180/270/0/…), so reusing it as a query param would collide with an already-cached
     * request from before the photo was ever rotated once the cycle wraps back to 0. */
    photoRotations: number[];
    /** listingPhotos.updatedAt (as epoch ms) for each entry, same order as `photosFull` — the admin
     * UI appends this to the image URL as a cache-busting query param. Variant keys never change
     * (see apps/bff/src/uploads/photo-keys.ts) even after a rotate, only their bytes do, and unlike
     * `rotation` this value is never reused, so a browser or CDN that already cached the old bytes
     * at that URL can never mistake a fresh rotation for one it's already seen. */
    photoUpdatedAts: number[];
    /** Only ever `status: "done"` entries for a non-owner/non-admin viewer — filtered server-side
     * in ListingsService.toDetailDto so a <video> tag never points at an object that doesn't exist
     * yet. Owners/admins see every status so the UI can show a "Processing…" state. */
    videos: ListingVideoDto[];
    /** Only populated when the requester owns the listing (or is an admin) — resolved server-side
     * by resolveVideoEntitlement() so the client never re-derives tier from agentProUntil/
     * boostedUntil itself and can never disagree with what the write path will accept. */
    videoEntitlement?: VideoEntitlement;
    /** Owner/admin only, like `videoEntitlement`: how many photos this listing may hold (6, or 12 when
     * Featured / Agent Pro) — resolved server-side so clients never derive the tier themselves. */
    photoEntitlement?: PhotoEntitlement;
    /** Owner's own listing only (`getMine`), and only if it has ever been Featured — what the boost has
     * done so far. Never on the public detail response. */
    featuredPerformance?: FeaturedPerformanceDto;
    /** Owner's own list (`listMine`) only, active live ads only, and only when above zero: how many open, lead-ready
     * requirements this ad fits, by the Requirements tab's own rule. Never on a public response; carries no seeker
     * identity. See docs/plans/requirement-matches-for-owners.md. */
    matchingRequirementCount?: number;
    /** How many times the owner has renewed this listing (pushed `expiresAt` forward). */
    renewCount: number;
    /** Newest-first renewal audit trail — each entry's `from`/`to` are the expiry dates either
     * side of that renewal. Only populated for the owner (or an admin), like `videoEntitlement`. */
    renewalHistory?: ListingRenewalDto[];
    /** Always a jittered/snapped approximation of the real pin (computed server-side in
     * ListingsService.toDetailDto — see docs/plans/google-maps-location-picker.md), never the
     * seller's exact dropped location, regardless of who's asking. Undefined if no pin was set
     * at posting time. */
    lat?: number;
    lng?: number;
    /** The listing's real city/area ids (not just the display `cityName`/`area` name strings from
     * `ListingCardDto`) — not sensitive, just never previously needed outside the admin edit form
     * that lets an admin re-pick them. See docs/plans/admin-edit-location-and-category.md. */
    cityId: string;
    areaId: string;
    /** Unjittered — only present for the owner or an admin, same gating as `videoEntitlement`/
     * `renewalHistory`. The seller's exact dropped pin, for the admin edit form to pre-fill; the
     * public `lat`/`lng` above stay jittered for everyone including the owner/admin. Undefined if
     * no pin was ever dropped at posting time. */
    exactLat?: number;
    exactLng?: number;
    /** Whether the "your ad is live" acknowledgement (email or WhatsApp) was confirmed sent —
     * derived from a real ListingNotificationLog row, never a dispatch-attempted flag (same
     * precedent as User.welcomed). Only populated in the admin moderation queue
     * (ListingsService.listForAdmin); every other listing response leaves these undefined rather
     * than paying for the extra query. */
    postedNotificationSent?: boolean;
    postedNotificationChannel?: string | null;
    postedNotificationSentAt?: string | null;
    /** WhatsApp-only — "delivered"/"read"/"failed" from MSG91's status webhook (see
     * WhatsappWebhookController), advanced asynchronously after the send itself. Null until the
     * first status event arrives, and stays null forever for an email send (no such signal exists
     * there) or a WhatsApp send from before this tracking existed. */
    postedNotificationDeliveryStatus?: string | null;
    /** The Boost / Instant Alerts promotion's send history for this listing — how many went out on
     * each channel and when the last one did, derived from ListingNotificationLog rows
     * (`kind: "boost_promo"`), one per channel per send. Admin queue only, same precedent as
     * postedNotificationSent above.
     *
     * Counts rather than a boolean because this one repeats: a promotion can go out again after its
     * cooldown, and "three times, last one in July" is a different situation from "once, yesterday"
     * when deciding whether to send another. */
    boostPromo?: {
        emailCount: number;
        whatsappCount: number;
        /** In-app "Bhavano" announcement messages (ConversationType `announcement`). */
        inAppCount: number;
        /** Newest send on any channel, ISO. Null only when nothing was ever sent. */
        lastSentAt: string | null;
    };
    /** Buyer-inquiry (`type: "inquiry"`) conversation count — never counts the admin↔owner
     * moderation thread. Only populated in the admin moderation queue (ListingsService.listForAdmin),
     * same precedent as postedNotificationSent above. */
    messageCount?: number;
    /** direct / manual / google_api — never populated outside the admin moderation queue
     * (ListingsService.listForAdmin), same precedent as messageCount above. */
    source?: ListingSource;
    /** email / whatsapp — which outreach channel's claim link the owner actually clicked, for the
     * admin claim-rate-by-channel breakdown. Undefined for a never-claimed listing; same
     * admin-moderation-queue-only precedent as source above. */
    claimSource?: ClaimSource | null;
    /** Count of identified interested buyers — only populated for the owner on `listMine`. */
    interestCount?: number;
    /** Confirmed callback requests on this ad (`getMine` only). See callbackRequest.ts. */
    callbackRequestCount?: number;
    /** Of those, how many the owner has not opened yet. */
    newCallbackRequestCount?: number;
    /** Admin-assisted listings only, and only for an admin viewer. */
    assisted?: AssistedListingInfoDto;
}
/** Who an admin-assisted listing is waiting on, and the link to send them. */
export interface AssistedListingInfoDto {
    claimPhone: string;
    claimName: string | null;
    claimSellerType: SellerType | null;
    preparedByName: string | null;
    claimUrl: string;
    /** Null until the seller claims it. */
    claimedAt: string | null;
}
/** POST /admin/listings/assisted — the wizard's normal create input plus who it's for. */
export interface CreateAssistedListingInput extends CreateListingInput {
    /** 10-digit Indian mobile, with or without +91. */
    claimPhone: string;
    claimName: string;
    postedAs: SellerType;
}
/** GET /listings/:id/claim-preview — public, so the claim page can show what the seller is about
 * to take over before they sign in. Only what a card shows, plus a masked phone. */
export interface ListingClaimPreviewDto {
    id: string;
    /** assisted: an admin prepared it on request. outreach: imported from a business listing. */
    kind: "assisted" | "outreach";
    claimed: boolean;
    title: string;
    category: ListingCategory;
    transactionType: TransactionType;
    price: string;
    priceQualifier: string;
    cityName: string;
    area: string;
    specs: string[];
    description: string | null;
    photoUrl: string | null;
    photoCount: number;
    /** "+91 98xxx xx210". */
    maskedPhone: string | null;
    claimName: string | null;
}
/** One row in the owner's "who's interested" list — Level 1 (Message only), no seeker phone/email.
 * See docs/plans/login-gated-listing-interest-owner-notify.md. */
export interface ListingInterestDto {
    id: string;
    userId: string;
    /** Display name, or null when the seeker never set one — UI falls back to "Interested buyer". */
    userName: string | null;
    createdAt: string;
    lastSeenAt: string;
    /** Existing inquiry conversation with this user, if any — owner Message deep-links here. */
    conversationId: string | null;
    /** The person's number, only when the server may show it: the owner's ad is Featured, or they unlocked this lead. Never set otherwise. */
    phone?: string | null;
    /** A masked number when it is shareable but still locked ("Unlock contact"). */
    phoneMasked?: string | null;
    /** What the owner can do about this lead's contact: see seekerContact.ts. Absent on older servers (treat as none). */
    contact?: "available" | "unlockable" | "none";
    /** This person unlocked the owner's phone number on this ad: the strongest sign of intent. */
    revealedYourContact?: boolean;
}
export interface ListingInterestPage {
    items: ListingInterestDto[];
    total: number;
    /** Pricing and balance for unlocking contacts; absent on older servers. */
    leadContact?: import("./seekerContact").LeadContactSummaryDto;
}
export interface RecordListingInterestResponseDto {
    interested: true;
    /** True when we fired a push / Instant Alerts notify on this call (first interest or past 24h). */
    notified: boolean;
}
export interface ListingRenewalDto {
    from: string;
    to: string;
    renewedAt: string;
}
/** Just what a listing page's `generateMetadata` needs (title/description/canonical-path/OG
 * image) — deliberately not the full ListingDetailDto. That fetch runs a second time
 * independent of the page component's own full fetch (React's `cache()` does not dedupe across
 * generateMetadata and the page component in Next's App Router — confirmed empirically, see
 * apps/web/src/lib/bff.ts's fetchListingById), so this exists to make the unavoidable second
 * call cheap (no attributes/videos/reveal-state joins) rather than free. Public/anonymous only —
 * nothing here is viewer-dependent, unlike ListingDetailDto's contactRevealed/isOwner/etc. */
export interface ListingMetaDto {
    id: string;
    slug: string;
    category: ListingCategory;
    transactionType: TransactionType;
    cityName: string;
    area: string;
    title: string;
    price: string;
    priceQualifier: string;
    priceOnRequest: boolean;
    description: string | null;
    specs: string[];
    /** Full-size CDN URL of the first photo, or null if the listing has none yet. */
    ogImage: string | null;
}
/** Fields an owner can change after posting — from the my-listings edit form. */
export interface UpdateListingInput {
    price?: number;
    priceQualifier?: string;
    /** Present only when `price` above is a per-unit figure (e.g. 5000 meaning "₹5,000 per cent"),
     * not the whole-rupee total — the server multiplies it out by the submitted area attribute and
     * stores the computed total, same as `CreateListingInput.priceUnit`. Three states, since this is
     * a partial update: omitted entirely = don't touch the listing's current per-unit/whole-price
     * state; `null` = explicitly switch back to a whole-price listing; an `AreaUnit` = set/change it.
     * Only takes effect together with `price` in the *same* request — the server never re-derives a
     * new total from a stale stored one, which would double the multiplication. */
    priceUnit?: AreaUnit | null;
    title?: string;
    specs?: string[];
    description?: string;
    attributes?: Record<string, unknown>;
    status?: ListingStatus;
    /** Moving the listing: the map pin plus the city and area it resolves to. From 2026-10-21 an owner
     * may send these too, but only all together: a new pin (`lat` and `lng`), the `cityId` it falls in
     * and the area as `areaId` or `areaName`. The listing URL follows (the old one 301s). See
     * docs/plans/mandatory-pin-and-owner-location-edit.md. */
    cityId?: string;
    areaId?: string;
    areaName?: string;
    lat?: number;
    lng?: number;
}
/** Admin-only superset of `UpdateListingInput`: category and transaction type, which an owner cannot
 * change. `areaId`/`areaName` are mutually exclusive, same as `CreateListingInput`: `areaName` goes
 * through the same find-or-create `ensureArea` resolution creation does. See
 * docs/plans/admin-edit-location-and-category.md. */
export interface AdminUpdateListingInput extends UpdateListingInput {
    category?: ListingCategory;
    transactionType?: TransactionType;
}
/** One uploaded photo's metadata as returned by `POST /uploads` — `photoNo` matches the key
 * that upload was stored under (see apps/bff/src/uploads/photo-keys.ts). */
export interface CreatedPhotoInput {
    photoNo: number;
    hash: string;
    ext: string;
}
/** One uploaded video's metadata as returned by `POST /uploads/video` — no `videoNo` here (unlike
 * `CreatedPhotoInput`): the wizard's array order becomes `videoNo` server-side in
 * ListingsService.create(). `storageId` is the opaque, server-minted identifier used in the R2
 * key — see apps/bff/src/uploads/video-keys.ts for why it's not `videoNo`. */
export interface CreatedVideoInput {
    storageId: string;
    ext: string;
    /** ffprobe-verified server-side at upload time, never client-reported. */
    durationSec: number;
    sizeBytes: number;
}
/** One video attached to a listing — see docs/plans/listing-video-uploads.md. */
export interface ListingVideoDto {
    id: string;
    videoNo: number;
    url: string;
    posterUrl: string;
    durationSec: number;
    status: "pending" | "processing" | "done" | "failed";
}
export interface CreateListingInput {
    /** Client-generated (UUID) before any photo is uploaded, so upload keys and the listing's
     * real id agree from the very first upload — no post-creation rename step needed. */
    id: string;
    /** The visitor's analytics session (web bhavano_sid / mobile's own uuid) — lets the server
     * record the /post/success page-view trail entry itself once this listing actually goes live.
     * Absent for outreach/admin-created listings, which have no browser/app session at all. */
    sessionId?: string;
    /** Hold the "your ad is posted" email/WhatsApp until the live screen releases it (see
     * POST /listings/:id/posted-confirmation) or the delay set in Admin → Settings → Posted confirmation passes. */
    deferPostedConfirmation?: boolean;
    category: ListingCategory;
    transactionType: TransactionType;
    price: number;
    priceQualifier?: string;
    /** Same contract as `UpdateListingInput.priceUnit` — see its own doc comment. */
    priceUnit?: AreaUnit;
    title: string;
    /** Exactly one of areaId/areaName should be set — areaId picks an existing Area,
     * areaName creates one (case-insensitively matched first) if it doesn't already exist. */
    areaId?: string;
    areaName?: string;
    cityId: string;
    specs?: string[];
    description: string;
    photos: CreatedPhotoInput[];
    /** Optional — video is additive, never required. Entitlement (Agent Pro only, since the
     * listing doesn't exist yet to be boosted) is re-checked and silently trimmed in
     * ListingsService.create(), which never rejects a listing over video. */
    videos?: CreatedVideoInput[];
    /** Category-specific field values from the posting wizard's schema-driven step —
     * maps directly onto the `attributes` JSONB column. */
    attributes?: Record<string, unknown>;
    /** The exact pin dropped on the map at posting time — optional (a "skip the map" path stays
     * possible). Never returned as-is; see ListingDetailDto.lat/lng for why. */
    lat?: number;
    lng?: number;
    /** Links this listing to the OutreachContact it was bulk-imported from — bulk_upload_listings.py
     * only, never set by the normal posting wizard. See ListingsService.claimListing. */
    claimContactId?: string;
    /** When set, the BFF may hold the listing in `pending_checkout` until publish payment succeeds. */
    checkoutIntent?: {
        boostDays?: BoostDurationDays;
        includeInstantAlerts?: boolean;
    };
    /** The poster's answer to "Owner or agent?", saved onto `User.sellerType` — the wizard asks
     * only while the profile has none, so an answer here never silently overwrites a profile edit. */
    postedAs?: SellerType;
}
/** Response from reverse-geocoding a dropped map pin — a suggestion the poster can accept or
 * override, never an auto-locked value (Google's locality boundaries won't line up perfectly
 * with Bhavano's own City/Area curation). `cityId`/`areaId` are null when Google's resolved
 * locality doesn't match any city Bhavano currently supports. */
export interface ReverseGeocodeResultDto {
    cityId?: string;
    areaId?: string;
    formattedAddress: string;
    resolvedLocality: string;
    /** Other place names Google gave for the pin (a society, a neighbouring locality), so the
     * seller can swap a wrong guess with one tap. Empty when there is nothing else. */
    areaAlternatives?: string[];
    /** Display name for `cityId` — the poster's initially-fetched city list won't contain a
     * just-created city, so the client needs this to render/select it without a second round trip. */
    cityName?: string;
    /** True when this call just created `cityId` (never existed before) — drives the "we've added
     * this city" note in the posting wizard, instead of silently leaving the seller unsure. */
    isNewCity?: boolean;
}
/** One Google Places Autocomplete suggestion — `GET /locations/place-autocomplete`. `placeId`
 * is opaque to the caller; it only ever gets passed back to `POST /locations/place-details` to
 * resolve into coordinates. */
export interface PlaceAutocompletePrediction {
    placeId: string;
    description: string;
}
/** `POST /locations/place-details`'s response — a `ReverseGeocodeResultDto` (same City/Area
 * resolution `reverseGeocodeGoogle` already does for a dropped pin) plus the coordinates Place
 * Details resolved, since the caller doesn't have those yet the way a pin-drop caller already
 * does. */
export interface PlaceGeocodeResultDto extends ReverseGeocodeResultDto {
    lat: number;
    lng: number;
}
export interface MessageDto {
    id: string;
    conversationId: string;
    senderId: string;
    /** Null once `deletedAt` is set — the original text never ships to clients past that point. */
    body: string | null;
    createdAt: string;
    readAt: string | null;
    deletedAt: string | null;
    /** Structured rendering for staff messages (the Boost offer). Clients that know the `kind` draw
     * the card and ignore `body`; older clients keep showing `body`, which always carries the same
     * content as plain text. Null for ordinary chat messages and once the message is deleted. */
    card?: MessageCardDto | null;
}
/** A Boost offer about one of the recipient's own listings — see
 * docs/plans/admin-in-app-boost-message.md. */
export interface BoostOfferMessageCardDto {
    kind: "boost_offer";
    listingId: string;
    category: ListingCategory;
    title: string;
    /** "Area, City". */
    location: string;
    /** The cover photo's small variant; null when the ad has no photo. */
    imageUrl: string | null;
    /** The pitch in one line, e.g. "Boost it for 7 days for ₹99". */
    headline: string;
    /** Present only while a promo is live, e.g. "50% off until 30 September · was ₹99". */
    offerNote: string | null;
    paragraphs: string[];
    ctaLabel: string;
    /** Site-relative, e.g. "/my-listings?openBoost=<id>". */
    ctaPath: string;
}
/** "How was posting this ad?" — the feedback request sent about one of the recipient's own listings, see
 * docs/plans/post-ad-experience-feedback.md. Older app builds do not know this kind and show the plain-text body, which carries the link. */
export interface FeedbackRequestMessageCardDto {
    kind: "feedback_request";
    listingId: string;
    title: string;
    /** "Area, City". */
    location: string;
    imageUrl: string | null;
    headline: string;
    paragraphs: string[];
    ctaLabel: string;
    /** Site-relative, e.g. "/feedback/post/<id>?src=in_app_message". */
    ctaPath: string;
}
export type MessageCardDto = BoostOfferMessageCardDto | FeedbackRequestMessageCardDto;
export interface MessageDeletedEvent {
    messageId: string;
    conversationId: string;
    deletedAt: string;
}
export interface SendFirstMessageResponseDto {
    conversationId: string;
    message: MessageDto;
}
export interface ConversationSummaryDto {
    id: string;
    listingId: string;
    listingTitle: string;
    listingArea: string;
    listingCityName: string;
    type: ConversationType;
    otherPartyId: string;
    otherPartyName: string;
    /** True when the other party is the inquirer (not this listing's owner) and holds an active
     * buyerPremium subscription — shown as a "✓ Verified Buyer" badge so sellers notice it. */
    otherPartyIsVerifiedBuyer: boolean;
    lastMessage: MessageDto | null;
    unreadCount: number;
}
/** Just enough of a listing to link to it — the same fields `buildListingPath` takes, so a
 * caller can build the URL without refetching the listing itself. Field names match
 * `ListingCardDto` deliberately: the two are interchangeable at that call site. */
export interface ConversationListingRefDto {
    id: string;
    title: string;
    slug: string;
    category: ListingCategory;
    transactionType: TransactionType;
    cityName: string;
    area: string;
}
/** One conversation's own context, for the thread view. The messages come from
 * `/conversations/:id/messages` separately; this is what the page frames them with — chiefly a
 * way back to the listing the thread is about, which is otherwise a dead end for anyone who
 * arrived from "Contact owner" rather than from the messages list. */
export interface ConversationDetailDto {
    id: string;
    type: ConversationType;
    otherPartyName: string;
    listing: ConversationListingRefDto;
    /** True if either party has blocked the other — never which direction, so a blocked sender
     * can't tell "they blocked me" apart from "I blocked them" from this alone. Drives the
     * thread's own "can't message" state; the composer is disabled whenever this is true. */
    blocked: boolean;
}
/** Total unread messages across every conversation the caller is a participant in (either role),
 * for the count badge on the Messages entry point. Returned by `GET /conversations/unread-count`. */
export interface UnreadCountDto {
    count: number;
}
/** Lightweight seller signals for post-login routing and future home banners — `GET /users/me/seller-attention`. */
export interface SellerAttentionDto {
    pendingCheckoutCount: number;
    /** Most recent pending listing when `pendingCheckoutCount === 1` — for `?openPublishCheckout=` deep links. */
    pendingCheckoutListingId: string | null;
    activeListingCount: number;
    expiringWithinDaysCount: number;
}
/** Pushed to the per-user socket room (`user:<id>`) whenever the caller's unread total changes —
 * a new message arrived, or they read one (possibly on another device). `unreadCount` is the
 * fresh total, so a client sets the badge to it directly rather than re-fetching. */
export interface UnreadUpdateEvent {
    conversationId: string;
    unreadCount: number;
}
/** Registers/removes an Expo push token for the current device. Sent by the mobile app on login
 * and cleared on logout — see `POST`/`DELETE /me/push-tokens`. */
export interface PushTokenInput {
    token: string;
    platform: "ios" | "android";
}
export interface AuthUser {
    id: string;
    phone?: string;
    email?: string;
    name?: string;
    role: UserRole;
}
export interface AuthSession {
    user: AuthUser;
    accessToken?: string;
    /** True only on the login that first creates/welcomes this user — for signup-conversion
     * tracking, not meant as a general-purpose "new account" flag past that one login. */
    isNewUser?: boolean;
}
export interface UserProfileDto {
    id: string;
    name: string | null;
    email: string | null;
    /** Whether the address was actually proven — set by Google sign-in or the emailed-code flow.
     * An email typed into the profile form is stored but stays unverified, and account adoption
     * on Google sign-in keys on this rather than on `email`. See
     * docs/plans/account-linking-phone-and-email.md. */
    emailVerified: boolean;
    phone: string | null;
    cityId: string | null;
    cityName: string | null;
    state: string | null;
    /** ISO timestamp, null if never subscribed or lapsed — see User.premiumUntil/agentProUntil. */
    premiumUntil: string | null;
    agentProUntil: string | null;
    sellerSlotPackUntil: string | null;
    agentProUnits: number;
    activeListingCount: number;
    listingSlotAllowance: number;
    sellerType: SellerType | null;
    agencyName: string | null;
    reraNumber: string | null;
    /** An admin checked `reraNumber` against the state RERA register; cleared if it changes. */
    reraVerified: boolean;
}
/** Whether to show the deferred profile-completion dialog and what it should ask for. Computed
 * BFF-side (it owns the snooze/count fields and profile completeness) so the answer is the same
 * on every device — see docs/plans/profile-completion-dialog.md. `show` already folds in the
 * per-user snooze window and the lifetime cap; the client additionally gates it on a *return*
 * login (`!session.isNewUser`). */
export interface ProfileNudgeDto {
    show: boolean;
    missing: ("email" | "phone")[];
    /** True when the prompt may not be dismissed: an admin set "mobile number required" and this account has none. */
    blocking?: boolean;
}
export interface UpdateProfileInput {
    name?: string;
    cityId?: string;
    sellerType?: SellerType;
    /** Empty string clears it. Only kept while `sellerType` is "agent". */
    agencyName?: string;
    /** Empty string clears it. Only kept while `sellerType` is "agent". */
    reraNumber?: string;
}
/** Admin moderation queue — deliberately NOT the same shape as the public/owner detail view.
 * `AdminListingsTable` only ever renders this subset (title/status/moderation/category/
 * transactionType/city/area/source/claimSource/the notification-send-log fields/boostPromo/
 * counts/price/dates) — it never needed the full `ListingDetailDto` (photos, videos, attributes,
 * renewal history, contact-reveal fields) that used to be fetched for every row on every page
 * load regardless. Expanding a row fetches the full `ListingDetailDto` on demand instead (see
 * fetchListingDetailAction in apps/admin/src/app/actions/admin.ts), reusing the existing
 * `GET /listings/:id` rather than adding a second heavy endpoint. */
export interface AdminListingRowDto {
    id: string;
    title: string;
    status: ListingStatus;
    /** Separate from `status` — `pending_checkout` means the ad is not buyer-visible yet. */
    publishState: ListingPublishState;
    /** Saved from the Preview step and not posted by the seller yet (`publishState` is `pending_checkout`). */
    previewOnly?: boolean;
    /** Saved to add photos later: hidden, and not payable, until it has MIN_PHOTOS. */
    photosPending?: boolean;
    /** When a `scheduled` ad goes live (ISO); null for every other state. */
    publishAt?: string | null;
    /** Only for an ad in `pending_checkout`. */
    awaitingPayment?: AwaitingPaymentDto;
    moderationState: ModerationState;
    adminReviewed: boolean;
    category: ListingCategory;
    transactionType: TransactionType;
    cityName: string;
    area: string;
    source?: ListingSource;
    claimSource?: ClaimSource | null;
    postedNotificationSent?: boolean;
    postedNotificationChannel?: string | null;
    postedNotificationSentAt?: string | null;
    postedNotificationDeliveryStatus?: string | null;
    boostPromo?: {
        emailCount: number;
        whatsappCount: number;
        inAppCount: number;
        lastSentAt: string | null;
    };
    viewCount: number;
    /** Distinct authenticated non-owner viewers. Admin and owner visits are excluded. */
    organicViewCount: number;
    /** Distinct anonymous viewer keys. Views later linked to an owner or admin are removed. */
    anonymousViewCount: number;
    likeCount: number;
    messageCount?: number;
    owner: {
        id: string;
        name: string | null;
        phone: string | null;
    };
    /** `boostedUntil` in the future — denormalized the same way Listing.boostedUntil itself is; see
     * that field's own doc comment. */
    isBoosted: boolean;
    boostedUntil: string | null;
    /** The listing has had at least one paid boost, running or ended. With `isBoosted` it tells "featured now" from "was featured". */
    everFeatured?: boolean;
    price: string;
    /** Same as ListingCardDto.priceInWords — the queue shows `price` with these words in brackets. */
    priceInWords?: string;
    /** Same as ListingCardDto.totalPrice. */
    totalPrice?: ListingTotalPriceDto | null;
    priceQualifier: string;
    createdAt: string;
    updatedAt: string;
    expiresAt: string;
}
/** What staff need to decide about an ad still waiting for payment: the extra columns on admin Listings' Awaiting payment tab. */
export interface AwaitingPaymentDto {
    /** Platform fee it owes now, in whole rupees or dollars; 0 when it waits only for a Featured payment. */
    fee: number;
    /** Minutes since the ad was saved. Worked out on the server, so the page shows the same text before and after it loads. */
    waitingMinutes: number;
    /** How many times the seller opened a payment window for this ad. Nothing records why one was not completed. */
    checkoutsOpened: number;
    lastCheckoutAt: string | null;
    /** 0 to 3: which of the payment reminders have gone out. */
    remindersSent: number;
    lastReminderAt: string | null;
    /** The same owner's other ads that buyers can see now. */
    ownerLiveAds: number;
}
export interface AdminListingsPage {
    items: AdminListingRowDto[];
    total: number;
}
/** Admin "Listing performance" screen (docs/plans/admin-listing-performance-screen.md) — one row
 * per listing, filtered by city/area/date-range (the range is Listing.createdAt, i.e. "listings
 * posted in this window", not "activity in this window" — every stat shown is that listing's
 * lifetime total). The three view counters are maintained on Listing, and the message-derived
 * fields are computed in-memory per page (see ListingsService.listPerformanceForAdmin), which is
 * why they have no matching sort field — see
 * ListingPerformanceSortField's own comment (apps/admin/src/lib/bff.ts) for the precedent. */
export interface ListingPerformanceRowDto {
    id: string;
    title: string;
    /** Together with id/category/transactionType/cityName/area, lets the admin row link straight to
     * the live listing via @bhavano/types/listingPath's buildListingPath — same fields
     * ListingCardDto already carries for the same purpose on web. */
    slug: string;
    cityName: string;
    area: string;
    category: ListingCategory;
    transactionType: TransactionType;
    createdAt: string;
    /** Every visit, not deduped — Listing.viewCount. */
    viewCount: number;
    /** Distinct authenticated non-owner viewers; admin and owner views are excluded. */
    organicViewCount: number;
    /** Distinct anonymous viewer keys, not raw events; owner/admin linked history is excluded. */
    anonymousViewCount: number;
    /** Inquiry-type Conversation count — same concept as AdminListingRowDto.messageCount on the
     * main dashboard, relabeled for this screen. Also the "M" denominator for repliedThreads. */
    enquiryCount: number;
    /** Count of Message rows across every inquiry thread on this listing. */
    totalMessages: number;
    /** Distinct senderId across every message in every inquiry thread (buyer + owner combined) —
     * "Messages from unique user". */
    uniqueMessageSenders: number;
    /** Threads where the owner (Conversation.posterId) sent at least one message — show as
     * "repliedThreads of enquiryCount" in the UI. Render as "—" rather than "0 of 0" when
     * enquiryCount is 0 — there was nothing to reply to, not evidence the owner never replies. */
    repliedThreads: number;
    likeCount: number;
    /** Phone-reveal taps — a free relation count, same mechanism as enquiryCount. */
    contactRevealCount: number;
    /** boostedUntil in the future — context for reading the other numbers (a boosted listing's
     * views aren't organic), not a new metric on its own. */
    isBoosted: boolean;
    boostedUntil: string | null;
}
export interface ListingPerformancePage {
    items: ListingPerformanceRowDto[];
    total: number;
}
/** One row of a listing's "Liked, viewed & contact revealed" admin table — a `Favourite`, a
 * logged-in-viewer `ListingView` row, or a `ContactReveal` row, each resolved to the real user.
 * Anonymous views are never rows here (no resolvable user) — see ListingsService.listEngagement
 * for why. The same user can appear more than once (once per action) if they liked, viewed,
 * and/or revealed the contact. */
export interface ListingEngagementRowDto {
    userId: string;
    userName: string | null;
    userPhone: string | null;
    userEmail: string | null;
    /** `lead_opened`: the ad's owner opened or dialled this person's number (Admin -> Settings -> Seeker contact). */
    action: 'liked' | 'viewed' | 'contact_revealed' | 'lead_opened';
    at: string;
}
export interface ListingEngagementPage {
    items: ListingEngagementRowDto[];
    total: number;
}
/** One row of a listing's admin "Messages" table — a buyer-inquiry conversation (never the
 * admin↔owner moderation thread, which shares the same listingId under a different `type`). */
export interface AdminConversationSummaryDto {
    id: string;
    inquirer: {
        id: string;
        name: string | null;
        phone: string | null;
        email: string | null;
    };
    lastMessage: MessageDto | null;
    /** The last message was the buyer's and the owner hasn't read it yet — an admin triage signal,
     * not a per-viewer unread count (the admin isn't a participant in this conversation). */
    unreadByOwner: boolean;
    createdAt: string;
}
export interface AdminConversationsPage {
    items: AdminConversationSummaryDto[];
    total: number;
}
export type AdminConversationType = "inquiry" | "moderation" | "announcement";
/** One row of the admin Messages screen (every conversation on the platform, not one listing's). */
export interface AdminConversationRowDto {
    id: string;
    type: AdminConversationType;
    createdAt: string;
    /** Time of the newest message, or the conversation's start when it has none. */
    lastMessageAt: string;
    messageCount: number;
    listing: {
        id: string;
        title: string;
        category: string;
        transactionType: string;
        cityName: string;
        area: string;
    };
    /** Whoever opened the conversation: the buyer for an enquiry, the admin for a staff thread. Not always who wrote
     * first (an owner can write into a chat the buyer only opened). */
    inquirer: {
        id: string;
        name: string | null;
        phone: string | null;
        email: string | null;
    };
    /** The listing's owner (the poster). */
    poster: {
        id: string;
        name: string | null;
        phone: string | null;
        email: string | null;
    };
    /** Who wrote the first message, or null when nobody has written yet. The Messages screen's From and To follow this. */
    firstSenderId: string | null;
    lastMessage: MessageDto | null;
    /** The latest message has not been read by the person it was sent to. */
    lastMessageUnread: boolean;
}
export interface AdminConversationRowsPage {
    items: AdminConversationRowDto[];
    total: number;
}
export interface FlagListingInput {
    /** The discrepancy explained to the owner — posted as the first message of the
     * moderation thread between them and the flagging admin. */
    message: string;
}
/** Mirrors the BFF's DEVICE_TYPES (apps/bff/src/analytics/device-type.ts). */
export type DeviceType = "desktop" | "mobile" | "tablet" | "mobile_app";
/** Mirrors the BFF's OS_FAMILIES (apps/bff/src/analytics/device-type.ts) — best-effort OS guess,
 * orthogonal to DeviceType (a `mobile`/`tablet` row can be either). */
export type OsFamily = "android" | "ios";
/** One row per user (not per login event) for the admin "Recent logins" screen — every user who
 * has ever logged in at least once, with their whole login history collapsed into one summary
 * row. See AdminService.listRecentLogins's own doc comment for why this is computed from real
 * LoginEvent history rather than from User.createdAt. */
export interface UserLoginSummaryDto {
    userId: string;
    userName: string | null;
    userPhone: string | null;
    userEmail: string | null;
    /** This user's very first-ever login. */
    firstLoginAt: string;
    /** This user's most recent login. */
    lastLoginAt: string;
    /** True when `firstLoginAt === lastLoginAt` — this user has logged in exactly once, ever, and
     * never come back since. The per-user generalization of what used to be a per-event flag. */
    isNewUser: boolean;
    /** The method of the most recent login specifically, not any earlier one. */
    lastLoginMethod: LoginMethod;
    /** The device of the most recent login — only known when that login was on the web and had a
     * session to join against `Visit.deviceType`. Every mobile-app login has no session at all
     * (see `LoginEvent.sessionId`'s own schema comment), so this is null for such a user
     * regardless of what device they actually used — not a sign that it's unknowable in general. */
    lastLoginDevice: DeviceType | null;
    /** Whether this user owns at least one Listing, of any status. */
    hasPostedAd: boolean;
}
export interface UserLoginSummariesPage {
    items: UserLoginSummaryDto[];
    total: number;
}
/** One `Visit` row (one browser session) flattened for the admin page-visits screen — the user
 * fields are joined in so a session that later signed in shows who it was. `ipCity`/`ipRegion`/
 * `ipCountry` are the best-effort GeoIP guess stored at write time, never a `City` FK. */
export interface PageVisitDto {
    id: string;
    /** The session cookie id (`bhavano_sid`) — also how `PageView` rows are keyed, so this is what
     * the admin page-visits screen links through to fetch a session's full page-view trail. */
    sessionId: string;
    createdAt: string;
    /** When the session last did anything (newest page view); the start time when it never did. */
    lastActivityAt?: string;
    userId: string | null;
    userName: string | null;
    userPhone: string | null;
    userEmail: string | null;
    /** Whether `userId`'s account has since been deleted — AccountDeletionService nulls out
     * name/phone/email on deletion (anonymised, not dropped, since the row is the audit trail
     * behind their Payment history), so without this a deleted account's session is
     * indistinguishable from one that genuinely never had a name/phone/email on file. Only
     * meaningful when `userId` is non-null. */
    userDeleted: boolean;
    source: string | null;
    medium: string | null;
    campaign: string | null;
    campaignId?: string;
    adGroupId?: string;
    campaignName?: string;
    adGroupName?: string;
    /** Google's own per-click id (`?gclid=` on the landing URL, auto-tagging) — the one thing that
     * actually tells two cpc sessions apart: Google bills per unique `gclid`, not per `Visit` row
     * this app creates, so two sessions sharing one `gclid` mean one real ad click (and one bill),
     * however many of our own sessions it produced (e.g. the visitor fully closing their mobile
     * browser between opens re-mints `bhavano_sid`, which is a plain session cookie with no
     * `maxAge`, even on a reopened tab carrying the same old `gclid` param). Undefined only for a
     * row that predates this field or never had a gclid (no ad click, or UTM-tagged instead). */
    gclid?: string;
    landingPath: string | null;
    ip: string | null;
    ipCity: string | null;
    ipRegion: string | null;
    ipCountry: string | null;
    /** Null only for rows written before this field existed. */
    deviceType: DeviceType | null;
    /** "android" / "ios" — see Visit.os's own schema comment, including why this isn't meaningful
     * yet for a `deviceType: 'mobile_app'` row. Null for desktop and anything unrecognised. */
    os: OsFamily | null;
    /** When a real browser engine confirmed it executed JavaScript on this session — see
     * `Visit.jsConfirmedAt`. Null covers "never confirmed" without distinguishing why (pre-dates
     * the column, JS never ran, or the beacon didn't land), so treat it as "unconfirmed", never as
     * "not a human". Unlike `deviceType` and the crawler flag, this isn't derived from a header the
     * client chose for itself, which makes it the strongest human signal on this screen. */
    jsConfirmedAt: string | null;
    /** Count of `PageView` rows logged for this session — see PageView's schema comment for the
     * "best effort, not literally every navigation" caveat behind this number. */
    pageViewCount: number;
    /** Every account that logged in during this session, from `LoginEvent.sessionId` — not just
     * the one on `userId` above, which can only ever hold whoever logged in *first*.
     *
     * A session genuinely can see several: a shared desktop, or one person signing up by phone and
     * then by Google seconds later (which creates two accounts — see
     * docs/plans/account-linking-phone-and-email.md). Before this, the second account was simply
     * absent from this screen. More than one entry here is also the duplicate-account signal that
     * merge flow needs. Empty for a session nobody logged in during, and for sessions that predate
     * LoginEvent.sessionId. */
    sessionLogins: PageVisitSessionLogin[];
    /** What the admin Page visits list highlights, see docs/plans/admin-page-visit-highlights.md. Filled on the
     * list only; the single-session trail does not carry it. */
    highlights?: PageVisitHighlights;
    /** Set only on a row that folds several sessions of one account together ("Group by user"): every session id, earliest
     * first. The row's details are the first session's; `lastActivityAt` is the newest session's and `pageViewCount` the total. */
    groupedSessionIds?: string[];
    /** Set on every row of "One row per user per day": the IST calendar day (`YYYY-MM-DD`) the row's sessions started on. */
    groupedDay?: string;
}
/** Row highlights on the admin Page visits list. `ad`, `featured` and `requirement` are about what this session created;
 * `purchased` and `activePurchase` are about the person, so they show on every visit of an account that paid. */
export interface PageVisitHighlights {
    /** An ad posted in this session: `live` is visible on the site now, `pipeline` is posted but waiting for checkout
     * or a scheduled go-live. Null for none, or for one that is over, hidden or unclaimed. */
    ad: "live" | "pipeline" | null;
    /** A listing from this session that was featured: `active` while the boost runs, `past` once it has lapsed. */
    featured: "active" | "past" | null;
    /** The account has made at least one paid purchase, ever (before, during or after this session). */
    purchased: boolean;
    /** One of the session's accounts started a checkout during this session that was paid: the purchase happened in this
     * visit, not in another one. Payments carry no session id, so this matches by account and time, like requirements.
     * Absent from a BFF older than the admin. */
    purchasedInSession?: boolean;
    /** The account holds something paid right now: a running boost, instant alerts or an unexpired plan. */
    activePurchase: boolean;
    /** A requirement ("looking for ...") posted by an account in this session: `open` while it is still live (open or being
     * worked, not expired), `closed` once it has ended. Null for none. */
    requirement: "open" | "closed" | null;
}
export interface PageVisitSessionLogin {
    userId: string;
    name: string | null;
    phone: string | null;
    email: string | null;
    /** Same meaning as PageVisitDto.userDeleted, for this specific logged-in account. */
    deleted: boolean;
    method: LoginMethod;
    createdAt: string;
}
export interface PageVisitsPage {
    items: PageVisitDto[];
    total: number;
    /** Average `pageViewCount` per session honouring the current date range and crawler filter,
     * and nothing else — null when there are no matching sessions to average. The other text
     * filters are deliberately excluded: PageView rows carry just `sessionId`/`path`/`createdAt`,
     * so honouring each one would mean re-deriving the whole matching session set per filter. The
     * crawler filter is the one exception because it has to be — a crawler is one page view per
     * session by construction (they discard cookies, so every request is a new session), so
     * including them pins this number at ~1.0 and makes it meaningless. */
    avgPageViewsPerSession: number | null;
    /** "Group by user" only: true when there were more matching visits than it looks at, so the oldest were left out. */
    groupedScanCapped?: boolean;
}
/** One value in a Page visits "top" list (source/medium, landing page, campaign) and how many matching sessions had it. */
export interface PageVisitTopEntry {
    /** What to put back in the filter to narrow to this entry (e.g. the campaign id, the landing path). */
    value: string;
    label: string;
    sessions: number;
}
/** The figures above the admin Page visits table, for exactly the filters the table uses (`GET /admin/page-visits/summary`
 * takes the same query). See docs/plans/admin-page-visits-v2-and-dark-theme.md, B1. */
/** The headline figures of the Page visits summary, for one window. */
export interface PageVisitPeriodCounts {
    sessions: number;
    loggedInSessions: number;
    uniqueUsers: number;
    highlights: PageVisitHighlightCounts;
}
/** `purchasedHere` is absent from a BFF older than the admin. */
export interface PageVisitHighlightCounts {
    ad: number;
    featured: number;
    requirement: number;
    purchased: number;
    purchasedHere?: number;
    active: number;
}
export interface PageVisitSummaryDto {
    /** The same figures for the same-length window just before the range (every other filter unchanged), with that
     * window's bounds; null when the range is open-ended. A BFF older than the admin omits it. */
    previous?: (PageVisitPeriodCounts & {
        from: string;
        to: string;
    }) | null;
    sessions: number;
    /** Sessions with an account linked (Visit.userId). */
    loggedInSessions: number;
    /** Distinct accounts among those sessions. */
    uniqueUsers: number;
    /** Sessions matching each highlight rule (the same rules as the row colours), within the current filters. When a
     * Highlights filter is already applied these are counted without it, so the other numbers stay visible. */
    highlights: PageVisitHighlightCounts;
    /** Top 5 each, most sessions first. Medium is joined to source ("google / cpc"); `value` is the source alone. */
    topSources: PageVisitTopEntry[];
    topLandingPaths: PageVisitTopEntry[];
    topCampaigns: PageVisitTopEntry[];
    /** Sessions per market-local calendar day (by last activity, like the date filter), oldest first, every day of the
     * range present (zero when none). */
    daily: PageVisitDailyPoint[];
    /** True when the range had more sessions than the trend scans: `daily` then starts at the oldest complete day it saw. */
    dailyCapped: boolean;
}
export interface PageVisitDailyPoint {
    /** YYYY-MM-DD in the market's time zone. */
    day: string;
    sessions: number;
    /** Of `sessions`, those with an account linked. */
    loggedIn: number;
}
/** One page view within a session's trail — see the BFF's `PageView` model. */
export interface PageViewDto {
    path: string;
    /** The cleaned URL filters (bedrooms=2&minPrice=15000), or null. Rows before 2026-10-24 have none. */
    query: string | null;
    createdAt: string;
}
/** A session's full page-view trail plus the same summary `page-visits` shows for its one Visit
 * row, for the admin drill-down screen. */
export interface SessionTrailDto {
    visit: PageVisitDto;
    pageViews: PageViewDto[];
}
/** One `LoginEvent` row for the Recent logins admin screen's row-expand — every login a user has
 * ever made, not just the single most-recent one `UserLoginSummaryDto` carries. `device` uses the
 * same `sessionId`-based `Visit` lookup as `lastLoginDevice` there, for the same reason: a mobile
 * app login has no session/device to resolve. */
export interface UserLoginHistoryEntryDto {
    id: string;
    method: LoginMethod;
    device: DeviceType | null;
    createdAt: string;
}
export interface UserLoginHistoryPage {
    items: UserLoginHistoryEntryDto[];
    total: number;
}
/** One entry in a user's merged activity timeline — sourced from several tables
 * (logins, listings, messages, favourites, views) and returned pre-sorted, newest first. */
export interface ActivityEventDto {
    type: "login" | "listing_posted" | "listing_updated" | "message_sent" | "favourite_added" | "listing_viewed";
    timestamp: string;
    summary: string;
    /** Id of the underlying record (listing id, message id, etc.) — not linked to anything yet,
     * kept for future drill-down. */
    refId?: string;
}
/** One browser session's worth of acquisition data — see the BFF's `Visit` model. `userId` isn't
 * included here since these are always fetched already scoped to one user. */
export interface VisitDto {
    id: string;
    /** Links to the same page-view trail the admin page-visits screen exposes — see
     * `PageVisitDto.sessionId`. */
    sessionId: string;
    source: string | null;
    medium: string | null;
    campaign: string | null;
    landingPath: string | null;
    /** Best-effort city/region/country guess from the visit's IP, via a local MaxMind lookup —
     * see docs/plans/visit-ip-city-logging.md. Approximate; not a verified location. */
    ipCity: string | null;
    ipRegion: string | null;
    ipCountry: string | null;
    deviceType: DeviceType | null;
    createdAt: string;
    pageViewCount: number;
}
/** A listing owned by a user, shown on the admin user-activity page. */
export interface AdminUserListingDto {
    id: string;
    title: string;
    category: ListingCategory;
    transactionType: TransactionType;
    status: ListingStatus;
    publishState: ListingPublishState;
    moderationState: ModerationState;
    cityName: string;
    area: string;
    price: number;
    createdAt: string;
    expiresAt: string;
    viewCount: number;
}
export interface UserActivityDto {
    user: {
        id: string;
        name: string | null;
        phone: string | null;
        email: string | null;
        cityName: string | null;
        role: UserRole;
        sellerType: SellerType | null;
        agencyName: string | null;
        reraNumber: string | null;
        reraVerifiedAt: string | null;
        agentProUntil: string | null;
        createdAt: string;
        /** First-touch attribution — how this user originally found Bhavano. Null for pre-existing
         * users whose signup predates this being captured. */
        acquisitionSource: string | null;
        acquisitionMedium: string | null;
        acquisitionCampaign: string | null;
        /** Their chosen alert channel order (see UserSummaryDto.alertChannels); null until chosen. */
        alertChannels: OwnerAlertChannel[] | null;
        /** Channels they switched off for alerts and reminders about their ads (docs/plans/owner-channel-off-switches.md); empty when none.
         * Absent from servers before 2026-12-08. */
        offChannels?: OwnerAlertChannel[];
    };
    /** All listings currently associated with this owner, newest first. */
    ownedListings: AdminUserListingDto[];
    events: ActivityEventDto[];
    /** Recent browsing sessions (not page loads) for this user, newest first — includes sessions
     * from before they ever signed up/logged in, once linked. */
    visits: VisitDto[];
}
export interface ListingOwnerDto {
    id: string;
    name: string | null;
    phone: string | null;
    email: string | null;
}
/** One row of the admin users list — `welcomed`/`welcomedChannel`/`welcomedAt` are derived from
 * an actual `UserNotificationLog` row (`kind: "welcome"`), not from `User.welcomedAt`, since that
 * flag is set unconditionally as a dispatch-attempted marker and can be true even when the send
 * itself failed. */
export interface UserSummaryDto {
    id: string;
    name: string | null;
    phone: string | null;
    email: string | null;
    role: UserRole;
    sellerType: SellerType | null;
    agencyName: string | null;
    cityName: string | null;
    /** Active and published listings right now. */
    liveListings: number;
    /** Free reveals remaining plus unexpired purchased credits. */
    contactRevealsLeft: number;
    freeRevealsRemaining: number;
    revealCreditsRemaining: number;
    /** Enquiry conversations started on any of their listings, all time. */
    enquiries: number;
    createdAt: string;
    welcomed: boolean;
    welcomedChannel: string | null;
    welcomedAt: string | null;
    /** How this person asked to be alerted when a seeker contacts them, first = tried first. Null until they have chosen (the default order applies). */
    alertChannels: OwnerAlertChannel[] | null;
    /** Has made at least one paid purchase, ever. For the row highlight (docs/plans/admin-page-visit-highlights.md). */
    purchased?: boolean;
    /** Holds something paid right now: an unexpired plan, or a running boost or instant-alerts window on a listing they own. */
    activePurchase?: boolean;
}
export interface AdminUsersPage {
    items: UserSummaryDto[];
    total: number;
}
export type WelcomeChannel = "email" | "whatsapp";
export interface SendWelcomeInput {
    userIds: string[];
    channel: WelcomeChannel;
}
export interface SendWelcomeResultDto {
    userId: string;
    success: boolean;
    /** e.g. "No email on file", "Send failed" — shown inline per user in the admin UI. */
    error?: string;
}
export interface SendWelcomeResponseDto {
    sent: number;
    failed: number;
    results: SendWelcomeResultDto[];
}
export interface SendPostedNotificationInput {
    listingIds: string[];
}
export interface SendPostedNotificationResultDto {
    listingId: string;
    success: boolean;
    /** e.g. "Already sent", "Owner has no email or phone on file" — shown inline per listing in
     * the admin UI. */
    error?: string;
}
/** Shared by every admin bulk listing-notification action — the posted resend and the
 * Boost/Instant Alerts promotion both report the same three things, so they share one shape
 * rather than each growing a near-identical twin. */
export interface SendPostedNotificationResponseDto {
    sent: number;
    failed: number;
    results: SendPostedNotificationResultDto[];
}
export interface RateLimitSettingsDto {
    publishLimit: number;
    publishWindowMinutes: number;
    viewLimit: number;
    viewWindowMinutes: number;
    /** Bounds the AI title/description "Generate" button — each call may run an LLM request and
     * (Featured tier only) a paid Google Places lookup, so this is tighter than view's by default.
     * See docs/plans/ai-listing-copy-assist.md. */
    aiGenerateLimit: number;
    aiGenerateWindowMinutes: number;
}
export type UpdateRateLimitSettingsInput = RateLimitSettingsDto;
export interface CreateBoostOrderInput {
    listingId: string;
    boostDays: 7 | 15;
}
/** Everything the web app's Razorpay Checkout needs to open the payment sheet — `razorpayKeyId`
 * is the public key (safe to expose to the client), never the secret. */
export interface CreateBoostOrderResponseDto {
    paymentId: string;
    razorpayOrderId?: string;
    razorpayKeyId?: string;
    amount: number;
    currency: string;
    /** Agent Pro monthly credit — boost applied server-side, no Razorpay checkout. */
    activated?: boolean;
}
/** One priceable option in `BoostPricingPreviewDto` — rupees, already discounted (never paise;
 * this is for display only, not a Razorpay order amount). `free` covers the Agent Pro monthly
 * boost credit, in which case `amount`/`originalAmount` are both 0 and `discountApplied` is
 * always false (a discount code on top of an already-free boost has nothing to apply to). */
export interface BoostPricingOptionDto {
    amount: number;
    originalAmount: number;
    discountApplied: boolean;
    free: boolean;
}
/** Live pricing for the Boost/Instant Alerts picker — one call, every option's final price (any
 * auto-applied discount code and the free Agent Pro credit both already resolved), so the screen
 * never shows a price before knowing what it actually is. See PaymentsService.previewBoostPricing.
 * `showSelectorOnPreview` rides along on this same response (rather than a separate settings
 * fetch) so every caller — the post-ad success screen's card/picker and the ad-preview step's
 * selector — can each decide "am I the one that should render right now?" from one payload,
 * without risk of two callers disagreeing mid-session. See BoostPriceSettings.showSelectorOnPreview
 * and docs/plans/boost-instant-alerts-preview-selector.md. */
export interface BoostPricingPreviewDto {
    boost7: BoostPricingOptionDto;
    boost15: BoostPricingOptionDto;
    boost30: BoostPricingOptionDto;
    /** @deprecated Instant Alerts is included in every boost at no extra charge, so these equal
     * `boost7` / `boost15`. Kept only so an older app build that still reads them keeps working. */
    boost7WithInstantAlerts: BoostPricingOptionDto;
    /** @deprecated See `boost7WithInstantAlerts`. */
    boost15WithInstantAlerts: BoostPricingOptionDto;
    showSelectorOnPreview: boolean;
    /** Durations to offer, shortest first (admin → Plans). Read through `offeredBoostDurations`,
     * which also covers a response from a server that predates this field. */
    enabledDurations?: BoostDurationDays[];
    /** Whether the "Skip — post without boosting" link renders on the Boost card at all. `false`
     * makes Boost mandatory wherever the card is shown. A response from a server that predates this
     * field is treated as skippable (`true`) by the components that read it, matching the
     * always-skippable behavior that existed before this flag. */
    allowSkippingBoost?: boolean;
    /** The user's soonest-expiring free boost earned by referring someone, if any. Spent through
     * `createBoostOrder` with `useReferralCredit: true`; its length is `days`, not the chosen
     * duration. Absent from a server that predates the referral programme. */
    referralCredit?: {
        days: number;
        expiresAt: string;
        available: number;
    } | null;
}
/** A boost/instant-alerts choice made ahead of time on the ad-preview step — `null` means the
 * advertiser skipped it (still fully optional). Carried in wizard state from the moment it's
 * picked through to the follow-up checkout call once the listing exists. */
export interface BoostPlanSelection {
    duration: BoostDurationDays;
    includeInstantAlerts: boolean;
}
/** Combined platform fee + optional boost/IA checkout when publishing a listing. */
export interface CreateListingPublishOrderInput {
    listingId: string;
    boostDays?: BoostDurationDays;
    includeInstantAlerts?: boolean;
    discountCode?: string;
}
/** Same Razorpay envelope as boost orders — `activated` when total is ₹0 (e.g. Pro boost credit). */
export type CreateListingPublishOrderResponseDto = CreateBoostOrderResponseDto;
/** One field's before/after value in a ListingEditLogEntryDto's `changes` — values are
 * `unknown` because different actions touch completely different field types (a number for
 * price, a string for status, an object for attributes). */
export interface ListingFieldChange {
    before: unknown;
    after: unknown;
}
/** admin/listings/[id]'s History tab — one row per ListingsService/AdminService mutation to a
 * listing. `actorType`/`actorId`/`actorName` describe who did it (a real User for 'owner' and
 * 'admin', null for 'system'); `changes` is null only for 'created', which has no "before". */
export interface ListingEditLogEntryDto {
    id: string;
    actorType: "owner" | "admin" | "system";
    actorId: string | null;
    actorName: string | null;
    action: string;
    changes: Record<string, ListingFieldChange> | null;
    createdAt: string;
}
export interface ListingEditLogPage {
    items: ListingEditLogEntryDto[];
    total: number;
}
export interface CreateSubscriptionOrderInput {
    tier: SubscriptionTier;
    /** buyerPremium: 1, 6, or 12; sellerSlotPack and agentPro: 1 month only. */
    months: number;
    /** agentPro only — each unit is 20 slots at ₹499 (default 1). */
    agentProUnits?: number;
}
/** Same shape as CreateBoostOrderResponseDto — kept as its own named type since callers read
 * more clearly as "a subscription order", not "a boost order". */
export interface CreateSubscriptionOrderResponseDto {
    paymentId: string;
    razorpayOrderId: string;
    razorpayKeyId: string;
    amount: number;
    currency: string;
}
export interface RevealContactResponseDto {
    ownerPhone: string | null;
    ownerEmail: string | null;
}
/** Admin-editable contact-reveal settings — same singleton-row convention as
 * RateLimitSettingsDto. See docs/plans/contact-reveal-credits.md. */
export interface ContactRevealSettingsDto {
    freeRevealsPerUser: number;
    creditPackSize: number;
    creditPackPriceRupees: number;
    creditExpiryMonths: number;
}
export type UpdateContactRevealSettingsInput = ContactRevealSettingsDto;
/** Admin-editable login nudge on listing detail — singleton row, same convention as
 * ContactRevealSettingsDto. The listing itself is never gated; these only decide when a
 * dismissible login ask appears. See docs/plans/listing-detail-login-nudge.md. */
export interface LoginNudgeSettingsDto {
    /** Google One Tap corner prompt on listing detail (web). */
    webOneTapEnabled: boolean;
    /** The web login ask on listing detail (the card or the dialog, see `webPromptStyle`). */
    webPromptEnabled: boolean;
    /** What the web ask looks like: the small dismissible bottom card, or the full login dialog (the same one the Log in button opens). Same timing rules for both. */
    webPromptStyle: "card" | "dialog";
    /** Show from the Nth listing detail opened in a browser session. Never below 2, so a visitor
     * landing from search or an ad never gets it on the page they arrived on. */
    webPromptAfterDetailViews: number;
    webPromptDelaySeconds: number;
    /** Suppress the web card for the whole visit when it began with an ad click or a search-engine
     * referral. */
    excludeAdAndSearchLanding: boolean;
    /** Share (0–100) of anonymous web visitors who can see the card, bucketed by viewer key. */
    webPromptRolloutPercent: number;
    /** Login sheet with Skip on listing detail (app). */
    appPromptEnabled: boolean;
    /** Show from the Nth listing opened in the app. */
    appPromptAfterDetailViews: number;
    /** Quiet period after "Not now" / "Skip", on both web and app. */
    dismissCooldownDays: number;
}
export type UpdateLoginNudgeSettingsInput = LoginNudgeSettingsDto;
/** What web and app read: the nudge settings plus the free-reveal allowance the prompt offers as
 * the reason to log in. */
export interface PublicLoginNudgeDto extends LoginNudgeSettingsDto {
    freeRevealsPerUser: number;
}
/** Admin-editable referral program settings — same singleton-row convention as
 * ContactRevealSettingsDto. See docs/plans/bhavano-referral-program-implementation.md. */
export interface ReferralSettingsDto {
    /** Length of the boost credit a referrer earns per successful referral. */
    boostDays: number;
    /** An unused credit expires this many days after it's granted. */
    creditExpiryDays: number;
    /** Most boost credits one referrer can earn in a calendar month — further referrals still count
     * toward the dashboard/funnel, just grant no credit past this. */
    monthlyCapPerReferrer: number;
    /** This many successful referrals in a month earns one extra bonus boost credit. */
    bonusExtraBoostAtReferrals: number;
    /** This many successful referrals in a month earns the "Top Agent" profile badge. */
    topAgentBadgeAtReferrals: number;
    /** Whether the referred (new) user also gets a welcome reward on their first ad. */
    welcomeRewardEnabled: boolean;
    welcomeRewardFeaturedDays: number;
    /** A signup only attributes to a referrer if it happens within this many days of the click. */
    attributionWindowDays: number;
    /** An approved referred ad removed for policy violations within this many days still revokes
     * the referrer's unused credit from that referral. */
    takedownRevocationWindowDays: number;
}
export type UpdateReferralSettingsInput = ReferralSettingsDto;
/** Where a referral is in its life — `blocked` is a same-device flag awaiting admin review,
 * `reversed` an admin rejection. See docs/plans/bhavano-referral-program-implementation.md. */
export type ReferralStatus = "signed_up" | "ad_approved" | "rewarded" | "blocked" | "reversed";
export interface AdminReferralUserDto {
    id: string;
    name: string | null;
    phone: string | null;
}
export interface AdminReferralCreditDto {
    grantedAt: string;
    expiresAt: string;
    redeemedAt: string | null;
    revokedAt: string | null;
    revokedReason: string | null;
}
export interface AdminReferralDto {
    id: string;
    status: ReferralStatus;
    /** Why the first approved ad earned no credit — see ReferralRewardSkipReason in the BFF. */
    rewardSkippedReason: string | null;
    referrer: AdminReferralUserDto & {
        referralFrozenAt: string | null;
        referralFrozenReason: string | null;
    };
    referred: AdminReferralUserDto;
    clickedAt: string | null;
    signedUpAt: string;
    firstAdApprovedAt: string | null;
    rewardedAt: string | null;
    credit: AdminReferralCreditDto | null;
}
export interface AdminReferralsPage {
    items: AdminReferralDto[];
    total: number;
    /** Same-device referrals waiting for a decision, regardless of the current filter. */
    flaggedTotal: number;
}
export interface AdminReferralActionDto {
    id: string;
    action: string;
    note: string | null;
    createdAt: string;
    adminName: string | null;
}
export interface AdminReferralDetailDto extends AdminReferralDto {
    referrerStats: {
        referralsTotal: number;
        creditsThisMonth: number;
        availableCredits: number;
        approvedAds: number;
        /** Times someone opened this referrer's shared link (ReferralClick, kind:'open') — the
         * "did the share actually reach someone" signal. */
        linkOpens: number;
        /** Times this referrer tapped a Share button themselves (ReferralClick, kind:'share_tap') —
         * "did they try to share," independent of whether it was ever opened. */
        shareTaps: number;
    };
    /** Admin actions on this referral and on its referrer (freeze/unfreeze), newest first. */
    actions: AdminReferralActionDto[];
}
export interface ReferralFunnelDto {
    /** null = all time. */
    sinceDays: number | null;
    clicks: number;
    signups: number;
    firstAdApproved: number;
    rewarded: number;
    flagged: number;
    reversed: number;
    creditsRedeemed: number;
    creditsRevoked: number;
    creditsExpired: number;
    /** First approved ads that earned nothing, by reason. */
    skippedByReason: Record<string, number>;
}
/** One spendable free boost — unredeemed, unrevoked, unexpired. */
export interface MyReferralCreditDto {
    daysGranted: number;
    grantedAt: string;
    expiresAt: string;
}
/** Someone the signed-in user referred. First name only: the referrer doesn't need more. */
export interface MyReferralItemDto {
    id: string;
    firstName: string | null;
    status: ReferralStatus;
    signedUpAt: string;
    rewardedAt: string | null;
}
/** The signed-in user's own referral standing — `GET /referrals/me`, behind the Referrals page. */
export interface MyReferralsDto {
    /** The user's id. Shared links carry it as `?ref=`. */
    referralCode: string;
    /** Current settings, for the page's copy ("earn a free 3-day boost"). */
    boostDays: number;
    creditExpiryDays: number;
    monthlyCap: number;
    creditsThisMonth: number;
    /** Nearest expiry first — the order they are spent in. */
    availableCredits: MyReferralCreditDto[];
    counts: {
        signedUp: number;
        firstAdApproved: number;
        rewarded: number;
    };
    /** Newest first, at most 20. */
    recent: MyReferralItemDto[];
}
/** A user's own current standing — free reveals left this account has never used, plus the sum
 * of `creditsRemaining` across every non-expired purchased batch. Derived fresh from
 * ContactReveal/ContactRevealCreditBatch rows on every request (ContactRevealService.
 * getBalanceForUser), never a cached counter — same "trust the log, not a flag" convention as
 * everything else in this feature. `nextCreditExpiryAt` is the earliest expiry among batches
 * that still have credits left, so the UI can warn before credits lapse unused; null when there's
 * nothing to expire (no batches, or all already spent/expired). */
export interface ContactRevealBalanceDto {
    freeRevealsRemaining: number;
    creditsRemaining: number;
    nextCreditExpiryAt: string | null;
}
/** One row per `Payment` — every purpose in one feed rather than a separate history per feature,
 * since that's how a user actually thinks of "things I've bought". Purpose-specific fields are
 * all optional and only populated for their own purpose (listingId/listingTitle: listing_boost;
 * boostDays: listing_boost; subscriptionMonths/agentProUnits: buyer_premium/agent_pro/
 * seller_slot_pack; creditPackSize: contact_reveal_credits) — mirrors Payment's own nullable-
 * column-per-purpose convention in schema.prisma. */
export interface PaymentHistoryItemDto {
    id: string;
    purpose: PaymentPurpose;
    amount: number;
    currency: string;
    status: PaymentStatus;
    createdAt: string;
    paidAt: string | null;
    listingId?: string;
    listingTitle?: string;
    boostDays?: number;
    subscriptionMonths?: number;
    agentProUnits?: number;
    creditPackSize?: number;
}
export interface PaymentHistoryPage {
    items: PaymentHistoryItemDto[];
    nextCursor: string | null;
}
/** Admin's unified purchases view — every `Payment` regardless of purpose, replacing what used to
 * be a boosts-only list. Same purpose-specific-optional-fields convention as
 * `PaymentHistoryItemDto`, plus what only an admin needs: who bought it (`userId`/`userName`/
 * `userPhone`/`userEmail`) and when whatever it activated expires. `expiresAt` is resolved
 * server-side from whichever of `ListingBoost.boostedUntil`/`ListingInstantAlert.activeUntil`/
 * `UserSubscription.endsAt`/`ContactRevealCreditBatch.expiresAt` this payment's purpose actually
 * created — never a column on Payment itself, so (see AdminService.listPayments) it can't be
 * sorted on without a raw-SQL join across four tables, the same reason PageVisitDto.pageViewCount
 * isn't sortable either. */
export interface AdminPaymentDto {
    id: string;
    purpose: PaymentPurpose;
    amount: number;
    currency: string;
    status: PaymentStatus;
    /** Which processor took the money: Razorpay (web, Android) or Apple (the iOS app's In-App Purchase). */
    provider: 'razorpay' | 'apple';
    createdAt: string;
    paidAt: string | null;
    expiresAt: string | null;
    userId: string;
    userName: string | null;
    userPhone: string | null;
    userEmail: string | null;
    listingId?: string;
    listingTitle?: string;
    boostDays?: number;
    boostIncludesInstantAlerts?: boolean;
    subscriptionMonths?: number;
    agentProUnits?: number;
    creditPackSize?: number;
    /** The code actually applied at order-creation, if any — not every discount code redemption
     * necessarily reached `paid` (see DiscountCodeRedemption's own doc comment), but this reflects
     * what the buyer entered regardless of outcome. */
    discountCode?: string;
    /** Where the checkout was started from, e.g. "admin_boost_message" — see
     * @bhavano/types/purchaseSource. */
    source?: string;
}
export interface AdminPaymentsPage {
    items: AdminPaymentDto[];
    total: number;
    /** Money actually taken across every row matching the filters (not just this page): `paid`
     * payments above zero, one entry per currency. Free activations, pending, failed and refunded
     * rows are not sales. `amount` is in the currency's smallest unit, like `AdminPaymentDto.amount`. */
    sales?: {
        currency: string;
        count: number;
        amount: number;
    }[];
}
/** Pack size/price are never client-supplied — always read from ContactRevealSetting
 * server-side. `discountCode` is optional, validated server-side against DiscountCode. */
export interface CreateContactRevealCreditsOrderInput {
    discountCode?: string;
}
/** Same shape as CreateBoostOrderResponseDto/CreateSubscriptionOrderResponseDto — its own named
 * type for the same reason CreateSubscriptionOrderResponseDto is. */
export interface CreateContactRevealCreditsOrderResponseDto {
    paymentId: string;
    razorpayOrderId: string;
    razorpayKeyId: string;
    amount: number;
    currency: string;
}
/** No seller-chosen duration (unlike boostDays) — Instant Alerts always runs until the listing's
 * own expiresAt, resolved server-side at activation time. discountCode is optional, same as
 * every other order-creation input here. */
export interface CreateInstantAlertsOrderInput {
    listingId: string;
    discountCode?: string;
}
/** Same shape as CreateBoostOrderResponseDto/CreateContactRevealCreditsOrderResponseDto — its
 * own named type for the same reason CreateSubscriptionOrderResponseDto is. */
export interface CreateInstantAlertsOrderResponseDto {
    paymentId: string;
    razorpayOrderId: string;
    razorpayKeyId: string;
    amount: number;
    currency: string;
}
/** Admin-managed coupon — not tied to a referring user — redeemable across every paid purpose. */
export interface DiscountCodeDto {
    id: string;
    code: string;
    discountPercent: number;
    maxRedemptions: number | null;
    maxRedemptionsPerUser: number;
    redemptionCount: number;
    expiresAt: string | null;
    active: boolean;
    createdAt: string;
}
export interface CreateDiscountCodeInput {
    code: string;
    discountPercent: number;
    maxRedemptions?: number;
    maxRedemptionsPerUser?: number;
    expiresAt?: string;
}
export interface AdminDiscountCodesPage {
    items: DiscountCodeDto[];
    total: number;
}
/** A public, unauthenticated storefront for any user with active listings — Agent Pro
 * subscribers additionally get the "isAgentPro" badge shown on it. */
export interface AgentStorefrontDto {
    id: string;
    name: string;
    isAgentPro: boolean;
    sellerType: SellerType | null;
    agencyName: string | null;
    reraVerified: boolean;
    memberSince: string;
    listings: ListingCardDto[];
    total: number;
}
/** Bhavano Plus's early-access alerts — Plus-gated (see SavedSearchesService). All filter
 * fields undefined means "don't filter on this dimension", not "must be empty". */
export interface SavedSearchDto {
    id: string;
    name: string;
    category?: ListingCategory;
    transactionType?: TransactionType;
    cityId?: string;
    cityName?: string;
    /** Up to `MAX_REQUIREMENT_AREAS` (`@bhavano/types/requirementQuestions`) — empty means the whole
     * city, same convention as `RequirementDto.areaIds`. */
    areaIds: string[];
    /** Names in the same order as `areaIds`. */
    areaNames: string[];
    minPrice?: number;
    maxPrice?: number;
    /** BHK buckets, 5 = "5+" — same convention as `RequirementDto.bedroomOptions`. Empty means any. */
    bedroomOptions: number[];
    createdAt: string;
}
/** Admin view of a saved search, including its lifecycle and delivery metadata. */
export interface AdminSavedSearchDto extends SavedSearchDto {
    userId: string;
    source: string;
    deletedAt: string | null;
    lastNotifiedAt: string | null;
}
export interface AdminUpdateSavedSearchInput {
    name: string;
    category?: ListingCategory;
    transactionType?: TransactionType;
    cityId?: string;
    areaIds: string[];
    minPrice?: number;
    maxPrice?: number;
    bedroomOptions: number[];
}
/** Whether this user can create another saved-search alert right now, and which bucket it would
 * come from — see SavedSearchesService.alertAllowance. `canCreate: false` means neither a free
 * slot nor an active Bhavano Plus subscription is available; the caller shows the upgrade prompt
 * instead of the create form. */
export interface SavedSearchAllowanceDto {
    canCreate: boolean;
    source?: "plus" | "free";
    /** How many free alerts are left, regardless of `canCreate` — 0 when a Plus subscriber has used
     * their free quota too (irrelevant to them) or when a free user has none left (why they can't). */
    freeRemaining: number;
}
/** A seeker's unmet demand, captured from an empty search — Phase 0 of
 * docs/plans/property-requirements-demand-side.md. Internal for now: read by the seeker on
 * /my-requirements and by an admin who works it by hand. */
export interface RequirementDto {
    id: string;
    /** How the search was described to the seeker, e.g. "2 BHK apartments for rent in Koramangala,
     * Bengaluru" — stored verbatim so it still reads correctly months later. */
    searchLabel: string;
    category?: ListingCategory;
    transactionType?: TransactionType;
    cityId?: string;
    cityName?: string;
    /** The first of `areaIds` — kept for readers that only understand one area. */
    areaId?: string;
    areaName?: string;
    /** Every area named, in the order chosen — see docs/plans/requirement-refinement-questions.md. */
    areaIds: string[];
    areaNames: string[];
    minPrice?: number;
    maxPrice?: number;
    /** The smallest of `bedroomOptions` — kept for readers that only understand one count. */
    bedrooms?: number;
    /** BHK buckets, 5 = "5+". */
    bedroomOptions: number[];
    /** Plot / commercial / storage size, in sqft. */
    minAreaSqft?: number;
    maxAreaSqft?: number;
    /** How the size was entered — display only. */
    areaUnit?: AreaUnit;
    /** Category-specific wants (furnishing, sharing, must-have amenities…), every value "any of". */
    attributes: RequirementAttributes;
    /** The page label at capture, before the refinement questions rewrote `searchLabel`. */
    originalSearchLabel?: string;
    /** When the seeker reached the end of the refinement questions. */
    refinedAt?: string;
    /** Complete: a city, 1–5 areas, buy/rent and the property type (`missingForLead`). Every row
     * created since 2026-09-28 is; older ones may not be. */
    isLeadReady: boolean;
    /** Whether the criteria can still be refined — only until anyone has acted on them. */
    canRefine: boolean;
    landingPath?: string;
    /** The seeker's own words, when they added any — absent for a one-tap capture. */
    note?: string;
    moveInBy?: string;
    status: RequirementStatus;
    closedReason?: RequirementClosedReason;
    expiresAt: string;
    /** Derived from `expiresAt` on every read — a row can be past its date for hours before any job
     * gets to it, and every reader needs the same answer. Unlike `Listing.expiresAt` (see
     * docs/plans/explicit-close-not-auto-expire.md), a `PropertyRequirement`'s own expiry is a
     * real, independent deadline and is out of scope for that change. */
    isExpired: boolean;
    /** Whether an alert was created alongside — false when the seeker had used up their free
     * allowance, in which case nothing notifies them automatically and the follow-up is manual. */
    hasAlert: boolean;
    /** Whether the seeker agreed that owners and agents with a matching property may contact them
     * directly. False means only Bhavano gets in touch. */
    contactConsent: boolean;
    createdAt: string;
}
/** Admin view of a captured requirement — adds the seeker and the follow-up state that the
 * seeker's own view has no business seeing. */
export interface AdminRequirementDto extends RequirementDto {
    seekerId: string;
    seekerName: string | null;
    seekerPhone: string | null;
    seekerEmail: string | null;
    adminNote?: string;
    updatedAt: string;
}
export interface AdminRequirementsPage {
    items: AdminRequirementDto[];
    total: number;
    /** Count of `open` rows regardless of the current filter — the number that says whether
     * anybody is actually working the queue. */
    openTotal: number;
}
/** One row of the admin "what people search for" screen — an aggregate, not individual searches,
 * because the actionable question is "which area and category do people keep asking for", not
 * "what did session X do". */
export interface SearchDemandRowDto {
    cityName: string | null;
    areaName: string | null;
    category?: ListingCategory;
    transactionType?: TransactionType;
    searches: number;
    /** How many of those searches returned nothing — the inventory gap. */
    emptySearches: number;
    /** Average results across those searches, so "thin" is distinguishable from "empty". */
    avgResults: number;
    lastSearchedAt: string;
}
export interface SearchDemandPage {
    rows: SearchDemandRowDto[];
    /** Totals across the whole window, unaffected by the row cap. */
    totalSearches: number;
    totalEmptySearches: number;
    /** The most-typed search text, which no aggregate on criteria alone can show. */
    topQueries: {
        q: string;
        searches: number;
        emptySearches: number;
    }[];
}
export interface SavedSearchSettingsDto {
    freeAlertsPerUser: number;
}
export type UpdateSavedSearchSettingsInput = SavedSearchSettingsDto;
/** Admin -> Settings -> Posted confirmation: how long the "your ad is posted" email/WhatsApp is held
 * back so the seller reaches the Featured offer first. 0 sends at post time. */
export interface PostedConfirmationSettingsDto {
    delayMinutes: number;
    /** Also keep a free ad off the site for `delayMinutes` (publishState `scheduled`). */
    holdAdLive: boolean;
}
/** Admin -> Settings -> Reminders: the automatic seller reminders about Featured (docs/plans/featured-expiry-reminder.md). */
export interface ReminderSettingsDto {
    /** Remind the owner before a Featured period ends. */
    featuredExpiryEnabled: boolean;
    /** Days before the end to remind, e.g. [3, 1]. 1 to 4 values, each 1 to 14. */
    featuredExpiryDays: number[];
    /** Nudge the owner of a non-Featured ad to feature it. */
    followupEnabled: boolean;
    /** Hours after the ad goes live, e.g. [4, 24, 72]. 1 to 5 values, each 1 to 720. */
    followupHours: number[];
    /** Ask the owner how posting the ad went, once per ad (docs/plans/post-ad-experience-feedback.md). */
    feedbackRequestEnabled: boolean;
    /** Hours after the ad goes live to ask, 1 to 168. */
    feedbackRequestHours: number;
}
/** What an owner is shown about demand matching their own inventory — deliberately carries no
 * seeker identity at all. The contact path is the plan's messaging-first flow, not this. */
export interface OwnerRequirementMatchDto {
    id: string;
    searchLabel: string;
    cityName?: string;
    areaName?: string;
    category?: ListingCategory;
    transactionType?: TransactionType;
    minPrice?: number;
    maxPrice?: number;
    bedrooms?: number;
    areaNames: string[];
    bedroomOptions: number[];
    attributes: RequirementAttributes;
    note?: string;
    moveInBy?: string;
    createdAt: string;
}
export interface UpdateMyRequirementInput {
    note?: string;
    moveInBy?: string;
}
/** One step of the refinement questions. Every field is optional so each step saves on its own;
 * `null` clears a value, an absent field leaves it alone. */
export interface RefineRequirementInput {
    category?: ListingCategory | null;
    transactionType?: TransactionType | null;
    /** Only ever set, never cleared. A new city drops the areas unless `areaIds` comes with it. */
    cityId?: string;
    areaIds?: string[];
    bedroomOptions?: number[];
    minPrice?: number | null;
    maxPrice?: number | null;
    minAreaSqft?: number | null;
    maxAreaSqft?: number | null;
    areaUnit?: AreaUnit | null;
    attributes?: RequirementAttributes;
    moveInBy?: string | null;
    note?: string | null;
    /** The seeker reached the review step — stamps `refinedAt`. */
    complete?: boolean;
}
/** Sent once, at the end of the questions, with every answer: the BFF refuses a requirement
 * without a city, 1–5 areas, buy/rent and the property type, and writes `searchLabel` from the
 * answers (the page heading sent here is kept as `originalSearchLabel`). */
export interface CreateRequirementInput {
    /** The visitor's analytics session (web bhavano_sid cookie / mobile's own uuid) — lets the
     * server record a /requirement/success page-view trail entry itself once this requirement is
     * actually saved, mirroring CreateListingInput.sessionId. */
    sessionId?: string;
    searchLabel: string;
    note?: string;
    moveInBy?: string;
    category?: ListingCategory;
    transactionType?: TransactionType;
    /** Required: "a 2 BHK anywhere in India" is not something anyone can act on. A search with no
     * city asks for one on the capture card before it can be saved. */
    cityId: string;
    areaId?: string;
    /** Every area the search named, when it named no more than `MAX_REQUIREMENT_AREAS`. */
    areaIds?: string[];
    minPrice?: number;
    maxPrice?: number;
    bedrooms?: number;
    /** The whole BHK set the search had ticked, rather than just its smallest. */
    bedroomOptions?: number[];
    /** Plot / commercial / storage size, in sqft. */
    minAreaSqft?: number;
    maxAreaSqft?: number;
    areaUnit?: AreaUnit;
    /** Facet filters the search had set (furnishing, sharing, amenities…). */
    attributes?: RequirementAttributes;
    landingPath?: string;
    /** The seeker's answer to "may owners and agents with a match contact you directly?" — asked
     * on the capture card itself, since it is the one thing about a requirement that cannot be
     * inferred from the search. Absent is treated as no. */
    contactConsent?: boolean;
}
/** What a browse page's filters say about a requirement, before the capture card has made sure
 * there is a city — an India-wide page has none. */
export type RequirementCaptureCriteria = Omit<CreateRequirementInput, "searchLabel" | "cityId"> & {
    cityId?: string;
};
/** What the requirement questions hand back at the end — the criteria half of
 * `CreateRequirementInput`; the capture card adds the label, landing path and consent. */
export type RequirementAnswers = Omit<CreateRequirementInput, "searchLabel" | "landingPath" | "contactConsent">;
export interface CreateSavedSearchInput {
    name: string;
    category?: ListingCategory;
    transactionType?: TransactionType;
    cityId?: string;
    /** Up to `MAX_REQUIREMENT_AREAS` existing area ids. Composed with `areaName` below, not replaced
     * by it — picking three areas and then typing a fourth, new one is one alert for all four. */
    areaIds?: string[];
    /** A typed area name not found in the existing list — resolved (case-insensitive match, or
     * created) the same way posting a new ad does, then added to `areaIds` (capped at
     * `MAX_REQUIREMENT_AREAS` in total). */
    areaName?: string;
    minPrice?: number;
    maxPrice?: number;
    /** BHK buckets, 5 = "5+". */
    bedroomOptions?: number[];
}
export type ContactSource = "google_maps" | "scrape" | "manual_upload" | "referral";
export type ContactStatus = "new" | "enriched" | "contacted" | "engaged" | "converted" | "invalid" | "bounced";
export type ConsentState = "none" | "implied" | "explicit" | "opted_out";
export type OutreachChannel = "sms" | "whatsapp" | "email";
export type CampaignStatus = "draft" | "scheduled" | "running" | "paused" | "completed";
export type SendStatus = "queued" | "sent" | "delivered" | "failed" | "suppressed" | "opted_out";
export interface OutreachContactDto {
    id: string;
    name: string;
    phone: string | null;
    phoneE164: string | null;
    email: string | null;
    address: string | null;
    lat: number | null;
    lng: number | null;
    cityId: string | null;
    cityName: string | null;
    areaName: string | null;
    googleRating: number | null;
    googleReviewCount: number | null;
    googleRatingAt: string | null;
    googlePlaceId: string | null;
    businessCategory: string | null;
    /** Google's OPERATIONAL / CLOSED_TEMPORARILY / CLOSED_PERMANENTLY. Null means unknown (a
     * pre-migration row, or a non-Maps source) — treated as "don't block," not "known good." */
    businessStatus: string | null;
    website: string | null;
    /** The exact scrape run this contact came from — see PlacesFetchLog. Null for anything not
     * from get_pg_coworking_leads.py (manual/CSV imports). */
    placesFetchLogId: string | null;
    source: ContactSource;
    sourceRef: string | null;
    status: ContactStatus;
    tags: string[];
    notes: string | null;
    consentState: ConsentState;
    /** Null until the contact has been messaged at least once. */
    lastContactedAt: string | null;
    contactedCount: number;
    /** Set once this prospect signed up — outreach → real-user attribution. */
    userId: string | null;
    createdAt: string;
    /** True only when this contact has a linked-but-unclaimed listing (claimContactId) — i.e. it's
     * actually eligible for POST .../send-claim-verification right now. False both when no listing
     * was ever created against this contact, and when one was but has already been claimed — the
     * admin UI's bulk "send claim verification" action uses this to decide what's selectable. */
    hasClaimableListing: boolean;
    /** True as soon as any listing is linked (claimContactId), claimed or not — the complement of
     * this is what the admin UI's "create listing directly" action (createListingFromContact) is
     * offered for, since Listing.claimContactId is unique: at most one listing per contact ever. */
    hasListing: boolean;
    /** Which channel's claim link was actually clicked — set only once the listing is genuinely
     * claimed (mirrors Listing.claimSource, which is null both before a claim and, rarely, on a
     * claim reached without a ?via= param). This is the one place a notification's *success* is
     * provable today: a claim proves that specific send was delivered and acted on. There's no
     * equivalent "failed" signal — a send that was delivered but ignored and a send that silently
     * failed both just look like "sent, not yet claimed" (contactedCount > 0, this still null). */
    claimedViaChannel: ClaimSource | null;
}
export interface OutreachContactsPage {
    items: OutreachContactDto[];
    total: number;
}
/** One row per Google Places search get_pg_coworking_leads.py has actually run — see
 * PlacesFetchLog in schema.prisma. A log, not a cache: the same (city, area, category) combo can
 * have more than one row if it was ever re-searched with --force. */
export interface PlacesFetchLogEntryDto {
    id: string;
    citySearched: string;
    cityId: string | null;
    areaSearched: string | null;
    areaId: string | null;
    businessCategory: string;
    /** The search term used — "PG accommodation" (category default) or a custom one via
     * get_pg_coworking_leads.py's --query-prefix, e.g. "Gents PG" / "Ladies PG" / "Coliving PG".
     * Stored separately from `query`, which has city/area already baked in. */
    queryPrefix: string;
    query: string;
    resultsFound: number;
    resultsImported: number;
    minRatingFilter: number | null;
    fetchedAt: string;
}
/** Created *before* the actual Text Search runs, specifically so its id exists in time to be
 * threaded onto each contact that search produces (OutreachContact.placesFetchLogId) — counts
 * aren't known yet at this point, hence no resultsFound/resultsImported here; see
 * UpdatePlacesFetchLogCountsInput for the follow-up patch once they are. */
export interface CreatePlacesFetchLogInput {
    citySearched: string;
    cityId?: string;
    areaSearched?: string;
    areaId?: string;
    businessCategory: string;
    queryPrefix: string;
    query: string;
    minRatingFilter?: number;
}
export interface UpdatePlacesFetchLogCountsInput {
    resultsFound: number;
    resultsImported: number;
}
/** One (areaId|null, businessCategory) pair per already-searched combo for a city — what
 * get_pg_coworking_leads.py checks before querying, replacing the old fetched_state.json file.
 * areaSearched/query/counts aren't needed for this check, just "has this combo been done at
 * all" — a lighter response than the full log for a city with a long history. */
export interface FetchedPairDto {
    areaId: string | null;
    businessCategory: string;
    queryPrefix: string;
}
export interface PlacesFetchLogPage {
    items: PlacesFetchLogEntryDto[];
    total: number;
}
/** Audience is a filter, not a frozen list, so a recurring campaign picks up contacts imported
 * after it was created. Every field is optional — an empty filter matches every contact. */
export interface CampaignAudienceFilter {
    cityIds?: string[];
    businessCategories?: string[];
    tags?: string[];
    /** Google rating floor, e.g. 4 — excludes unrated contacts when set. */
    minRating?: number;
    statuses?: ContactStatus[];
}
export interface OutreachCampaignDto {
    id: string;
    name: string;
    channel: OutreachChannel;
    status: CampaignStatus;
    bodyTemplate: string;
    subject: string | null;
    dltTemplateId: string | null;
    audienceFilter: CampaignAudienceFilter;
    cadenceCron: string | null;
    scheduledAt: string | null;
    lastRunAt: string | null;
    maxSendsPerRun: number;
    minDaysBetweenSends: number;
    dryRun: boolean;
    createdAt: string;
    /** Per-status send tallies across every run of this campaign. */
    stats: Record<SendStatus, number>;
}
export interface OutreachCampaignsPage {
    items: OutreachCampaignDto[];
    total: number;
}
export interface CampaignSendDto {
    id: string;
    campaignId: string;
    campaignName: string;
    contactId: string;
    contactName: string;
    channel: OutreachChannel;
    status: SendStatus;
    runKey: string;
    renderedBody: string;
    sentAt: string | null;
    failureReason: string | null;
    createdAt: string;
}
/** One row per channel attempted for a claim-verification send — ListingNotificationLog with
 * kind: "claim_verification", surfaced for the admin contacts page's "History" link (the same
 * link CampaignSend-backed campaign sends already use, extended to show this too — see
 * apps/admin/src/app/outreach/sends/page.tsx). Unlike CampaignSend, there's no separate
 * `failed`/`sent`/`delivered` enum here: `deliveryStatus` starts null (sent, nothing further
 * known) or "failed" (the provider call itself errored, set immediately at write time), and for
 * WhatsApp only, WhatsappWebhookController advances it to "delivered"/"read" as MSG91 reports
 * status — email has no equivalent webhook, so its deliveryStatus never moves past its initial
 * value. */
export interface ClaimVerificationSendDto {
    id: string;
    channel: string;
    sentAt: string;
    providerMessageId: string | null;
    deliveryStatus: string | null;
    deliveryStatusAt: string | null;
}
export interface CampaignSendsPage {
    items: CampaignSendDto[];
    total: number;
}
export interface CreateOutreachContactInput {
    name: string;
    phone?: string;
    email?: string;
    address?: string;
    lat?: number;
    lng?: number;
    cityId?: string;
    areaId?: string;
    googleRating?: number;
    googleReviewCount?: number;
    googlePlaceId?: string;
    businessCategory?: string;
    businessStatus?: string;
    website?: string;
    placesFetchLogId?: string;
    source: ContactSource;
    sourceRef?: string;
    tags?: string[];
    notes?: string;
    consentState?: ConsentState;
    consentSource?: string;
}
export interface ImportOutreachContactsInput {
    source: ContactSource;
    sourceRef?: string;
    contacts: CreateOutreachContactInput[];
}
export interface ImportOutreachContactsResult {
    created: number;
    /** Matched an existing googlePlaceId and were updated in place rather than duplicated. */
    updated: number;
    /** Rejected for having neither a usable phone nor email. */
    skipped: number;
}
export interface CreateOutreachCampaignInput {
    name: string;
    channel: OutreachChannel;
    bodyTemplate: string;
    subject?: string;
    dltTemplateId?: string;
    audienceFilter?: CampaignAudienceFilter;
    cadenceCron?: string;
    scheduledAt?: string;
    maxSendsPerRun?: number;
    minDaysBetweenSends?: number;
    dryRun?: boolean;
}
export type UpdateOutreachCampaignInput = Partial<CreateOutreachCampaignInput> & {
    status?: CampaignStatus;
};
/** What a campaign would send right now, without sending it — powers the admin's pre-flight
 * audience preview. */
export interface CampaignPreviewDto {
    /** Contacts matching the audience filter, before eligibility rules. */
    audienceSize: number;
    /** How many would actually be messaged on the next run (after suppression, opt-out,
     * minDaysBetweenSends and maxSendsPerRun). */
    eligibleCount: number;
    suppressedCount: number;
    recentlyContactedCount: number;
    /** A handful of resolved message bodies, so a bad placeholder is caught before sending. */
    sampleBodies: string[];
}
/** What the other account holds, so a merge prompt can itemise what moves rather than asking
 * for a bare confirmation. See docs/plans/account-linking-phone-and-email.md. */
export interface AccountMergeSummary {
    listings: number;
    activeSubscription: boolean;
    payments: number;
    conversations: number;
    favourites: number;
}
/** Outcome of adding an identifier that turned out to belong to another account.
 * - `linked`   — the identifier was free; nothing else happened.
 * - `merged`   — the other account was empty, so it was merged automatically and announced.
 * - `confirm`  — both accounts hold something; the user must approve before anything moves. */
export type LinkIdentifierResult = {
    status: "linked";
} | {
    status: "merged";
    /** True when the session's own account was the one retired — its listings now live under
     * the surviving id, so the caller must sign in again rather than keep acting as a row that
     * no longer holds anything. Surfaced here rather than resolved in AuthGuard, which is
     * deliberately DB-free and runs on every authenticated request. */
    reauthRequired: boolean;
} | {
    status: "confirm";
    summary: AccountMergeSummary;
};
/** A UI crash a client caught (React error boundary, or — mobile only — a JS exception outside
 * any render boundary) and is reporting to `POST /client-errors`, which logs it through the BFF's
 * pino/Loki pipeline. Public, unauthenticated (a crash can happen before login), so nothing here
 * is trusted: `userId` is the client's own unverified claim, never re-verified server-side. See
 * docs/plans/client-error-reporting-loki-grafana.md. */
export interface ClientErrorInput {
    app: "web" | "admin" | "mobile";
    message: string;
    stack?: string;
    /** React's own field (`ErrorInfo.componentStack`) — absent for an error caught outside a
     * render boundary. */
    componentStack?: string;
    url?: string;
    /** Next.js's own error-boundary correlation id (`error.digest`) — web/admin only. */
    digest?: string;
    userAgent?: string;
    /** Mobile only — `Constants.expoConfig?.version`. */
    appVersion?: string;
    userId?: string;
    /** Set only by a caller proxying through a server (web/admin's Server Actions) — see the BFF's
     * `CreateClientErrorDto.ip` for why. Mobile calls the BFF directly and never sets this. */
    ip?: string;
}
/** "View as user": staff seeing the web site or app exactly as one user does, read-only. See
 * docs/plans/admin-view-as-user.md. */
export type ImpersonationPlatform = "web" | "app";
/** The `code` of the 403 a viewing session gets for anything but a read. */
export declare const IMPERSONATION_READ_ONLY_CODE = "IMPERSONATION_READ_ONLY";
/** Answer to `POST /admin/users/:id/impersonate`: a one-time code, valid ~2 minutes, that the web
 * site or app exchanges for the session. Never the token itself, so nothing long-lived ends up in
 * a URL, browser history or a photo of a QR code. */
export interface StartImpersonationResponse {
    sessionId: string;
    code: string;
    codeExpiresAt: string;
}
/** Answer to `POST /auth/impersonation/exchange`. */
export interface ImpersonationExchangeResponse {
    accessToken: string;
    user: AuthUser;
    sessionId: string;
    /** The staff member viewing, for the banner. */
    adminName: string | null;
    expiresAt: string;
}
/** One row of the admin user page's "Viewed by staff" list. */
export interface ImpersonationSessionDto {
    id: string;
    adminId: string;
    adminName: string | null;
    reason: string;
    platform: ImpersonationPlatform;
    createdAt: string;
    /** Null while the handoff code has not been used. */
    startedAt: string | null;
    expiresAt: string | null;
    endedAt: string | null;
    endedBy: string | null;
    /** Started, not ended, not expired. */
    active: boolean;
}
