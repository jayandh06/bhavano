import {
  DEFAULT_CALLBACK_REQUEST_SETTINGS,
  type CallbackRequestCreatedDto,
  type CallbackRequestDto,
  type CallbackRequestSettingsDto,
} from "@bhavano/types/callbackRequest";
import type { OwnerAlertChannel, OwnerAlertPreferenceDto } from "@bhavano/types/ownerAlerts";
import type { LoginMethodsDto } from "@bhavano/types/loginSettings";
import { DEFAULT_FEATURED_UPSELL_SETTINGS, type FeaturedUpsellSettingsDto } from "@bhavano/types/featuredUpsell";
import { DEFAULT_SEEKER_CONTACT_SETTINGS, type SeekerContactSettingsDto } from "@bhavano/types/seekerContact";
import type { SearchInterpretationDto } from "@bhavano/types/searchInterpretation";
import type { AreaOverviewDto, AreaPriceStats, CityOverviewDto, PublishedAreaOverviewLink } from "@bhavano/types/areaOverview";
import "server-only";
import type { SchoolListsDto } from "@bhavano/types/assignedSchools";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import type { BoostPriceSettings } from "@bhavano/types/boostPricing";
import type { BoostEffectivenessDto } from "@bhavano/types/boostEffectiveness";
import type { PlatformFeeSettings } from "@bhavano/types/platformFeePricing";
import type { CreateListingPublishOrderResponseDto } from "@bhavano/types";
import type { SubscriptionPlanSettings } from "@bhavano/types/subscriptionPricing";
import type { InstantAlertsPriceSettings } from "@bhavano/types/instantAlertsPricing";
import type {
  AiGenerateUsageDto,
  AiWriterAvailabilityDto,
  GenerateListingCopyInput,
  GenerateListingCopyResult,
} from "@bhavano/types/listingCopyAssist";
import type {
  AgentStorefrontDto,
  Area,
  AuthSession,
  ImpersonationExchangeResponse,
  BoostPricingPreviewDto,
  City,
  ClaimSource,
  CreateAssistedListingInput,
  ListingClaimPreviewDto,
  ListingOwnerDto,
  ClientErrorInput,
  ContactRevealBalanceDto,
  ContactRevealSettingsDto,
  PublicLoginNudgeDto,
  ConversationDetailDto,
  ConversationSummaryDto,
  CreateBoostOrderResponseDto,
  CreateContactRevealCreditsOrderResponseDto,
  CreateInstantAlertsOrderResponseDto,
  CreateListingInput,
  CreateRequirementInput,
  CreateSavedSearchInput,
  CreateSubscriptionOrderResponseDto,
  HomeCategoryFilter,
  ListingCardDto,
  ListingCategory,
  ListingDetailDto,
  ListingMetaDto,
  ListingSitemapEntry,
  NearbyListingsDto,
  ListingsPage,
  MessageDto,
  MyReferralsDto,
  PaymentHistoryPage,
  PopularSearchDto,
  ProfileNudgeDto,
  PropertyTypeFilter,
  RevealContactResponseDto,
  SellerAttentionDto,
  RefineRequirementInput,
  RequirementDto,
  ReverseGeocodeResultDto,
  SavedSearchAllowanceDto,
  SavedSearchDto,
  SendFirstMessageResponseDto,
  SubscriptionTier,
  TransactionType,
  UpdateListingInput,
  UpdateMyRequirementInput,
  UpdateProfileInput,
  UserProfileDto,
} from "@bhavano/types";
import type { BoostDurationDays } from "@bhavano/types/boostPricing";
import type { LastListingDetailsDto } from "@bhavano/types/listingReuse";
import type { PurchaseSource } from "@bhavano/types/purchaseSource";
import type { PostFeedbackDto, SavePostFeedbackRequest } from "@bhavano/types/postFeedback";
import type { CreateSupportTicketResponse } from "@bhavano/types/support";
import type { RequirementFeedDto, RequirementFeedSummaryDto } from "@bhavano/types/requirementFeed";
import type { LinkIdentifierResult } from "@bhavano/types";
import { isListingSlotCapErrorBody, ListingSlotCapError } from "@/lib/listingSlotErrors";
import { isDuplicatePhotoErrorBody, DuplicatePhotoError } from "@/lib/duplicatePhotoErrors";
import { cookieName } from "@/lib/cookieNames";
import type { SearchFacts } from "@bhavano/types/searchFacts";
import { visitorIp } from "@/lib/clientIp";

const BFF_URL = process.env.BFF_INTERNAL_URL ?? "http://localhost:4000";

/** Thrown when the BFF rejects a request with 401 — e.g. the accessToken embedded in the
 * NextAuth session has expired (1h TTL) even though NextAuth's own session cookie is still
 * valid. Callers on authed pages/actions should catch this and prompt re-login instead of
 * letting it crash the render. */
export class BffAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BffAuthError";
  }
}

/** Thrown when POST /listings/:id/reveal-contact returns 402 — the caller opens the
 * credit-purchase flow rather than showing this as a plain error banner. See
 * docs/plans/contact-reveal-credits.md. */
export class InsufficientContactRevealCreditsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InsufficientContactRevealCreditsError";
  }
}

/** Thrown when POST /listings/:id/claim returns 409 — someone else already claimed it. Its own
 * type so ClaimListing.tsx can render this as informational ("already taken care of, by someone
 * else") rather than the generic "Couldn't verify this listing" failure copy, which reads as a
 * malfunction for what's actually an expected outcome. */
export class ListingAlreadyClaimedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ListingAlreadyClaimedError";
  }
}

/** The visitor's IP (see `lib/clientIp`). Needed here because every call from this file reaches the BFF over
 * BFF_INTERNAL_URL — a direct container-to-container call that never passes through Caddy — so without this, the BFF
 * would see this app's own container IP for every visitor's request, not the real one. See
 * docs/plans/safely-reactivate-bff-throttling.md. */
async function clientIp(): Promise<string | undefined> {
  return visitorIp((await headers()).get("x-forwarded-for"));
}

async function bffFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const ip = await clientIp();
  const res = await fetch(`${BFF_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(ip ? { "X-Forwarded-For": ip } : undefined),
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    // NestJS error responses are JSON ({ message, statusCode, error }) — surface the plain
    // message when present instead of the raw JSON blob.
    const parsedMessage = (() => {
      try {
        const parsed = JSON.parse(body) as {
          message?: string | string[] | Record<string, unknown>;
          code?: string;
          activeCount?: number;
        };
        const nested =
          parsed.message && typeof parsed.message === "object" && !Array.isArray(parsed.message)
            ? parsed.message
            : parsed;
        if (res.status === 403 && isListingSlotCapErrorBody(nested)) {
          throw new ListingSlotCapError(nested);
        }
        if (res.status === 400 && isDuplicatePhotoErrorBody(nested)) {
          throw new DuplicatePhotoError(nested);
        }
        return Array.isArray(parsed.message) ? parsed.message.join(", ") : typeof parsed.message === "string" ? parsed.message : undefined;
      } catch (error) {
        if (error instanceof ListingSlotCapError || error instanceof DuplicatePhotoError) throw error;
        return undefined;
      }
    })();
    if (res.status === 401) throw new BffAuthError(parsedMessage ?? "Login required");
    if (res.status === 402) throw new InsufficientContactRevealCreditsError(parsedMessage ?? "Insufficient contact reveal credits");
    if (res.status === 409) throw new ListingAlreadyClaimedError(parsedMessage ?? "This listing has already been claimed");
    throw new Error(parsedMessage ?? `BFF request failed (${res.status} ${path}): ${body}`);
  }
  const text = await res.text();
  if (!text) return null as T;
  return JSON.parse(text) as T;
}

/** For BFF endpoints behind AuthGuard — attaches the BFF accessToken carried on the
 * NextAuth session (see src/auth.ts) as a Bearer token. */
export function authedBffFetch<T>(accessToken: string, path: string, init?: RequestInit): Promise<T> {
  return bffFetch<T>(path, { ...init, headers: { Authorization: `Bearer ${accessToken}`, ...init?.headers } });
}

export interface ListingsQuery {
  homeCategory?: HomeCategoryFilter;
  propertyType?: PropertyTypeFilter;
  /** Raw exact-attribute filters — used only by the SEO browse-landing pages, bypasses
   * homeCategory/propertyType tab-grouping entirely. */
  category?: ListingCategory;
  transactionType?: TransactionType;
  cityId?: string;
  areaId?: string;
  /** Multi-select area filter — several areas checked in the browse-page filter (some-but-not-all
   * of the city's areas). Mutually exclusive with `areaId` in practice. */
  areaIds?: string[];
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  /** Multi-select BHK filter — one or more bedroom-count buckets (5 = "5+"), matched as an OR
   * of exact/`gte` clauses server-side. Mutually exclusive with a single-value bucket derived
   * from the SEO path facet in practice (the query param wins when both are present). */
  bedrooms?: number[];
  furnished?: "unfurnished" | "semi" | "furnished";
  /** "Owners only" — listings labelled Owner. */
  postedBy?: "owner";
  /** Amenity keys the listing must all have (`attributes.<key> === "yes"`) — which keys exist
   * depends on the property type, since the config declares them per category. */
  amenities?: string[];
  sharingType?: string;
  condition?: string;
  serviceType?: string;
  /** US filters, each sent as its own parameter. */
  facts?: SearchFacts;
  cursor?: string;
  /** Offset-based page window for numbered `?page=N` pagination (browse pages + homepage) —
   * see docs/plans/seo-distinct-window-pagination.md. Mutually exclusive with `cursor`. */
  offset?: number;
  limit?: number;
  sort?: "auto" | "newest" | "price_asc" | "price_desc" | "popular";
  /** The homepage's own Featured rail, computed and returned in this same request
   * (`ListingsPage.featuredRail`) instead of a separate round-trip — how many of the
   * round-robin'd boosted matches to carve off as the rail; the main grid's own smaller per-page
   * cap reserves past them. See ListListingsDto.featuredRailSize. */
  featuredRailSize?: number;
}

export function fetchListings(query: ListingsQuery, accessToken?: string): Promise<ListingsPage> {
  const params = new URLSearchParams();
  if (query.homeCategory) params.set("homeCategory", query.homeCategory);
  if (query.propertyType) params.set("propertyType", query.propertyType);
  if (query.category) params.set("category", query.category);
  if (query.transactionType) params.set("transactionType", query.transactionType);
  if (query.cityId) params.set("cityId", query.cityId);
  if (query.areaId) params.set("areaId", query.areaId);
  if (query.areaIds && query.areaIds.length > 0) params.set("areaIds", query.areaIds.join(","));
  if (query.q) params.set("q", query.q);
  if (query.minPrice !== undefined) params.set("minPrice", String(query.minPrice));
  if (query.maxPrice !== undefined) params.set("maxPrice", String(query.maxPrice));
  if (query.bedrooms && query.bedrooms.length > 0) params.set("bedrooms", query.bedrooms.join(","));
  if (query.furnished) params.set("furnished", query.furnished);
  if (query.postedBy) params.set("postedBy", query.postedBy);
  if (query.amenities && query.amenities.length > 0) params.set("amenities", query.amenities.join(","));
  if (query.sharingType) params.set("sharingType", query.sharingType);
  if (query.condition) params.set("condition", query.condition);
  if (query.serviceType) params.set("serviceType", query.serviceType);
  for (const [key, value] of Object.entries(query.facts ?? {})) params.set(key, value);
  if (query.cursor) params.set("cursor", query.cursor);
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  if (query.limit) params.set("limit", String(query.limit));
  if (query.sort) params.set("sort", query.sort);
  if (query.featuredRailSize !== undefined) params.set("featuredRailSize", String(query.featuredRailSize));

  const path = `/listings?${params.toString()}`;
  return accessToken
    ? authedBffFetch(accessToken, path, { cache: "no-store" })
    : bffFetch<ListingsPage>(path, { cache: "no-store" });
}

/** Listings around an area. A failure (an older BFF included) just means no nearby block, never a broken page. */
export async function fetchNearbyListings(areaId: string, accessToken?: string): Promise<NearbyListingsDto | null> {
  const path = `/listings/nearby?areaId=${encodeURIComponent(areaId)}`;
  try {
    return await (accessToken
      ? authedBffFetch<NearbyListingsDto>(accessToken, path, { cache: "no-store" })
      : bffFetch<NearbyListingsDto>(path, { next: { revalidate: 600 } }));
  } catch {
    return null;
  }
}

export function fetchListingsSitemap(): Promise<ListingSitemapEntry[]> {
  return bffFetch<ListingSitemapEntry[]>("/listings/sitemap", { cache: "no-store" });
}

/** The same entries the sitemap uses, cached for 10 minutes, for deciding which internal links point at pages that have listings (see linkInventory.ts). */
export async function fetchListingInventory(): Promise<ListingSitemapEntry[]> {
  const entries = await bffFetch<ListingSitemapEntry[]>("/listings/sitemap", { next: { revalidate: 600 } });
  return entries.filter((entry) => !entry.hiddenFromBrowse);
}

export function fetchPopularSearches(cityId?: string): Promise<PopularSearchDto[]> {
  const path = cityId ? `/listings/popular-searches?cityId=${cityId}` : "/listings/popular-searches";
  return bffFetch<PopularSearchDto[]>(path, { cache: "no-store" });
}

export function fetchCities(q?: string, all?: boolean): Promise<City[]> {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (all) params.set("all", "true");
  return bffFetch<City[]>(`/locations/cities?${params.toString()}`, { cache: "no-store" });
}

/** The published overview for an area, or null. Cached for an hour: the text changes only when an
 * admin publishes, and a null (most areas have none) is cached too, so an area without one does
 * not call the BFF on every page view. A BFF failure is treated as "none" rather than breaking the
 * listings page. */
export async function fetchPublishedAreaOverview(areaId: string): Promise<AreaOverviewDto | null> {
  try {
    return await bffFetch<AreaOverviewDto | null>(`/area-overviews/${encodeURIComponent(areaId)}`, {
      next: { revalidate: 3600 },
    });
  } catch {
    return null;
  }
}

/** Live median asking figures for an area, or null if the BFF fails. Cached for an hour. */
export async function fetchAreaPriceStats(areaId: string): Promise<AreaPriceStats | null> {
  try {
    return await bffFetch<AreaPriceStats>(`/area-overviews/${encodeURIComponent(areaId)}/prices`, {
      next: { revalidate: 3600 },
    });
  } catch {
    return null;
  }
}

/** The published overview for a city, or null. Cached for an hour, nulls included, and a BFF failure
 * counts as "none" rather than breaking the page. */
export async function fetchPublishedCityOverview(cityId: string): Promise<CityOverviewDto | null> {
  try {
    return await bffFetch<CityOverviewDto | null>(`/city-overviews/${encodeURIComponent(cityId)}`, {
      next: { revalidate: 3600 },
    });
  } catch {
    return null;
  }
}

/** Areas with a published overview, busiest first, for the homepage's Popular areas links. Empty on
 * any failure or while nothing is published. Cached for an hour. */
export async function fetchPublishedAreaOverviewLinks(limit = 12): Promise<PublishedAreaOverviewLink[]> {
  try {
    return await bffFetch<PublishedAreaOverviewLink[]>(`/area-overviews?limit=${limit}`, { next: { revalidate: 3600 } });
  } catch {
    return [];
  }
}

/** City a deleted auto-created city slug now points at. Null when the slug is a live city or unknown. */
export function fetchCitySlugRedirect(slug: string): Promise<City | null> {
  return bffFetch<City | null>(`/locations/slug-redirect?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
}

/** Real Google-backed reverse geocoding — used both by the posting flow's map pin-picker and
 * by "Auto-detect my current location" in the homepage's city picker. The plain haversine
 * nearest-city version this replaced for the latter, and the automatic IP-based guess built on
 * top of it, were removed; see docs/plans/remove-automatic-ip-city-detection.md. */
export function reverseGeocodeGoogle(lat: number, lng: number): Promise<ReverseGeocodeResultDto> {
  return bffFetch<ReverseGeocodeResultDto>("/locations/reverse-geocode", {
    method: "POST",
    body: JSON.stringify({ lat, lng }),
    cache: "no-store",
  });
}

/** The point a pasted Google Maps link is about; null when it has none. */
export function resolveMapsLink(url: string): Promise<{ point: { lat: number; lng: number } | null }> {
  return bffFetch("/locations/maps-link", { method: "POST", body: JSON.stringify({ url }), cache: "no-store" });
}

/** The school district at a map point and its public schools (US posting forms; docs/plans/us-assigned-schools.md). */
export function fetchSchoolsByLocation(lat: number, lng: number): Promise<SchoolListsDto> {
  return bffFetch<SchoolListsDto>(`/schools/by-location?lat=${lat}&lng=${lng}`, { cache: "no-store" });
}

/** Best-effort — a failed error *report* must never itself surface as a second error, so this
 * swallows its own failure rather than throwing back to the error boundary that called it. See
 * docs/plans/client-error-reporting-loki-grafana.md. */
export async function reportClientError(input: ClientErrorInput): Promise<void> {
  try {
    await bffFetch<null>("/client-errors", {
      method: "POST",
      body: JSON.stringify(input),
      cache: "no-store",
    });
  } catch {
    // Nothing to do — there's no second place to report a failed error report to.
  }
}

/** Phase 0 of docs/plans/property-requirements-demand-side.md — records what a seeker wanted
 * and could not find. The BFF also creates the matching alert when they have one left. */
export function createRequirement(accessToken: string, input: CreateRequirementInput): Promise<RequirementDto> {
  return authedBffFetch(accessToken, "/requirements", { method: "POST", body: JSON.stringify(input) });
}

export function updateMyRequirement(
  accessToken: string,
  id: string,
  input: UpdateMyRequirementInput,
): Promise<RequirementDto> {
  return authedBffFetch(accessToken, `/requirements/mine/${id}`, { method: "PATCH", body: JSON.stringify(input) });
}

export function refineMyRequirement(
  accessToken: string,
  id: string,
  input: RefineRequirementInput,
): Promise<RequirementDto> {
  return authedBffFetch(accessToken, `/requirements/mine/${id}/criteria`, { method: "PATCH", body: JSON.stringify(input) });
}

export function fetchMyRequirement(accessToken: string, id: string): Promise<RequirementDto> {
  return authedBffFetch(accessToken, `/requirements/mine/${id}`, { cache: "no-store" });
}

export function renewMyRequirement(accessToken: string, id: string): Promise<RequirementDto> {
  return authedBffFetch(accessToken, `/requirements/mine/${id}/renew`, { method: "POST" });
}

/** `fulfilled` and `withdrawn` are separate endpoints, not one "close" — which of the two
 * happened is the only measure of whether the feature works. */
export function closeMyRequirement(
  accessToken: string,
  id: string,
  reason: "fulfilled" | "withdrawn",
): Promise<RequirementDto> {
  const path = reason === "fulfilled" ? "fulfilled" : "withdraw";
  return authedBffFetch(accessToken, `/requirements/mine/${id}/${path}`, { method: "POST" });
}

/** The owner/agent Requirements tab. `query` is `encodeRequirementFeedQuery` output with city and
 * area ids, not slugs. */
export function fetchRequirementFeed(accessToken: string, query: Record<string, string>): Promise<RequirementFeedDto> {
  const params = new URLSearchParams(query).toString();
  return authedBffFetch(accessToken, `/requirements/feed${params ? `?${params}` : ""}`, { cache: "no-store" });
}

/** Counts only — public, so it can be cached briefly. */
export function fetchRequirementFeedSummary(cityId?: string): Promise<RequirementFeedSummaryDto> {
  const params = cityId ? `?${new URLSearchParams({ city: cityId }).toString()}` : "";
  return bffFetch<RequirementFeedSummaryDto>(`/requirements/feed/summary${params}`, { next: { revalidate: 300 } });
}

export function fetchMyRequirements(accessToken: string): Promise<RequirementDto[]> {
  return authedBffFetch(accessToken, "/requirements/mine", { cache: "no-store" });
}

export function fetchAreas(cityId: string, q?: string, all?: boolean): Promise<Area[]> {
  const params = new URLSearchParams({ cityId });
  if (q) params.set("q", q);
  if (all) params.set("all", "true");
  return bffFetch<Area[]>(`/locations/areas?${params.toString()}`, { cache: "no-store" });
}

/** `{ [areaId]: activeListings }` for a city, cached for an hour. An empty object on any failure, so
 * a BFF hiccup falls back to the old alphabetical order rather than breaking the page. */
export async function fetchAreaListingCounts(cityId: string): Promise<Record<string, number>> {
  try {
    return await bffFetch<Record<string, number>>(`/locations/area-listing-counts?cityId=${encodeURIComponent(cityId)}`, {
      next: { revalidate: 3600 },
    });
  } catch {
    return {};
  }
}

// Not tied to any one listing — for the Plans page, which describes contact-reveal credits
// without a listing in context. The per-listing reveal flow gets pack size/price inlined on
// ListingCardDto/ListingDetailDto instead (see those types' own doc comments).
export function fetchContactRevealSettings(): Promise<ContactRevealSettingsDto> {
  return bffFetch<ContactRevealSettingsDto>("/listings/contact-reveal-settings", { cache: "no-store" });
}

/** Whether, and how often, to offer Featured to an owner (Admin -> Settings -> Featured prompt). A failed read counts as off. */
export async function fetchFeaturedUpsellSettings(): Promise<FeaturedUpsellSettingsDto> {
  try {
    return await bffFetch<FeaturedUpsellSettingsDto>("/featured-upsell/settings", { next: { revalidate: 60 } });
  } catch {
    return DEFAULT_FEATURED_UPSELL_SETTINGS;
  }
}

/** Whether owners may see interested people's numbers (Admin -> Settings -> Seeker contact). Public and cached briefly; a failed read counts as off. */
export async function fetchSeekerContactSettings(): Promise<SeekerContactSettingsDto> {
  try {
    return await bffFetch<SeekerContactSettingsDto>("/seeker-contact/settings", { next: { revalidate: 60 } });
  } catch {
    return DEFAULT_SEEKER_CONTACT_SETTINGS;
  }
}

/** Which kinds of ad show "Request a callback". A failed read hides the button. */
export async function fetchCallbackRequestSettings(): Promise<CallbackRequestSettingsDto> {
  try {
    return await bffFetch<CallbackRequestSettingsDto>("/callback-requests/settings", { next: { revalidate: 60 } });
  } catch {
    return DEFAULT_CALLBACK_REQUEST_SETTINGS;
  }
}

/** Asks for a callback: sends a code to the number, unless the signed-in person has already verified it. */
export function createCallbackRequest(input: Record<string, unknown>, accessToken?: string): Promise<CallbackRequestCreatedDto> {
  const init = { method: "POST", body: JSON.stringify(input) };
  return accessToken ? authedBffFetch(accessToken, "/callback-requests", init) : bffFetch("/callback-requests", init);
}

export function confirmCallbackRequest(id: string, code: string): Promise<{ confirmed: true }> {
  return bffFetch(`/callback-requests/${encodeURIComponent(id)}/confirm`, { method: "POST", body: JSON.stringify({ code }) });
}

export function fetchCallbackRequests(accessToken: string, listingId: string): Promise<CallbackRequestDto[]> {
  return authedBffFetch(accessToken, `/callback-requests/listing/${encodeURIComponent(listingId)}`, { cache: "no-store" });
}

export function markCallbackContacted(accessToken: string, id: string): Promise<void> {
  return authedBffFetch(accessToken, `/callback-requests/${encodeURIComponent(id)}/contacted`, { method: "POST" });
}

/** Read on every logged-out listing view, so cached briefly; an admin change lands within a minute. */
export function fetchLoginNudgeSettings(): Promise<PublicLoginNudgeDto> {
  return bffFetch<PublicLoginNudgeDto>("/listings/login-nudge-settings", { next: { revalidate: 60 } });
}

/** Share of visitors (0 to 100) who get the redesigned post-ad Details form, set in admin under Settings > Post ad form. Cached briefly, so a
 * change lands within about 30 seconds. If the BFF cannot be reached the answer is 0 (nobody), never a guess that switches the new form on. */
export async function fetchPostFormSettings(): Promise<{ v2Percent: number; guidedPercent?: number; mapMovePercent?: number }> {
  try {
    return await bffFetch<{ v2Percent: number; guidedPercent?: number; mapMovePercent?: number }>("/listings/post-form-settings", { next: { revalidate: 30 } });
  } catch {
    return { v2Percent: 0, guidedPercent: 0 };
  }
}

/** Public — current boost/subscription pricing, admin-editable (see
 * docs/plans/admin-manage-plans-pricing.md). Read live everywhere a price is shown (the boost
 * picker, the Bhavano Plus subscribe button, the plan comparison table) rather than the bundled
 * `DEFAULT_*` constants, so an admin's edit takes effect immediately without a redeploy —
 * checkout (PaymentsService) already re-reads the same rows server-side, this is purely display. */
export function fetchPlanPricing(): Promise<{
  boost: BoostPriceSettings;
  subscription: SubscriptionPlanSettings;
  instantAlerts: InstantAlertsPriceSettings;
  platformFee: PlatformFeeSettings;
  activeDiscountPercent: number | null;
  boostEffectiveness: BoostEffectivenessDto | null;
}> {
  return bffFetch("/plans/pricing", { cache: "no-store" });
}

/** app/[city]/[[...rest]]/page.tsx's page component calls this for the full listing — its
 * generateMetadata calls fetchListingMeta below instead, a separate lean endpoint, not this one.
 * They used to both call this function; an intentional-looking `cache()` wrap was tried to dedupe
 * that but measured no effect (confirmed via both `next dev` and a real `next build` +
 * standalone-server run, so not a dev-only/HMR artifact — generateMetadata and the page component
 * just don't share React's per-request cache scope in this Next.js App Router setup). Left
 * wrapped since it's harmless and correct for genuinely same-render callers elsewhere. */
export const fetchListingById = cache(function fetchListingById(
  id: string,
  accessToken?: string,
): Promise<ListingDetailDto> {
  return accessToken
    ? authedBffFetch(accessToken, `/listings/${id}`, { cache: "no-store" })
    : bffFetch<ListingDetailDto>(`/listings/${id}`, { cache: "no-store" });
});

/** The lean counterpart generateMetadata actually uses — see ListingMetaDto's own doc comment.
 * Doesn't need cache()/accessToken: this endpoint is public/anonymous, nothing it returns is
 * viewer-dependent. Still a real second network call on every listing-page load (that part is
 * the unavoidable Next.js limitation above), just a cheap one instead of the full detail fetch. */
export function fetchListingMeta(id: string): Promise<ListingMetaDto> {
  return bffFetch<ListingMetaDto>(`/listings/${id}/meta`, { cache: "no-store" });
}

// TEMP(auth-gate): posting is open without login for now — see CreateListingInput/BFF for the anonymous-owner fallback.
export function createListing(input: CreateListingInput, accessToken?: string): Promise<ListingDetailDto> {
  const init = { method: "POST", body: JSON.stringify(input) };
  return accessToken ? authedBffFetch(accessToken, "/listings", init) : bffFetch<ListingDetailDto>("/listings", init);
}

/** The seller reached the Preview step: save the ad, hidden, until they post it. A server without this route answers 404. */
export function savePreviewListing(input: CreateListingInput, accessToken: string): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, "/listings/preview", { method: "POST", body: JSON.stringify(input) });
}

/** The seller has no photos ready: save the ad, hidden, and send them a link to add them. A server without this route answers 404. */
export function saveListingForPhotosLater(input: CreateListingInput, accessToken: string): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, "/listings/photos-later", { method: "POST", body: JSON.stringify(input) });
}

/** The wizard reached the live screen: send the held-back "your ad is posted" message now. */
export function releasePostedConfirmation(accessToken: string, listingId: string): Promise<{ success: true }> {
  return authedBffFetch(accessToken, `/listings/${listingId}/posted-confirmation`, { method: "POST" });
}

export function fetchMyListings(accessToken: string): Promise<ListingDetailDto[]> {
  return authedBffFetch(accessToken, "/users/me/listings", { cache: "no-store" });
}

/** Always authenticated, unlike createListing above — the BFF endpoint requires AuthGuard (a
 * real LLM/Places cost needs a real rate-limited user, not an anonymous caller). See
 * docs/plans/ai-listing-copy-assist.md. */
export function generateListingCopy(
  input: GenerateListingCopyInput,
  accessToken: string,
): Promise<GenerateListingCopyResult> {
  return authedBffFetch(accessToken, "/ai/listing-copy", { method: "POST", body: JSON.stringify(input) });
}

/** Public: whether this server has an AI writer at all. */
export function fetchAiWriterAvailability(): Promise<AiWriterAvailabilityDto> {
  return bffFetch<AiWriterAvailabilityDto>("/ai/listing-copy/availability", { cache: "no-store" });
}

/** Backs the wizard's "N left today" label — a plain read, never records a hit itself. */
export function fetchAiGenerateUsage(accessToken: string): Promise<AiGenerateUsageDto> {
  return authedBffFetch(accessToken, "/ai/listing-copy/usage", { cache: "no-store" });
}

export function fetchSellerAttention(accessToken: string): Promise<SellerAttentionDto> {
  return authedBffFetch(accessToken, "/users/me/seller-attention", { cache: "no-store" });
}

export function fetchMyListing(accessToken: string, listingId: string): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/users/me/listings/${listingId}`, { cache: "no-store" });
}

/** The on/off switches only; the stored order is kept. See docs/plans/owner-channel-off-switches.md. */
export function saveAlertOffChannels(accessToken: string, offChannels: OwnerAlertChannel[]): Promise<OwnerAlertPreferenceDto> {
  return authedBffFetch(accessToken, "/users/me/alert-preferences", { method: "PUT", body: JSON.stringify({ offChannels }) });
}

export function fetchContactRevealBalance(accessToken: string): Promise<ContactRevealBalanceDto> {
  return authedBffFetch(accessToken, "/users/me/contact-reveal-credits", { cache: "no-store" });
}

export function fetchPaymentHistory(accessToken: string, cursor?: string): Promise<PaymentHistoryPage> {
  const params = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  return authedBffFetch(accessToken, `/users/me/payments${params}`, { cache: "no-store" });
}

export function fetchLastListingDetails(accessToken: string, category: string): Promise<LastListingDetailsDto | null> {
  return authedBffFetch(accessToken, `/users/me/listings/last-details?category=${encodeURIComponent(category)}`, { cache: "no-store" });
}

export function updateListing(accessToken: string, listingId: string, input: UpdateListingInput): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/listings/${listingId}`, { method: "PATCH", body: JSON.stringify(input) });
}

// Owner-facing photo controls — see docs/plans/listing-photo-cover-and-owner-controls.md. Same
// endpoints as the admin panel's rotate/set-cover, just without the AdminGuard: ListingsController
// checks the caller actually owns the listing instead.
export function rotateOwnListingPhoto(
  accessToken: string,
  listingId: string,
  photoNo: number,
  turns: number,
): Promise<{ rotation: number }> {
  return authedBffFetch(accessToken, `/listings/${listingId}/photos/${photoNo}/rotate`, {
    method: "POST",
    body: JSON.stringify({ turns }),
  });
}

export function setOwnListingCoverPhoto(
  accessToken: string,
  listingId: string,
  photoNo: number,
): Promise<{ displayOrder: number }> {
  return authedBffFetch(accessToken, `/listings/${listingId}/photos/${photoNo}/set-cover`, { method: "POST" });
}

/** The server looked at the photo and will not take it, so sending the same file again cannot help. */
export class PhotoRefusedError extends Error {}

/** A 4xx carries a message written for the person (a damaged or unsupported photo), so show that rather than the raw status line;
 * anything else keeps the detail, behind a "BFF … failed" prefix the screens swap for plain wording. */
function uploadError(action: "upload" | "add photo", status: number, body: string): Error {
  if (status >= 400 && status < 500) {
    try {
      const parsed = JSON.parse(body) as { message?: string | string[] };
      const message = Array.isArray(parsed.message) ? parsed.message.join(", ") : parsed.message;
      if (message) return status === 400 || status === 413 ? new PhotoRefusedError(message) : new Error(message);
    } catch {
      // Not JSON (a proxy's error page): fall through.
    }
  }
  return new Error(`BFF ${action} failed (${status}): ${body}`);
}

/** Not routed through bffFetch/authedBffFetch — same reason as uploadPhoto below: those force a
 * JSON Content-Type, which would strip the multipart boundary fetch generates for a FormData
 * body. Photos are capped at 4MB, well under a Server Action's 12MB body limit, so this stays on
 * the Server Action path (unlike video's addVideoToListing, which has to bypass it via direct
 * XHR — see lib/videoUpload.ts). */
export async function addOwnListingPhoto(
  formData: FormData,
  accessToken: string,
  listingId: string,
): Promise<ListingDetailDto> {
  const res = await fetch(`${BFF_URL}/listings/${listingId}/photos`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: formData,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw uploadError("add photo", res.status, body);
  }
  return res.json() as Promise<ListingDetailDto>;
}

export function deleteOwnListingPhoto(accessToken: string, listingId: string, photoNo: number): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/listings/${listingId}/photos/${photoNo}`, { method: "DELETE" });
}

export function renewListing(accessToken: string, listingId: string): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/listings/${listingId}/renew`, { method: "PATCH" });
}

/** Transfers a bulk-imported listing to the logged-in caller, if their verified phone matches
 * the one on file for that business. Throws (400) if the listing isn't claimable or was already
 * claimed, or (403) if the phone doesn't match. See ListingsService.claimListing. `source`
 * (email/whatsapp) records which outreach channel's link was actually clicked — see
 * Listing.claimSource. */
export function claimListing(
  accessToken: string,
  listingId: string,
  source?: ClaimSource,
): Promise<ListingDetailDto> {
  const params = source ? `?via=${source}` : "";
  return authedBffFetch(accessToken, `/listings/${listingId}/claim${params}`, { method: "POST" });
}

/** Null when the listing doesn't exist or can't be claimed. */
export async function fetchListingClaimPreview(listingId: string): Promise<ListingClaimPreviewDto | null> {
  try {
    return await bffFetch<ListingClaimPreviewDto>(`/listings/${encodeURIComponent(listingId)}/claim-preview`, {
      cache: "no-store",
    });
  } catch {
    return null;
  }
}

/** Admin only — see docs/plans/admin-assisted-posting.md. */
export function createAssistedListing(
  input: CreateAssistedListingInput,
  accessToken: string,
): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, "/admin/listings/assisted", { method: "POST", body: JSON.stringify(input) });
}

export function searchUsersAsAdmin(accessToken: string, q: string): Promise<ListingOwnerDto[]> {
  return authedBffFetch(accessToken, `/admin/users/search?q=${encodeURIComponent(q)}&limit=8`, { cache: "no-store" });
}

/** Unlike adding a video (which uploads a file and so must bypass Server Actions' 1MB body limit
 * — see lib/videoUpload.ts), deleting one carries no body and can go through the normal
 * server-action path like any other mutation here. */
export function deleteListingVideo(accessToken: string, listingId: string, videoId: string): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/listings/${listingId}/videos/${videoId}`, { method: "DELETE" });
}

export async function uploadPhoto(formData: FormData, accessToken: string): Promise<{ hash: string; ext: string }> {
  // Not routed through bffFetch/authedBffFetch — those force a JSON Content-Type, which would
  // strip the multipart boundary fetch otherwise auto-generates for a FormData body.
  const res = await fetch(`${BFF_URL}/uploads`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: formData,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw uploadError("upload", res.status, body);
  }
  return res.json() as Promise<{ hash: string; ext: string }>;
}

/** Not routed through bffFetch — that forces a JSON Content-Type, which would strip the
 * multipart boundary fetch generates for a FormData body (same reason as uploadPhoto above).
 * Unauthenticated by design: the contact form has to work for someone who can't log in. */
export async function submitSupportTicket(formData: FormData): Promise<CreateSupportTicketResponse> {
  const res = await fetch(`${BFF_URL}/support/tickets`, { method: "POST", body: formData });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const message = (() => {
      try {
        const parsed = JSON.parse(body) as { message?: string | string[] };
        return Array.isArray(parsed.message) ? parsed.message.join(", ") : parsed.message;
      } catch {
        return undefined;
      }
    })();
    throw new Error(message ?? `Support ticket submission failed (${res.status})`);
  }
  return res.json() as Promise<CreateSupportTicketResponse>;
}

export function requestEmailCode(accessToken: string, email: string): Promise<{ success: true }> {
  return authedBffFetch(accessToken, "/users/me/email/request-code", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function verifyEmail(accessToken: string, email: string, code: string): Promise<LinkIdentifierResult> {
  return authedBffFetch(accessToken, "/users/me/email/verify", {
    method: "POST",
    body: JSON.stringify({ email, code }),
  });
}

export type OtpChannel = "whatsapp" | "sms";

/** `channel` omitted lets the server choose (WhatsApp first, SMS if that fails); the response says
 * which one the code actually went out on, so the screen can tell the user where to look. */
export function sendOtp(phone: string, channel?: OtpChannel): Promise<{ success: true; channel: OtpChannel }> {
  return bffFetch("/auth/otp/send", { method: "POST", body: JSON.stringify({ phone, channel }) });
}

/** The city to pre-select in the profile city step, guessed from this person's visit IPs. */
export function fetchSuggestedCity(accessToken: string): Promise<{ city: City | null }> {
  return authedBffFetch(accessToken, "/users/me/suggested-city", { cache: "no-store" });
}

export function fetchProfileNudge(accessToken: string): Promise<ProfileNudgeDto> {
  return authedBffFetch(accessToken, "/users/me/profile-nudge", { cache: "no-store" });
}

export function snoozeProfileNudge(accessToken: string): Promise<{ success: true }> {
  return authedBffFetch(accessToken, "/users/me/profile-nudge/snooze", { method: "POST" });
}

const ACQUISITION_COOKIE = cookieName("bhavano_acq");
const SESSION_COOKIE = cookieName("bhavano_sid");
/** Mirrors ViewTracker.tsx's `bhavano.viewerKey` localStorage value into a cookie of the same
 * name, set client-side (see ViewTracker.tsx) rather than by middleware.ts. Reading it here is
 * what lets a Google sign-in link pre-signup ListingView rows to the new account — the OAuth
 * redirect round trip has no client-JS moment to hand this value to the `jwt()` callback the way
 * a plain client → server-action call could, so unlike sessionId (already a cookie from the
 * start) this one has to be promoted into a cookie deliberately, purely to survive that redirect. */
const VIEWER_KEY_COOKIE = cookieName("bhavano_vk");
/** middleware.ts's latest-wins referral cookie — see getVisitContext below and
 * docs/plans/bhavano-referral-program-implementation.md's Phase 1. */
const REFERRAL_COOKIE = cookieName("bhavano_ref");

export interface VisitContext {
  acquisitionSource?: string;
  acquisitionMedium?: string;
  acquisitionCampaign?: string;
  acquisitionGclid?: string;
  acquisitionFbclid?: string;
  acquisitionFbp?: string;
  acquisitionCampaignId?: string;
  acquisitionAdGroupId?: string;
  acquisitionAdId?: string;
  sessionId?: string;
  viewerKey?: string;
  referralCode?: string;
}

/** Reads the cookies middleware.ts (and, for the viewer key, ViewTracker.tsx) sets on a visitor's
 * first request/first view — the permanent first-touch acquisition source (UTM params, external
 * referrer hostname, or "direct"), the current session id, the persistent anonymous device key,
 * and the referral code from a shared link, if any — and forwards all of it on signup so
 * AuthService can persist the acquisition source onto the new User row, link the session's
 * Visit/ListingView rows to it, and attribute the signup to a referrer. A missing/malformed
 * cookie just means no attribution/linking is available — never blocks login.
 *
 * Exported so auth.ts's Credentials providers' `authorize()` never has to call this themselves:
 * `authorize()` runs inside NextAuth's own in-process `Auth()` call (see next-auth's
 * lib/actions.js `signIn()`), not a plain Next.js Route Handler/Server Action request, and
 * `next/headers`'s `cookies()` has shown itself unreliable called from in there — phone-OTP
 * logins consistently came back with no `sessionId` even though verifyOtpAction's own browser
 * request plainly carried the cookie. The fix is to call this once, from verifyOtpAction/
 * signInWithGoogleOneTapAction (both genuine Server Actions, where cookies() is unambiguously
 * correct), and thread the resolved values through `signIn()`'s credentials as plain strings —
 * see `authorize()` in auth.ts, which now builds its VisitContext from `credentials` instead of
 * calling this function (or `cookies()`) itself. The real Google OAuth redirect flow is unaffected
 * and still calls this directly from the `jwt()` callback, which *is* a genuine Route Handler
 * request. */
export async function getVisitContext(): Promise<VisitContext> {
  const jar = await cookies();
  const sessionId = jar.get(SESSION_COOKIE)?.value;
  const viewerKey = jar.get(VIEWER_KEY_COOKIE)?.value;
  const referralCode = jar.get(REFERRAL_COOKIE)?.value;
  // The Meta Pixel's own browser id, when the Pixel has run (Meta Conversions API matching).
  const acquisitionFbp = jar.get("_fbp")?.value;

  const raw = jar.get(ACQUISITION_COOKIE)?.value;
  if (!raw) return { sessionId, viewerKey, referralCode, acquisitionFbp };
  try {
    const parsed = JSON.parse(raw) as {
      source?: string;
      medium?: string;
      campaign?: string;
      gclid?: string;
      fbclid?: string;
      campaignId?: string;
      adGroupId?: string;
      adId?: string;
    };
    return {
      acquisitionSource: parsed.source,
      acquisitionMedium: parsed.medium,
      acquisitionCampaign: parsed.campaign,
      acquisitionGclid: parsed.gclid,
      acquisitionFbclid: parsed.fbclid,
      acquisitionFbp,
      acquisitionCampaignId: parsed.campaignId,
      acquisitionAdGroupId: parsed.adGroupId,
      acquisitionAdId: parsed.adId,
      sessionId,
      viewerKey,
      referralCode,
    };
  } catch {
    return { sessionId, viewerKey, referralCode, acquisitionFbp };
  }
}

/** `visit`, when given, is used as-is instead of re-reading cookies — see getVisitContext's own
 * doc comment for why auth.ts's phone-otp authorize() always passes one explicitly now. */
export async function verifyOtp(phone: string, code: string, visit?: VisitContext): Promise<AuthSession> {
  return bffFetch("/auth/otp/verify", {
    method: "POST",
    body: JSON.stringify({ phone, code, ...(visit ?? (await getVisitContext())) }),
  });
}

/** `visit`, when given, is used as-is instead of re-reading cookies — passed explicitly by the
 * google-one-tap Credentials provider's authorize(), same reasoning as verifyOtp's own `visit`
 * param. Omitted by the real Google OAuth redirect's jwt() callback, which still re-reads cookies
 * itself since that call site is a genuine Route Handler request, not an authorize() callback. */
export async function loginWithGoogle(idToken: string, visit?: VisitContext): Promise<AuthSession> {
  let resolved: VisitContext = visit ?? {};
  if (!visit) {
    try {
      resolved = await getVisitContext();
    } catch {
      // Best-effort — OAuth callback should still mint a BFF session without attribution cookies.
    }
  }
  return bffFetch("/auth/google", {
    method: "POST",
    body: JSON.stringify({ idToken, ...resolved }),
  });
}

/** Links a verified phone number to the currently logged-in user (e.g. a Google-login user
 * completing their profile) — distinct from verifyOtp(), which logs in/signs up by phone. */
export function linkPhone(accessToken: string, phone: string, code: string): Promise<LinkIdentifierResult> {
  return authedBffFetch(accessToken, "/auth/otp/link", { method: "POST", body: JSON.stringify({ phone, code }) });
}

/** A fresh BFF token for a still-valid one (see docs/plans/more-login-conversion.md). */
export function refreshSession(accessToken: string): Promise<AuthSession> {
  return authedBffFetch(accessToken, "/auth/refresh", { method: "POST" });
}

/** "View as user": swaps the one-time code from the admin site for a read-only session as that
 * user. See docs/plans/admin-view-as-user.md. */
export function exchangeImpersonation(code: string): Promise<ImpersonationExchangeResponse> {
  return bffFetch("/auth/impersonation/exchange", { method: "POST", body: JSON.stringify({ code }) });
}

/** "End" in the viewing banner. */
export function endImpersonation(accessToken: string): Promise<{ success: true }> {
  return authedBffFetch(accessToken, "/auth/impersonation/end", { method: "POST" });
}

/** No server-side session to end — this only exists so the BFF gets a logout signal to log
 * (see docs/plans/bff-loki-grafana-logging.md), since NextAuth's own signOut() never calls the
 * BFF on its own. */
export function logout(accessToken: string): Promise<{ success: true }> {
  return authedBffFetch(accessToken, "/auth/logout", { method: "POST" });
}

/** Creates a Razorpay order for boosting a listing — the boost itself only activates once the
 * BFF's webhook confirms payment, not from this call alone. See
 * docs/plans/monetization-boosted-listings-premium-tiers.md. */
export function createBoostOrder(
  accessToken: string,
  listingId: string,
  boostDays: BoostDurationDays,
  discountCode?: string,
  includeInstantAlerts?: boolean,
  source?: PurchaseSource,
  useReferralCredit?: boolean,
): Promise<CreateBoostOrderResponseDto> {
  return authedBffFetch(accessToken, "/payments/orders", {
    method: "POST",
    body: JSON.stringify({ listingId, boostDays, discountCode, includeInstantAlerts, source, useReferralCredit }),
  });
}

/** What the owner already told us about posting this listing, or null. See docs/plans/post-ad-experience-feedback.md. */
export function fetchMyPostFeedback(accessToken: string, listingId: string): Promise<PostFeedbackDto | null> {
  return authedBffFetch(accessToken, `/feedback/post/${encodeURIComponent(listingId)}`, { cache: "no-store" });
}

/** Creates or updates the one feedback row for a listing; fields left out stay as they were. */
export function savePostFeedback(accessToken: string, body: SavePostFeedbackRequest): Promise<PostFeedbackDto> {
  return authedBffFetch(accessToken, "/feedback/post", {
    method: "POST",
    headers: { "x-client": "web" },
    body: JSON.stringify(body),
  });
}

/** The Referrals page — code, free boosts, and who joined. See ReferralsService.getMine. */
export function fetchMyReferrals(accessToken: string): Promise<MyReferralsDto> {
  return authedBffFetch(accessToken, "/referrals/me", { cache: "no-store" });
}

export function createListingPublishOrder(
  accessToken: string,
  listingId: string,
  boostDays?: BoostDurationDays,
  includeInstantAlerts?: boolean,
  discountCode?: string,
): Promise<CreateListingPublishOrderResponseDto> {
  return authedBffFetch(accessToken, "/payments/listing-publish-order", {
    method: "POST",
    body: JSON.stringify({ listingId, boostDays, includeInstantAlerts, discountCode }),
  });
}

/** The Review step's "Post without Featured" fallback after a cancelled publish checkout — see
 * PaymentsService.cancelListingPublishCheckout. */
export function cancelListingPublishCheckout(
  accessToken: string,
  listingId: string,
): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/payments/listing-publish-order/${listingId}/cancel`, {
    method: "POST",
  });
}

/** Live pricing for the post-ad success screen's Boost/Instant Alerts picker — see
 * PaymentsService.previewBoostPricing. */
export function previewBoostPricing(
  accessToken: string,
  category: ListingCategory,
  discountCode?: string,
  listingId?: string,
): Promise<BoostPricingPreviewDto> {
  const params = new URLSearchParams({ category });
  if (discountCode) params.set("discountCode", discountCode);
  if (listingId) params.set("listingId", listingId);
  return authedBffFetch(accessToken, `/payments/boost-pricing-preview?${params.toString()}`, { cache: "no-store" });
}

/** Same pattern as createBoostOrder, minus the duration — Instant Alerts is a flat fee. */
export function createInstantAlertsOrder(
  accessToken: string,
  listingId: string,
  discountCode?: string,
): Promise<CreateInstantAlertsOrderResponseDto> {
  return authedBffFetch(accessToken, "/payments/instant-alerts", {
    method: "POST",
    body: JSON.stringify(discountCode ? { listingId, discountCode } : { listingId }),
  });
}

/** Same pattern as createBoostOrder — buyerPremium ("Bhavano Plus") and agentPro
 * ("Agent/Broker Pro") both activate via the webhook, not from this call alone. */
export function createSubscriptionOrder(
  accessToken: string,
  tier: SubscriptionTier,
  months: number,
  agentProUnits?: number,
): Promise<CreateSubscriptionOrderResponseDto> {
  return authedBffFetch(accessToken, "/payments/subscriptions", {
    method: "POST",
    body: JSON.stringify({ tier, months, ...(agentProUnits !== undefined ? { agentProUnits } : {}) }),
  });
}

/** Same pattern as createBoostOrder — activates via the webhook, not from this call alone. See
 * docs/plans/contact-reveal-credits.md. */
export function createContactRevealCreditsOrder(
  accessToken: string,
  discountCode?: string,
): Promise<CreateContactRevealCreditsOrderResponseDto> {
  return authedBffFetch(accessToken, "/payments/contact-reveal-credits", {
    method: "POST",
    body: JSON.stringify(discountCode ? { discountCode } : {}),
  });
}

/** Public — no accessToken, anyone can view an agent's storefront. */
export function fetchAgentStorefront(userId: string): Promise<AgentStorefrontDto> {
  return bffFetch<AgentStorefrontDto>(`/agents/${userId}`, { cache: "no-store" });
}

export function fetchSavedSearches(accessToken: string): Promise<SavedSearchDto[]> {
  return authedBffFetch(accessToken, "/saved-searches", { cache: "no-store" });
}

/** Whether this user can create another saved search right now (a free slot or active Plus), and
 * which bucket it would come from — see SavedSearchesService.alertAllowance. The /saved-searches
 * page calls this before deciding whether to show the create form or the upgrade prompt. */
export function fetchSavedSearchAllowance(accessToken: string): Promise<SavedSearchAllowanceDto> {
  return authedBffFetch(accessToken, "/saved-searches/allowance", { cache: "no-store" });
}

export function createSavedSearch(accessToken: string, input: CreateSavedSearchInput): Promise<SavedSearchDto> {
  return authedBffFetch(accessToken, "/saved-searches", { method: "POST", body: JSON.stringify(input) });
}

export function deleteSavedSearch(accessToken: string, id: string): Promise<void> {
  return authedBffFetch(accessToken, `/saved-searches/${id}`, { method: "DELETE" });
}

export function recordView(listingId: string, viewerKey: string, accessToken?: string): Promise<{ viewCount: number }> {
  const path = `/listings/${listingId}/view`;
  const init = { method: "POST", body: JSON.stringify({ viewerKey }) };
  return accessToken ? authedBffFetch(accessToken, path, init) : bffFetch(path, init);
}

export function toggleFavourite(
  accessToken: string,
  listingId: string,
): Promise<{ favourited: boolean; likeCount: number }> {
  return authedBffFetch(accessToken, `/listings/${listingId}/favourite`, { method: "POST" });
}

/** Saves the listings a visitor saved on this device before logging in. */
export function importFavourites(accessToken: string, listingIds: string[]): Promise<{ saved: number }> {
  return authedBffFetch(accessToken, "/listings/favourites/import", {
    method: "POST",
    body: JSON.stringify({ listingIds }),
  });
}

export function recordListingInterest(
  accessToken: string,
  listingId: string,
): Promise<import("@bhavano/types").RecordListingInterestResponseDto> {
  return authedBffFetch(accessToken, `/listings/${listingId}/interest`, { method: "POST" });
}

/** The referrer tapping a Share button (ShareButton/OwnerWhatsAppShare/ReferralInviteActions) —
 * see ReferralsService.recordShareTap. Fire-and-forget from the caller's own Server Action. */
export function recordShareTap(
  accessToken: string,
  sessionId: string,
  listingId?: string,
  channel?: "whatsapp" | "copy" | "share_sheet" | "email" | "facebook",
): Promise<{ success: true }> {
  return authedBffFetch(accessToken, "/referrals/share-tap", {
    method: "POST",
    body: JSON.stringify({ sessionId, listingId, channel }),
  });
}

export function fetchListingInterests(
  accessToken: string,
  listingId: string,
): Promise<import("@bhavano/types").ListingInterestPage> {
  return authedBffFetch(accessToken, `/listings/${listingId}/interests`, { cache: "no-store" });
}

export function openInterestConversation(
  accessToken: string,
  listingId: string,
  userId: string,
): Promise<{ conversationId: string }> {
  return authedBffFetch(accessToken, `/listings/${listingId}/interests/${userId}/conversation`, {
    method: "POST",
  });
}

export function fetchFavourites(accessToken: string): Promise<ListingCardDto[]> {
  return authedBffFetch(accessToken, "/users/me/favourites", { cache: "no-store" });
}

export function fetchProfile(accessToken: string): Promise<UserProfileDto> {
  return authedBffFetch(accessToken, "/users/me", { cache: "no-store" });
}

/** What the login screens may offer (Admin -> Settings -> Login methods). A failed lookup counts as "all": the server enforces the setting either way. */
export async function fetchLoginMethods(): Promise<LoginMethodsDto> {
  try {
    return await bffFetch<LoginMethodsDto>("/auth/login-methods", { next: { revalidate: 30 } });
  } catch {
    return { emailLogin: "all", phoneRequirement: "off" };
  }
}

export function fetchAlertPreferences(accessToken: string): Promise<OwnerAlertPreferenceDto> {
  return authedBffFetch(accessToken, "/users/me/alert-preferences", { cache: "no-store" });
}

export function fetchContactShare(accessToken: string): Promise<import("@bhavano/types/seekerContact").ContactSharePreferenceDto> {
  return authedBffFetch(accessToken, "/users/me/contact-share", { cache: "no-store" });
}

export function saveContactShare(accessToken: string, sharing: boolean): Promise<import("@bhavano/types/seekerContact").ContactSharePreferenceDto> {
  return authedBffFetch(accessToken, "/users/me/contact-share", { method: "PUT", body: JSON.stringify({ sharing }) });
}

export function unlockLeadContact(
  accessToken: string,
  listingId: string,
  seekerId: string,
): Promise<import("@bhavano/types/seekerContact").UnlockLeadContactResponseDto> {
  return authedBffFetch(accessToken, `/listings/${listingId}/interests/${seekerId}/reveal-contact`, { method: "POST" });
}

export function saveAlertPreferences(accessToken: string, channels: OwnerAlertChannel[]): Promise<OwnerAlertPreferenceDto> {
  return authedBffFetch(accessToken, "/users/me/alert-preferences", { method: "PUT", body: JSON.stringify({ channels }) });
}

export function updateProfile(accessToken: string, input: UpdateProfileInput): Promise<UserProfileDto> {
  return authedBffFetch(accessToken, "/users/me", { method: "PATCH", body: JSON.stringify(input) });
}

/** Starts a conversation and sends its first message atomically — see
 * docs/plans/message-delete-and-lazy-conversation-creation.md. Replies on an existing
 * conversation still use sendMessage below. */
export function sendFirstMessage(
  accessToken: string,
  listingId: string,
  body: string,
): Promise<SendFirstMessageResponseDto> {
  return authedBffFetch(accessToken, "/conversations/messages", {
    method: "POST",
    body: JSON.stringify({ listingId, body }),
  });
}

/** Spends a free reveal or a credit (whichever applies) and permanently unlocks this listing's
 * owner contact for this user. Throws (status 402) when neither is available — the caller opens
 * the credit-purchase flow in that case. See docs/plans/contact-reveal-credits.md. */
export function revealContact(accessToken: string, listingId: string): Promise<RevealContactResponseDto> {
  return authedBffFetch(accessToken, `/listings/${listingId}/reveal-contact`, { method: "POST" });
}

export function fetchConversations(accessToken: string): Promise<ConversationSummaryDto[]> {
  return authedBffFetch(accessToken, "/conversations", { cache: "no-store" });
}

export function fetchConversation(accessToken: string, conversationId: string): Promise<ConversationDetailDto> {
  return authedBffFetch(accessToken, `/conversations/${conversationId}`, { cache: "no-store" });
}

export function fetchMessages(accessToken: string, conversationId: string): Promise<MessageDto[]> {
  return authedBffFetch(accessToken, `/conversations/${conversationId}/messages`, { cache: "no-store" });
}

export function sendMessage(accessToken: string, conversationId: string, body: string): Promise<MessageDto> {
  return authedBffFetch(accessToken, `/conversations/${conversationId}/messages`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });
}

export function deleteMessage(accessToken: string, messageId: string): Promise<MessageDto> {
  return authedBffFetch(accessToken, `/messages/${messageId}`, { method: "DELETE" });
}

export function markConversationRead(accessToken: string, conversationId: string): Promise<void> {
  return authedBffFetch(accessToken, `/conversations/${conversationId}/read`, { method: "POST" });
}

/** Blocks whoever the other participant in this conversation is — the server resolves that from
 * the conversation itself, never from a raw id this client has to know. Same endpoint mobile's
 * bffClient.ts already calls; see MessagingService.blockOtherParticipant's own doc comment. */
export function blockConversationUser(accessToken: string, conversationId: string): Promise<void> {
  return authedBffFetch(accessToken, `/conversations/${conversationId}/block`, { method: "POST" });
}

export function unblockConversationUser(accessToken: string, conversationId: string): Promise<void> {
  return authedBffFetch(accessToken, `/conversations/${conversationId}/block`, { method: "DELETE" });
}

/** Total unread messages across all of the caller's conversations — the number on the Messages
 * count badge in the header. */
export function fetchUnreadCount(accessToken: string): Promise<{ count: number }> {
  return authedBffFetch(accessToken, "/conversations/unread-count", { cache: "no-store" });
}

/** Executes a merge the user approved. `code` is the same one proven when the server answered
 * `confirm` — that request deliberately left the challenge valid. */
export function confirmAccountMerge(
  accessToken: string,
  identifier: { phone?: string; email?: string; code: string },
): Promise<{ success: true }> {
  return authedBffFetch(accessToken, "/users/me/merge/confirm", {
    method: "POST",
    body: JSON.stringify(identifier),
  });
}

/** Deletes the caller's own account. Irreversible: the identifiers are released and every
 * identifying field cleared, so there is no undo from the client side. */
export function deleteAccount(
  accessToken: string,
  identifier: { phone?: string; email?: string; code: string },
): Promise<{ success: true }> {
  return authedBffFetch(accessToken, "/users/me", {
    method: "DELETE",
    body: JSON.stringify(identifier),
  });
}

/** AI second pass for the search bar (docs/plans/ai-sentence-search.md). Never throws and never blocks a
 * search: any failure, a missing AI key, a cap or a throttle all come back as null, and the caller
 * carries on with its own rule-based reading. */
export async function interpretSearch(text: string, cityName?: string): Promise<SearchInterpretationDto | null> {
  try {
    const res = await bffFetch<{ interpretation: SearchInterpretationDto | null }>("/search/interpret", {
      method: "POST",
      body: JSON.stringify({ text, ...(cityName ? { cityName } : {}) }),
    });
    return res.interpretation;
  } catch {
    return null;
  }
}

/** A builder's answer on /builders. */
export async function submitBuilderLead(lead: Record<string, unknown>): Promise<void> {
  const res = await fetch(`${BFF_URL}/builder-leads`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(lead),
  });
  if (res.ok) return;
  const body = (await res.json().catch(() => ({}))) as { message?: string | string[] };
  const message = Array.isArray(body.message) ? body.message.join(", ") : body.message;
  throw new Error(res.status === 429 ? "Too many messages just now. Please try again in a minute." : (message ?? "Couldn't send your details."));
}

/** Open to logged-out visitors, like the contact form. */
export async function submitProjectEnquiry(
  slug: string,
  enquiry: { name: string; phone: string; consent: boolean; website?: string },
): Promise<void> {
  const res = await fetch(`${BFF_URL}/projects/${encodeURIComponent(slug)}/enquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(enquiry),
  });
  if (res.ok) return;
  const body = (await res.json().catch(() => ({}))) as { message?: string | string[] };
  const message = Array.isArray(body.message) ? body.message.join(", ") : body.message;
  throw new Error(res.status === 429 ? "Too many enquiries just now. Please try again in a minute." : (message ?? "Couldn't send your enquiry."));
}

async function guestEnquiryFetch<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${BFF_URL}/guest-enquiries${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.ok) return (await res.json()) as T;
  const error = (await res.json().catch(() => ({}))) as { message?: string | string[] };
  const message = Array.isArray(error.message) ? error.message[0] : error.message;
  throw new Error(res.status === 429 ? "Too many requests just now. Please try again in a minute." : (message ?? "Something went wrong. Please try again."));
}

/** An enquiry without an account: sends a code to the visitor's email (docs/plans/us-fix-first.md). */
export function createGuestEnquiry(enquiry: Record<string, unknown>): Promise<{ id: string }> {
  return guestEnquiryFetch("", enquiry);
}

/** Delivers it to the owner once the code is right. */
export function confirmGuestEnquiry(id: string, code: string): Promise<{ delivered: true }> {
  return guestEnquiryFetch(`/${encodeURIComponent(id)}/confirm`, { code });
}
