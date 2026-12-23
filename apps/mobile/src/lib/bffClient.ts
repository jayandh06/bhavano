import type { AppVersionSettingsDto } from "@bhavano/types/appVersion";
import type { SchoolListsDto } from "@bhavano/types/assignedSchools";
import type { OwnerAlertChannel, OwnerAlertPreferenceDto } from "@bhavano/types/ownerAlerts";
import type { LoginMethodsDto } from "@bhavano/types/loginSettings";
import type { LastListingDetailsDto } from "@bhavano/types/listingReuse";
import type { BoostPriceSettings } from "@bhavano/types/boostPricing";
import type { BoostEffectivenessDto } from "@bhavano/types/boostEffectiveness";
import type { SubscriptionPlanSettings } from "@bhavano/types/subscriptionPricing";
import type { InstantAlertsPriceSettings } from "@bhavano/types/instantAlertsPricing";
import type {
  AiGenerateUsageDto,
  AiWriterAvailabilityDto,
  GenerateListingCopyInput,
  GenerateListingCopyResult,
} from "@bhavano/types/listingCopyAssist";
import type { PurchaseSource } from "@bhavano/types/purchaseSource";
import type { PostFeedbackDto, SavePostFeedbackRequest } from "@bhavano/types/postFeedback";
import Constants from "expo-constants";
import {
  encodeRequirementFeedQuery,
  type RequirementFeedDto,
  type RequirementFeedFilters,
  type RequirementFeedSummaryDto,
} from "@bhavano/types/requirementFeed";
import type { ContactTopic, CreateSupportTicketResponse } from "@bhavano/types/support";
import type {
  Area,
  BoostPricingPreviewDto,
  City,
  ClientErrorInput,
  ContactRevealBalanceDto,
  ConversationDetailDto,
  ConversationSummaryDto,
  CreateBoostOrderResponseDto,
  CreatedVideoInput,
  CreateInstantAlertsOrderResponseDto,
  CreateListingInput,
  CreateRequirementInput,
  CreateSavedSearchInput,
  CreateSubscriptionOrderResponseDto,
  HomeCategoryFilter,
  ListingCardDto,
  ListingCategory,
  ListingDetailDto,
  ListingsPage,
  MessageDto,
  MyReferralsDto,
  PaymentHistoryPage,
  PlaceAutocompletePrediction,
  PlaceGeocodeResultDto,
  PropertyTypeFilter,
  RefineRequirementInput,
  RequirementDto,
  RevealContactResponseDto,
  ReverseGeocodeResultDto,
  SavedSearchAllowanceDto,
  SavedSearchDto,
  LinkIdentifierResult,
  ProfileNudgeDto,
  SendFirstMessageResponseDto,
  SellerAttentionDto,
  SubscriptionTier,
  UpdateListingInput,
  UpdateMyRequirementInput,
  UpdateProfileInput,
  UserProfileDto,
  PublicLoginNudgeDto,
} from "@bhavano/types";
import { installAcquisitionFields } from "./installReferrer";
import { isTrackingAuthorized } from "./trackingConsent";
import { apiUrl } from "./marketEndpoints";
import { isViewingAs } from "./viewingAsState";
import { appPlatform } from "./platform";
import { currentSaleHeaders } from "./storeSale";
import type { SearchFacts } from "@bhavano/types/searchFacts";

/** Error thrown for any non-2xx BFF response — carries the HTTP `status` so callers can tell an
 * auth failure (stale/invalid token) from a transient network or server error. */
export class BffError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
    readonly body: string,
  ) {
    super(`BFF request failed (${status} ${path}): ${body}`);
    this.name = "BffError";
  }

  /** The server's own human-readable `message` (Nest puts it in the JSON body — a string, or an
   * array for validation errors), without the status/path/JSON wrapper `message` carries. */
  get userMessage(): string {
    // Multer's and the proxy's own wording ("File too large", an HTML page) says little to a seller.
    if (this.status === 413) return "That file is too large to upload.";
    try {
      const parsed = JSON.parse(this.body) as { message?: string | string[] };
      const text = Array.isArray(parsed.message) ? parsed.message.join(", ") : parsed.message;
      if (typeof text === "string" && text.trim()) return text;
    } catch {
      // Body wasn't JSON (proxy error page, empty) — fall through to the generic wording.
    }
    return this.status >= 500
      ? "Something went wrong on our side — please try again."
      : "That didn't work — please try again.";
  }

  /** Set only for the DUPLICATE_PHOTO case (see DuplicatePhotoErrorBody) — the 1-based photoNo
   * values of the uploaded photos ModerationService flagged as already in use on another
   * listing, so the caller can highlight/let the seller remove exactly those instead of
   * guessing which of up to MAX_PHOTOS it was.
   *
   * Reads `code`/`duplicatePhotoNos` off the *top level* of the parsed body, not nested under
   * `message` — passing a plain object (not a string) to BadRequestException makes Nest's
   * BaseExceptionFilter send that object as the response body verbatim (confirmed from its
   * source: `const message = isObject(res) ? res : {...}`), so `message` here is just this
   * body's own string field, not a wrapper around it. */
  get duplicatePhotoNos(): number[] | undefined {
    try {
      const parsed = JSON.parse(this.body) as { code?: string; duplicatePhotoNos?: number[] };
      if (parsed.code === "DUPLICATE_PHOTO" && Array.isArray(parsed.duplicatePhotoNos)) {
        return parsed.duplicatePhotoNos;
      }
    } catch {
      // Not JSON — same fallback as userMessage above.
    }
    return undefined;
  }
}

/** Text safe to show a user for any error thrown while calling the BFF. Never the raw
 * "BFF request failed (400 /path): {json}" string, which is for logs, not people. */
export function friendlyErrorMessage(e: unknown, fallback: string): string {
  if (e instanceof BffError) return e.userMessage;
  // fetch() itself rejecting (offline, DNS, timeout) — a TypeError, not a BffError.
  if (e instanceof TypeError) return "Couldn't reach Bhavano — check your connection and try again.";
  return fallback;
}

/** The server refuses every change made with a viewing token, but cannot tell who sends one without a token (a login code, a support message):
 * those stop here. Crash reports still go. */
function refuseAnonymousChangeWhileViewing(path: string, init?: RequestInit): void {
  if (!isViewingAs() || path === "/client-errors") return;
  if (!init?.method || init.method === "GET" || (init.headers && "Authorization" in init.headers)) return;
  throw new BffError(403, path, JSON.stringify({ message: "Read-only while viewing as a user" }));
}

async function bffFetch<T>(path: string, init?: RequestInit): Promise<T> {
  refuseAnonymousChangeWhileViewing(path, init);
  // Only ever sent when explicitly denied — see trackingConsent.ts's own doc comment on why
  // "not asked yet" must never look like a denial to the server-side conversion gate.
  const trackingHeaders =
    isTrackingAuthorized() === false ? { "X-Tracking-Authorized": "false" } : undefined;
  const res = await fetch(`${apiUrl()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      // Says which client this is, so a purchase made here is recorded as an app purchase rather
      // than assumed to be web. It matters because the browser-side conversion tag cannot fire in
      // this app at all: purchases made here were reported to Google Ads nowhere, and the payment
      // row had no way to say so. Only takes effect for builds shipped after this — older
      // installs send nothing, and the server reads that as unknown rather than as web.
      "X-Client": "app",
      // Which app: the two sell under different store rules.
      "X-App-Platform": appPlatform(),
      ...trackingHeaders,
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new BffError(res.status, path, body);
  }
  // 204 (and any other empty success body) has nothing to parse — `res.json()` throws "JSON Parse
  // error: Unexpected end of input" on it, which made push-token registration report failure even
  // though the BFF had already stored the token. Callers of void endpoints get `undefined`.
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

let unauthorizedHandler: ((accessToken: string) => void) | null = null;

/** Registered by HomeSheetsProvider to end the session when any authed call is rejected with a
 * 401. Every 401 the BFF sends on an authed route means the session is over (bad or expired JWT,
 * or a deleted account) — without this, an app left open past the token's expiry kept a dead token
 * and every screen quietly rendered empty. The handler gets the token that
 * was rejected, so a slow request from before a fresh login can't sign the new session out. */
export function setUnauthorizedHandler(handler: ((accessToken: string) => void) | null): void {
  unauthorizedHandler = handler;
}

async function authedBffFetch<T>(accessToken: string, path: string, init?: RequestInit): Promise<T> {
  try {
    return await bffFetch<T>(path, { ...init, headers: { Authorization: `Bearer ${accessToken}`, ...init?.headers } });
  } catch (e) {
    if (e instanceof BffError && e.status === 401) unauthorizedHandler?.(accessToken);
    throw e;
  }
}

/** A payment order. Where the store requires steps of its own before a sale (Google's, on US Android), they run here, so every
 * checkout goes through them. `free` is a credit being spent: nothing is sold. */
async function createOrder<T>(accessToken: string, path: string, body: unknown, free = false): Promise<T> {
  const headers = free ? {} : await currentSaleHeaders();
  return authedBffFetch(accessToken, path, { method: "POST", body: JSON.stringify(body), headers });
}

/** Reports a UI crash to the BFF's Loki-backed logging — called by ErrorBoundary's
 * componentDidCatch and the global.ErrorUtils handler set up in app/_layout.tsx. No `ip` field:
 * unlike web/admin (which proxy through a Server Action and must forward the visitor's real IP
 * explicitly), this app calls the BFF directly, so `req.ip` there is already correct. Swallows its
 * own failure — a failed error *report* must never itself surface as a second error. See
 * docs/plans/client-error-reporting-loki-grafana.md. */
export async function reportClientError(input: Omit<ClientErrorInput, "app" | "ip">): Promise<void> {
  try {
    await bffFetch<null>("/client-errors", { method: "POST", body: JSON.stringify({ ...input, app: "mobile" }) });
  } catch {
    // Nothing to do — there's no second place to report a failed error report to.
  }
}

export interface ListingsQuery {
  homeCategory?: HomeCategoryFilter;
  /** One category whatever the transaction (the US Commercial tab). */
  category?: ListingCategory;
  propertyType?: PropertyTypeFilter;
  /** PG mega-menu facet — matches `attributes.sharingType` exactly (see list-listings.dto.ts). */
  sharingType?: string;
  /** Furniture mega-menu facet — matches `attributes.condition` exactly. */
  condition?: string;
  /** Interiors mega-menu facet — matches `attributes.serviceType` exactly. */
  serviceType?: string;
  cityId?: string;
  /** Multi-select area filter — comma-joined area ids, same wire format as the web app's
   * AreaFilter (see docs/plans/mobile-filters-and-sort.md). */
  areaIds?: string[];
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  /** Multi-select BHK filter — one or more bedroom-count buckets (5 = "5+"). */
  bedrooms?: number[];
  furnished?: "unfurnished" | "semi" | "furnished";
  /** "Owners only" — listings labelled Owner. */
  postedBy?: "owner";
  /** US filters, each sent as its own parameter. */
  facts?: SearchFacts;
  /** Append-style infinite-scroll cursor — pass back the previous page's `nextCursor`. */
  cursor?: string;
  limit?: number;
  sort?: "auto" | "newest" | "price_asc" | "price_desc" | "popular";
}

export function fetchListings(query: ListingsQuery, accessToken?: string | null): Promise<ListingsPage> {
  const params = new URLSearchParams();
  if (query.homeCategory) params.set("homeCategory", query.homeCategory);
  if (query.category) params.set("category", query.category);
  if (query.propertyType) params.set("propertyType", query.propertyType);
  if (query.sharingType) params.set("sharingType", query.sharingType);
  if (query.condition) params.set("condition", query.condition);
  if (query.serviceType) params.set("serviceType", query.serviceType);
  if (query.cityId) params.set("cityId", query.cityId);
  if (query.areaIds && query.areaIds.length > 0) params.set("areaIds", query.areaIds.join(","));
  if (query.q) params.set("q", query.q);
  if (query.minPrice !== undefined) params.set("minPrice", String(query.minPrice));
  if (query.maxPrice !== undefined) params.set("maxPrice", String(query.maxPrice));
  if (query.bedrooms && query.bedrooms.length > 0) params.set("bedrooms", query.bedrooms.join(","));
  if (query.furnished) params.set("furnished", query.furnished);
  if (query.postedBy) params.set("postedBy", query.postedBy);
  for (const [key, value] of Object.entries(query.facts ?? {})) if (value) params.set(key, value);
  if (query.cursor) params.set("cursor", query.cursor);
  if (query.limit) params.set("limit", String(query.limit));
  if (query.sort) params.set("sort", query.sort);
  const path = `/listings?${params.toString()}`;
  return accessToken ? authedBffFetch(accessToken, path) : bffFetch<ListingsPage>(path);
}

/** Public — the lowest app version still allowed per platform (admin → Required app update). */
export function fetchAppVersionSettings(): Promise<AppVersionSettingsDto> {
  return bffFetch<AppVersionSettingsDto>("/app-config/version");
}

/** What the login sheet may offer (Admin -> Settings -> Login methods) and the ways a code can be sent to a phone. A failed lookup counts as "all" and leaves the
 * channels out, so the sheet uses its market's own list: the server enforces the setting either way. */
export async function fetchLoginMethods(): Promise<LoginMethodsDto> {
  try {
    return await bffFetch<LoginMethodsDto>("/auth/login-methods");
  } catch {
    return { emailLogin: "all", phoneRequirement: "off" };
  }
}

/** Whether owners may see interested people's numbers (Admin -> Settings -> Seeker contact). Public; the caller treats a failure as off. */
export function fetchSeekerContactSettings(): Promise<import("@bhavano/types/seekerContact").SeekerContactSettingsDto> {
  return bffFetch("/seeker-contact/settings");
}

/** Which post-ad form app installs get (Admin -> Settings -> Post ad form). Public. A server from before the apps had a share sends none. */
export function fetchPostFormSettings(): Promise<{ appGuidedPercent?: number }> {
  return bffFetch("/listings/post-form-settings");
}

export function fetchLoginNudgeSettings(): Promise<PublicLoginNudgeDto> {
  return bffFetch<PublicLoginNudgeDto>("/listings/login-nudge-settings");
}

export function fetchCities(q?: string, all?: boolean): Promise<City[]> {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (all) params.set("all", "true");
  return bffFetch<City[]>(`/locations/cities?${params.toString()}`);
}

/** Public — current boost/subscription pricing, admin-editable (see
 * docs/plans/admin-manage-plans-pricing.md). Read live before showing the boost picker rather
 * than the bundled `DEFAULT_*` constants, so an admin's edit takes effect immediately. */
export function fetchPlanPricing(): Promise<{
  boost: BoostPriceSettings;
  subscription: SubscriptionPlanSettings;
  instantAlerts: InstantAlertsPriceSettings;
  platformFee: import("@bhavano/types/platformFeePricing").PlatformFeeSettings;
  activeDiscountPercent: number | null;
  boostEffectiveness: BoostEffectivenessDto | null;
}> {
  return bffFetch("/plans/pricing");
}

/** Real Google-backed reverse geocoding — used by the posting flow's map pin-picker and by
 * "Auto-detect my current location" in the location sheet. Proxied through the BFF (server-side
 * GOOGLE_MAPS_SERVER_KEY), not called directly from the device — an Android-app-restricted API
 * key doesn't reliably work for a plain fetch() call the way it does for the native Maps SDK's
 * own rendering, so this avoids needing a second, awkwardly-restricted Google key in the mobile
 * bundle. See docs/plans/google-maps-location-picker.md.
 *
 * The plain haversine nearest-city lookup this replaced for auto-detect, and the automatic
 * IP-based city guess run on every first launch, were both removed — see
 * docs/plans/remove-automatic-ip-city-detection.md. */
/** The school district at a map point and its public schools (US posting forms; docs/plans/us-assigned-schools.md). */
export function fetchSchoolsByLocation(lat: number, lng: number): Promise<SchoolListsDto> {
  return bffFetch<SchoolListsDto>(`/schools/by-location?lat=${lat}&lng=${lng}`);
}

export function reverseGeocodeGoogle(lat: number, lng: number): Promise<ReverseGeocodeResultDto> {
  return bffFetch<ReverseGeocodeResultDto>("/locations/reverse-geocode", {
    method: "POST",
    body: JSON.stringify({ lat, lng }),
  });
}

/** Backs PlaceSearchBox. Places around `near` come first; a server from before it had this ignores the point. */
export function placeAutocomplete(query: string, near?: { lat: number; lng: number } | null): Promise<PlaceAutocompletePrediction[]> {
  const point = near ? `&lat=${near.lat.toFixed(2)}&lng=${near.lng.toFixed(2)}` : "";
  return bffFetch<PlaceAutocompletePrediction[]>(`/locations/place-autocomplete?query=${encodeURIComponent(query)}${point}`);
}

/** The point a pasted Google Maps link is about, or null when it has none. The server opens the short ones. */
export async function resolveMapsLink(url: string): Promise<{ lat: number; lng: number } | null> {
  const { point } = await bffFetch<{ point: { lat: number; lng: number } | null }>("/locations/maps-link", {
    method: "POST",
    body: JSON.stringify({ url }),
  });
  return point;
}

export function resolvePlaceId(placeId: string): Promise<PlaceGeocodeResultDto> {
  return bffFetch<PlaceGeocodeResultDto>("/locations/place-details", {
    method: "POST",
    body: JSON.stringify({ placeId }),
  });
}

export function fetchAreas(cityId: string, q?: string, all?: boolean): Promise<Area[]> {
  const params = new URLSearchParams({ cityId });
  if (q) params.set("q", q);
  if (all) params.set("all", "true");
  return bffFetch<Area[]>(`/locations/areas?${params.toString()}`);
}

/** The BFF proxies the Static Maps API rather than handing this app a URL to call Google
 * directly — see LocationsService.getStaticMapImage's own doc comment for why a key usable here
 * can't be safely shipped in the app bundle the way the website's own browser-exposed key can. */
export function staticMapUrl(lat: number, lng: number): string {
  return `${apiUrl()}/locations/static-map?lat=${lat}&lng=${lng}`;
}

export function fetchListingById(id: string, accessToken?: string | null): Promise<ListingDetailDto> {
  return accessToken
    ? authedBffFetch(accessToken, `/listings/${id}`)
    : bffFetch<ListingDetailDto>(`/listings/${id}`);
}

export function recordView(
  listingId: string,
  viewerKey: string,
  accessToken?: string | null,
): Promise<{ viewCount: number }> {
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

/** Saves the listings saved on this phone before logging in (see src/lib/guestSaves.ts). */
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

export function fetchListingInterests(
  accessToken: string,
  listingId: string,
): Promise<import("@bhavano/types").ListingInterestPage> {
  return authedBffFetch(accessToken, `/listings/${listingId}/interests`);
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
  return authedBffFetch(accessToken, "/users/me/favourites");
}

export function fetchConversation(accessToken: string, conversationId: string): Promise<ConversationDetailDto> {
  return authedBffFetch(accessToken, `/conversations/${conversationId}`);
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
 * owner contact for this user. Throws BffError with status 402 when neither is available — the
 * caller checks `error.status === 402` to know it should point the user at buying credits.
 * See docs/plans/contact-reveal-credits.md. */
export function revealContact(accessToken: string, listingId: string): Promise<RevealContactResponseDto> {
  return authedBffFetch(accessToken, `/listings/${listingId}/reveal-contact`, { method: "POST" });
}

export function fetchContactShare(accessToken: string): Promise<import("@bhavano/types/seekerContact").ContactSharePreferenceDto> {
  return authedBffFetch(accessToken, "/users/me/contact-share");
}

export function saveContactShare(accessToken: string, sharing: boolean): Promise<import("@bhavano/types/seekerContact").ContactSharePreferenceDto> {
  return authedBffFetch(accessToken, "/users/me/contact-share", { method: "PUT", body: JSON.stringify({ sharing }) });
}

/** The owner opens one interested person's number: free on a Featured ad, otherwise one contact-reveal credit (BffError 402 when there is none). */
export function unlockLeadContact(
  accessToken: string,
  listingId: string,
  seekerId: string,
): Promise<import("@bhavano/types/seekerContact").UnlockLeadContactResponseDto> {
  return authedBffFetch(accessToken, `/listings/${listingId}/interests/${seekerId}/reveal-contact`, { method: "POST" });
}

export function fetchAlertPreferences(accessToken: string): Promise<OwnerAlertPreferenceDto> {
  return authedBffFetch(accessToken, "/users/me/alert-preferences");
}

export function saveAlertPreferences(accessToken: string, channels: OwnerAlertChannel[]): Promise<OwnerAlertPreferenceDto> {
  return authedBffFetch(accessToken, "/users/me/alert-preferences", { method: "PUT", body: JSON.stringify({ channels }) });
}

/** The on/off switches only; the stored order is kept. See docs/plans/owner-channel-off-switches.md. */
export function saveAlertOffChannels(accessToken: string, offChannels: OwnerAlertChannel[]): Promise<OwnerAlertPreferenceDto> {
  return authedBffFetch(accessToken, "/users/me/alert-preferences", { method: "PUT", body: JSON.stringify({ offChannels }) });
}

export function fetchContactRevealBalance(accessToken: string): Promise<ContactRevealBalanceDto> {
  return authedBffFetch(accessToken, "/users/me/contact-reveal-credits");
}

export function fetchPaymentHistory(accessToken: string, cursor?: string): Promise<PaymentHistoryPage> {
  const params = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  return authedBffFetch(accessToken, `/users/me/payments${params}`);
}

export function fetchConversations(accessToken: string): Promise<ConversationSummaryDto[]> {
  return authedBffFetch(accessToken, "/conversations");
}

export function fetchMessages(accessToken: string, conversationId: string): Promise<MessageDto[]> {
  return authedBffFetch(accessToken, `/conversations/${conversationId}/messages`);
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
 * the conversation, never from a raw id this client would have to know. See
 * MessagingService.blockOtherParticipant's own doc comment. */
export function blockConversationUser(accessToken: string, conversationId: string): Promise<void> {
  return authedBffFetch(accessToken, `/conversations/${conversationId}/block`, { method: "POST" });
}

export function unblockConversationUser(accessToken: string, conversationId: string): Promise<void> {
  return authedBffFetch(accessToken, `/conversations/${conversationId}/block`, { method: "DELETE" });
}

/** Reports a listing or a conversation's other party — the same public, unauthenticated endpoint
 * the website's Contact Us form posts to (see docs/plans/contact-us-support-form.md), wired into
 * the app for the first time here rather than reusing bffFetch: the endpoint's FilesInterceptor
 * only parses multipart/form-data, same reason uploadPhoto/uploadVideo above build their own
 * FormData instead. No attachments from here, just the text fields. */
export async function submitSupportTicket(input: {
  topic: ContactTopic;
  name: string;
  email: string;
  phone?: string;
  listingUrl?: string;
  message: string;
  userId?: string;
}): Promise<CreateSupportTicketResponse> {
  const formData = new FormData();
  formData.append("topic", input.topic);
  formData.append("name", input.name);
  formData.append("email", input.email);
  if (input.phone) formData.append("phone", input.phone);
  if (input.listingUrl) formData.append("listingUrl", input.listingUrl);
  formData.append("message", input.message);
  if (input.userId) formData.append("userId", input.userId);

  const res = await fetch(`${apiUrl()}/support/tickets`, {
    method: "POST",
    body: formData as unknown as BodyInit,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new BffError(res.status, "/support/tickets", body);
  }
  return res.json();
}

export function fetchUnreadCount(accessToken: string): Promise<{ count: number }> {
  return authedBffFetch(accessToken, "/conversations/unread-count");
}

export function registerPushToken(
  accessToken: string,
  token: string,
  platform: "ios" | "android",
): Promise<void> {
  return authedBffFetch(accessToken, "/users/me/push-tokens", {
    method: "POST",
    body: JSON.stringify({ token, platform }),
  });
}

export function deletePushToken(accessToken: string, token: string): Promise<void> {
  return authedBffFetch(accessToken, "/users/me/push-tokens", {
    method: "DELETE",
    body: JSON.stringify({ token }),
  });
}

// TEMP(auth-gate): posting is open without login for now.
export function createListing(input: CreateListingInput, accessToken: string): Promise<ListingDetailDto> {
  return authedBffFetch<ListingDetailDto>(accessToken, "/listings", { method: "POST", body: JSON.stringify(input) });
}

/** The seller reached the Preview step: save the ad, hidden, until they post it. A server without this route answers 404. */
export function savePreviewListing(input: CreateListingInput, accessToken: string): Promise<ListingDetailDto> {
  return authedBffFetch<ListingDetailDto>(accessToken, "/listings/preview", { method: "POST", body: JSON.stringify(input) });
}

/** Publishes a held ad that owes nothing (refused by the server while a platform fee is unpaid). */
export function publishWithoutPayment(accessToken: string, listingId: string): Promise<ListingDetailDto> {
  return authedBffFetch<ListingDetailDto>(accessToken, `/payments/listing-publish-order/${listingId}/cancel`, { method: "POST" });
}

/** The wizard reached the live screen: send the held-back "your ad is posted" message now. */
export function releasePostedConfirmation(accessToken: string, listingId: string): Promise<{ success: true }> {
  return authedBffFetch(accessToken, `/listings/${listingId}/posted-confirmation`, { method: "POST" });
}

/** Posting wizard's AI title/description "Generate" assist — see
 * docs/plans/ai-listing-copy-assist.md. */
export function generateListingCopy(
  input: GenerateListingCopyInput,
  accessToken: string,
): Promise<GenerateListingCopyResult> {
  return authedBffFetch<GenerateListingCopyResult>(accessToken, "/ai/listing-copy", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** Public: whether this country's server has an AI writer at all. */
export function fetchAiWriterAvailability(): Promise<AiWriterAvailabilityDto> {
  return bffFetch<AiWriterAvailabilityDto>("/ai/listing-copy/availability");
}

/** Backs the wizard's "N left today" label — a plain read, never records a hit itself. */
export function fetchAiGenerateUsage(accessToken: string): Promise<AiGenerateUsageDto> {
  return authedBffFetch<AiGenerateUsageDto>(accessToken, "/ai/listing-copy/usage");
}

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

// Both uploadPhoto and uploadVideo go through XMLHttpRequest, not fetch — mirrors
// apps/web/src/lib/videoUpload.ts's shape exactly (same TransientUploadError/retry structure),
// ported here so the wizard can show real upload progress and run several uploads concurrently
// (see docs/plans/posting-speed-and-progress.md, Phase 4). RN's XMLHttpRequest is a separate
// native module from whichever `fetch` is globally aliased (EXPO_PUBLIC_USE_RN_FETCH only affects
// `fetch`), and has always supported `xhr.upload.onprogress` for a multipart body.

/** A connection-level failure (`xhr.onerror`) or a 503 the BFF returns on purpose
 * (`MAX_CONCURRENT_VIDEO_UPLOADS` in `apps/bff/src/uploads/video-upload.guard-rails.ts`, a global
 * cap across every user's video uploads, not just this one). Both clear on their own within a
 * couple of seconds, unlike a real 4xx, which won't get a different answer next time — that's what
 * makes these two, and only these two, safe to retry. */
class TransientUploadError extends Error {
  constructor(message = "Network error during upload") {
    super(message);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function xhrJsonOnce<T>(
  method: string,
  url: string,
  accessToken: string,
  formData: FormData,
  onProgress?: (fraction: number) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);

    if (onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(event.loaded / event.total);
      };
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as T);
        } catch {
          reject(new Error("Unexpected response from server"));
        }
        return;
      }
      // A BffError like every other call, so friendlyErrorMessage shows the server's own reason.
      const failure = new BffError(xhr.status, url, xhr.responseText);
      // 503 specifically (not every 5xx) — see TransientUploadError's own doc comment.
      reject(xhr.status === 503 ? new TransientUploadError(failure.userMessage) : failure);
    };
    xhr.onerror = () => reject(new TransientUploadError());

    xhr.send(formData);
  });
}

// Total attempts = 1 + this. FormData (and the file part inside it) isn't consumed by xhr.send, so
// the same instance can be resent across attempts.
const UPLOAD_RETRIES = 2;
const UPLOAD_RETRY_DELAY_MS = 1500;

async function xhrJson<T>(
  method: string,
  url: string,
  accessToken: string,
  formData: FormData,
  onProgress?: (fraction: number) => void,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await xhrJsonOnce<T>(method, url, accessToken, formData, onProgress);
    } catch (error) {
      if (!(error instanceof TransientUploadError) || attempt >= UPLOAD_RETRIES) throw error;
      await sleep(UPLOAD_RETRY_DELAY_MS);
    }
  }
}

export async function uploadPhoto(
  fileUri: string,
  listingId: string,
  photoNo: number,
  accessToken: string,
  onProgress?: (fraction: number) => void,
): Promise<{ hash: string; ext: string }> {
  const formData = new FormData();
  const filename = fileUri.split("/").pop() ?? "photo.jpg";
  const ext = filename.split(".").pop()?.toLowerCase();
  const mimeType = (ext && MIME_BY_EXT[ext]) ?? "image/jpeg";
  // RN multipart file field. Requires EXPO_PUBLIC_USE_RN_FETCH=1 so global fetch is RN's
  // (expo/fetch rejects this shape with "Unsupported FormDataPart implementation") — XHR itself
  // isn't affected by that flag, but the app sets it anyway for fetch's other callers.
  formData.append("file", { uri: fileUri, name: filename, type: mimeType } as unknown as Blob);
  formData.append("listingId", listingId);
  formData.append("photoNo", String(photoNo));

  return xhrJson<{ hash: string; ext: string }>("POST", `${apiUrl()}/uploads`, accessToken, formData, onProgress);
}

const VIDEO_MIME_BY_EXT: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  "3gp": "video/3gpp",
  mkv: "video/x-matroska",
};

/** Mirrors uploadPhoto's shape exactly — `/uploads/video` is the same one-request upload endpoint
 * the website's `uploadVideoDirect` hits. */
export async function uploadVideo(
  fileUri: string,
  listingId: string,
  accessToken: string,
  onProgress?: (fraction: number) => void,
): Promise<CreatedVideoInput> {
  const formData = new FormData();
  const filename = fileUri.split("/").pop() ?? "video.mp4";
  const ext = filename.split(".").pop()?.toLowerCase();
  const mimeType = (ext && VIDEO_MIME_BY_EXT[ext]) ?? "video/mp4";
  formData.append("file", { uri: fileUri, name: filename, type: mimeType } as unknown as Blob);
  formData.append("listingId", listingId);

  return xhrJson<CreatedVideoInput>("POST", `${apiUrl()}/uploads/video`, accessToken, formData, onProgress);
}

/** Public, unauthenticated — logs an anonymous click on a shared referral/listing link before any
 * signup exists, for the funnel's "clicks" count. See ReferralLinkBridge.tsx (the only call site)
 * and docs/plans/bhavano-referral-program-implementation.md. Best-effort: the caller doesn't await
 * this before navigating to the shared listing, so a dropped call never delays that. */
export function recordReferralClick(
  referralCode: string,
  sessionId: string,
  landingListingId?: string,
): Promise<{ success: true }> {
  return bffFetch("/referrals/click", {
    method: "POST",
    body: JSON.stringify({ referralCode, sessionId, landingListingId }),
  });
}

/** Authenticated — the referrer tapping the native share sheet on their own listing (see
 * ListingCard.tsx's onShare, the only call site). Mirrors web's recordShareTap/
 * recordShareTapAction. Best-effort: the caller doesn't await this before/after opening the share
 * sheet, so a dropped call never affects sharing itself. */
export function recordShareTap(
  accessToken: string,
  sessionId: string,
  listingId?: string,
  channel?: "whatsapp" | "copy" | "share_sheet" | "email",
): Promise<{ success: true }> {
  return authedBffFetch(accessToken, "/referrals/share-tap", {
    method: "POST",
    body: JSON.stringify({ sessionId, listingId, channel }),
  });
}

export type OtpChannel = "whatsapp" | "sms";

/** `channel` omitted lets the server choose (WhatsApp first, SMS if that fails); the response says
 * which one the code actually went out on, so the sheet can tell the user where to look. */
export function sendOtp(phone: string, channel?: OtpChannel): Promise<{ success: true; channel: OtpChannel }> {
  return bffFetch("/auth/otp/send", { method: "POST", body: JSON.stringify({ phone, channel }) });
}

export async function verifyOtp(
  phone: string,
  code: string,
  viewerKey?: string,
  sessionId?: string,
  referralCode?: string,
): Promise<{ user: { id: string; phone?: string; name?: string }; accessToken: string; isNewUser?: boolean }> {
  return bffFetch("/auth/otp/verify", {
    method: "POST",
    body: JSON.stringify({ phone, code, viewerKey, sessionId, referralCode, ...(await installAcquisitionFields()) }),
  });
}

export async function loginWithGoogle(
  idToken: string,
  viewerKey?: string,
  sessionId?: string,
  referralCode?: string,
): Promise<{ user: { id: string; email?: string; name?: string }; accessToken: string; isNewUser?: boolean }> {
  return bffFetch("/auth/google", {
    method: "POST",
    body: JSON.stringify({ idToken, viewerKey, sessionId, referralCode, ...(await installAcquisitionFields()) }),
  });
}

/** `fullName` is only ever non-undefined on the very first Sign in with Apple authorization for
 * this user+app — see HomeSheetsProvider.tsx's handleApple and AuthService.loginWithApple's own
 * doc comment on why that one-shot value has to be captured and sent up right then or it's gone. */
export async function loginWithApple(
  identityToken: string,
  fullName?: string,
  viewerKey?: string,
  sessionId?: string,
  referralCode?: string,
): Promise<{ user: { id: string; email?: string; name?: string }; accessToken: string; isNewUser?: boolean }> {
  return bffFetch("/auth/apple", {
    method: "POST",
    body: JSON.stringify({ identityToken, fullName, viewerKey, sessionId, referralCode, ...(await installAcquisitionFields()) }),
  });
}

/** A fresh token for a still-valid one (see docs/plans/more-login-conversion.md). A 401 here
 * means the account can't renew (deleted), and ends the session like any other 401. */
export function refreshSession(accessToken: string): Promise<{ accessToken: string }> {
  return authedBffFetch(accessToken, "/auth/refresh", { method: "POST" });
}

/** Purely a signal for the BFF to log — JWTs are stateless and short-lived, so there is no
 * server-side session to end (see the endpoint's own note in apps/bff auth.controller.ts). The
 * logout that matters happens on the device, by deleting the stored token. Callers should treat a
 * failure here as non-fatal and sign out locally regardless. */
export function logout(accessToken: string): Promise<{ success: true }> {
  return authedBffFetch(accessToken, "/auth/logout", { method: "POST" });
}

export function fetchProfile(accessToken: string): Promise<UserProfileDto> {
  return authedBffFetch(accessToken, "/users/me");
}

export function updateProfile(accessToken: string, input: UpdateProfileInput): Promise<UserProfileDto> {
  return authedBffFetch(accessToken, "/users/me", { method: "PATCH", body: JSON.stringify(input) });
}

/** Mirrors the website's identical call (bff.ts's fetchMyListings) — every listing the caller
 * owns, any status, for the read-only My Listings screen. */
export function fetchMyListings(accessToken: string): Promise<ListingDetailDto[]> {
  return authedBffFetch(accessToken, "/users/me/listings");
}

export function fetchSellerAttention(accessToken: string): Promise<SellerAttentionDto> {
  return authedBffFetch(accessToken, "/users/me/seller-attention");
}

/** Mirrors the website's identical call — a single owned listing, for the edit screen's initial
 * fetch (getMine on the BFF, same 403-if-not-owner check as the list route above). */
export function fetchMyListing(accessToken: string, id: string): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/users/me/listings/${id}`);
}

/** Fields an owner can change after posting — see UpdateListingInput's own doc comment. Category/
 * transactionType/city/area are deliberately not here: same as web, changing what a listing
 * fundamentally *is* isn't part of "edit," see EditListingForm.tsx's identical omission. */
/** The seller's latest ad in a category, for "Use details from your last ad" on the posting form. */
export function fetchLastListingDetails(accessToken: string, category: string): Promise<LastListingDetailsDto | null> {
  return authedBffFetch(accessToken, `/users/me/listings/last-details?category=${encodeURIComponent(category)}`);
}

export function updateListing(accessToken: string, id: string, input: UpdateListingInput): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/listings/${id}`, { method: "PATCH", body: JSON.stringify(input) });
}

export function renewListing(accessToken: string, id: string): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/listings/${id}/renew`, { method: "PATCH" });
}

// Owner-facing photo/video controls for the edit screen — single-request add (unlike the
// pre-creation wizard's upload-then-attach split, see addVideo's own BFF-side doc comment) since
// the listing already exists by the time these run. Not routed through authedBffFetch for the two
// upload calls: that helper forces a JSON Content-Type, which would strip the multipart boundary
// fetch otherwise auto-generates for a FormData body — same reasoning as uploadPhoto/uploadVideo
// above, just against `/listings/:id/...` instead of the pre-creation `/uploads` endpoints.
export async function addListingPhoto(fileUri: string, listingId: string, accessToken: string): Promise<ListingDetailDto> {
  const formData = new FormData();
  const filename = fileUri.split("/").pop() ?? "photo.jpg";
  const ext = filename.split(".").pop()?.toLowerCase();
  const mimeType = (ext && MIME_BY_EXT[ext]) ?? "image/jpeg";
  formData.append("file", { uri: fileUri, name: filename, type: mimeType } as unknown as Blob);

  const res = await fetch(`${apiUrl()}/listings/${listingId}/photos`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: formData,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new BffError(res.status, `/listings/${listingId}/photos`, body);
  }
  return res.json() as Promise<ListingDetailDto>;
}

export function deleteListingPhoto(accessToken: string, listingId: string, photoNo: number): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/listings/${listingId}/photos/${photoNo}`, { method: "DELETE" });
}

export function rotateListingPhoto(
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

export function setListingCoverPhoto(accessToken: string, listingId: string, photoNo: number): Promise<{ displayOrder: number }> {
  return authedBffFetch(accessToken, `/listings/${listingId}/photos/${photoNo}/set-cover`, { method: "POST" });
}

export async function addListingVideo(fileUri: string, listingId: string, accessToken: string): Promise<ListingDetailDto> {
  const formData = new FormData();
  const filename = fileUri.split("/").pop() ?? "video.mp4";
  const ext = filename.split(".").pop()?.toLowerCase();
  const mimeType = (ext && VIDEO_MIME_BY_EXT[ext]) ?? "video/mp4";
  formData.append("file", { uri: fileUri, name: filename, type: mimeType } as unknown as Blob);

  const res = await fetch(`${apiUrl()}/listings/${listingId}/videos`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: formData,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new BffError(res.status, `/listings/${listingId}/videos`, body);
  }
  return res.json() as Promise<ListingDetailDto>;
}

export function deleteListingVideo(accessToken: string, listingId: string, videoId: string): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/listings/${listingId}/videos/${videoId}`, { method: "DELETE" });
}

/** Mirrors the website's identical call (bff.ts's createRequirement) — records what a seeker
 * searched for and could not find. See docs/plans/property-requirements-demand-side.md. */
export function createRequirement(accessToken: string, input: CreateRequirementInput): Promise<RequirementDto> {
  return authedBffFetch(accessToken, "/requirements", { method: "POST", body: JSON.stringify(input) });
}

export function fetchMyRequirements(accessToken: string): Promise<RequirementDto[]> {
  return authedBffFetch(accessToken, "/requirements/mine");
}

/** Saved searches (new-listing alerts) — the same endpoints the website's /saved-searches page
 * uses. Everyone has a free quota; `allowance.canCreate` is false once it is used up without Plus. */
export function fetchSavedSearches(accessToken: string): Promise<SavedSearchDto[]> {
  return authedBffFetch(accessToken, "/saved-searches");
}

export function fetchSavedSearchAllowance(accessToken: string): Promise<SavedSearchAllowanceDto> {
  return authedBffFetch(accessToken, "/saved-searches/allowance");
}

export function createSavedSearch(accessToken: string, input: CreateSavedSearchInput): Promise<SavedSearchDto> {
  return authedBffFetch(accessToken, "/saved-searches", { method: "POST", body: JSON.stringify(input) });
}

export function deleteSavedSearch(accessToken: string, id: string): Promise<void> {
  return authedBffFetch(accessToken, `/saved-searches/${id}`, { method: "DELETE" });
}

/** The owner/agent requirements browse feed — mobile counterpart to web's `fetchRequirementFeed`
 * (bff.ts) and `/requirements` page. `filters.city`/`.areas` are always plain ids here, never
 * slugs: unlike web, mobile has no SEO path to keep them readable in, so there's no slug round
 * trip to do — the BFF's own matcher compares `city` against `cityId` by plain equality either
 * way (requirement-feed.ts). See docs/plans/requirements-feed-for-owners-agents.md. */
export function fetchRequirementsFeed(
  filters: RequirementFeedFilters,
  accessToken: string,
): Promise<RequirementFeedDto> {
  const params = new URLSearchParams(encodeRequirementFeedQuery(filters));
  return authedBffFetch(accessToken, `/requirements/feed?${params.toString()}`);
}

/** Public: counts only, no cards — shown to a signed-out visitor or one not yet eligible
 * (`RequirementFeedDto.eligible` false) in place of the full feed. */
export function fetchRequirementsFeedSummary(cityId?: string): Promise<RequirementFeedSummaryDto> {
  const params = new URLSearchParams();
  if (cityId) params.set("city", cityId);
  return bffFetch<RequirementFeedSummaryDto>(`/requirements/feed/summary?${params.toString()}`);
}

export function fetchMyRequirement(accessToken: string, id: string): Promise<RequirementDto> {
  return authedBffFetch(accessToken, `/requirements/mine/${id}`);
}

/** One step of the refinement questions — docs/plans/requirement-refinement-questions.md. 409
 * once the requirement is past its edit window. */
export function refineMyRequirement(
  accessToken: string,
  id: string,
  input: RefineRequirementInput,
): Promise<RequirementDto> {
  return authedBffFetch(accessToken, `/requirements/mine/${id}/criteria`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function updateMyRequirement(
  accessToken: string,
  id: string,
  input: UpdateMyRequirementInput,
): Promise<RequirementDto> {
  return authedBffFetch(accessToken, `/requirements/mine/${id}`, { method: "PATCH", body: JSON.stringify(input) });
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

/** What the owner already told us about posting this listing, or null — docs/plans/post-ad-experience-feedback.md. */
export function fetchMyPostFeedback(accessToken: string, listingId: string): Promise<PostFeedbackDto | null> {
  return authedBffFetch(accessToken, `/feedback/post/${encodeURIComponent(listingId)}`);
}

/** Creates or updates the one feedback row for a listing; fields left out stay as they were. The BFF reads `X-Client: app`. */
export function savePostFeedback(accessToken: string, body: SavePostFeedbackRequest): Promise<PostFeedbackDto> {
  return authedBffFetch(accessToken, "/feedback/post", {
    method: "POST",
    body: JSON.stringify({ ...body, platform: "app", appVersion: Constants.expoConfig?.version }),
  });
}

/** Mirrors the website's identical call (bff.ts's createBoostOrder) — activation happens via the
 * Razorpay webhook, not this response alone, same as web (see BoostModal's own doc comment). */
export function createBoostOrder(
  accessToken: string,
  listingId: string,
  boostDays: 7 | 15 | 30,
  discountCode?: string,
  includeInstantAlerts?: boolean,
  source?: PurchaseSource,
  useReferralCredit?: boolean,
): Promise<CreateBoostOrderResponseDto> {
  return createOrder(
    accessToken,
    "/payments/orders",
    { listingId, boostDays, discountCode, includeInstantAlerts, source, useReferralCredit },
    useReferralCredit === true,
  );
}

/** Spends the user's soonest-expiring referral credit on this listing — activates at once, no
 * checkout. The BFF ignores `boostDays` on this path (the credit carries its own length), but the
 * request shape still requires one. */
export function redeemReferralBoost(
  accessToken: string,
  listingId: string,
  source?: PurchaseSource,
): Promise<CreateBoostOrderResponseDto> {
  return createBoostOrder(accessToken, listingId, 7, undefined, true, source, true);
}

/** Mirrors the website's fetchMyReferrals — the Referrals screen's data. */
export function fetchMyReferrals(accessToken: string): Promise<MyReferralsDto> {
  return authedBffFetch(accessToken, "/referrals/me");
}

export function createListingPublishOrder(
  accessToken: string,
  listingId: string,
  boostDays?: 7 | 15 | 30,
  includeInstantAlerts?: boolean,
  discountCode?: string,
): Promise<import("@bhavano/types").CreateListingPublishOrderResponseDto> {
  return createOrder(accessToken, "/payments/listing-publish-order", { listingId, boostDays, includeInstantAlerts, discountCode });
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
  return authedBffFetch(accessToken, `/payments/boost-pricing-preview?${params.toString()}`);
}

/** Same pattern as createBoostOrder, minus the duration — Instant Alerts is a flat fee. */
export function createInstantAlertsOrder(
  accessToken: string,
  listingId: string,
): Promise<CreateInstantAlertsOrderResponseDto> {
  return createOrder(accessToken, "/payments/instant-alerts", { listingId });
}

/** Mirrors the website's identical call (bff.ts's createSubscriptionOrder). Same webhook-driven
 * activation as boosts — see SubscribeModal's own doc comment. Android only in practice: iOS
 * sends people to the website for this instead (App Store Guideline 3.1.1), see
 * docs/plans/ios-app-store-release.md. */
export function createSubscriptionOrder(
  accessToken: string,
  tier: SubscriptionTier,
  months: number,
  agentProUnits?: number,
): Promise<CreateSubscriptionOrderResponseDto> {
  return createOrder(accessToken, "/payments/subscriptions", { tier, months, ...(agentProUnits !== undefined ? { agentProUnits } : {}) });
}

/** iOS In-App Purchase, step 1: tell the server what is about to be bought. It records the order and
 * returns the id that goes to StoreKit as the `appAccountToken`, plus the product to buy (the server
 * picks it; the app never names a boost product). See docs/plans/ios-in-app-purchase.md. */
export function createAppleIntent(
  accessToken: string,
  request:
    | { type: "subscription"; productId: string }
    | { type: "boost"; listingId: string; boostDays: number }
    | { type: "listing_fee"; listingId: string }
    | { type: "listing_fee_boost"; listingId: string; boostDays: number }
    | { type: "credits" },
): Promise<{ intentId: string; productId: string }> {
  return authedBffFetch(accessToken, "/payments/apple/intent", { method: "POST", body: JSON.stringify(request) });
}

/** iOS In-App Purchase, step 2: hand the server Apple's signed transaction to verify and fulfil.
 * Safe to repeat — also what Restore Purchases calls. */
export function verifyAppleTransaction(
  accessToken: string,
  signedTransaction: string,
): Promise<{ productId: string; alreadyFulfilled: boolean }> {
  return authedBffFetch(accessToken, "/payments/apple/verify", {
    method: "POST",
    body: JSON.stringify({ signedTransaction }),
  });
}

/** Sends a 6-digit code to `email`. An address only enters the profile verified — updateProfile
 * no longer accepts one — because an unverified address is not evidence of identity, and Google
 * sign-in adopts an account based on it. See docs/plans/account-linking-phone-and-email.md. */
export function requestEmailCode(accessToken: string, email: string): Promise<{ success: true }> {
  return authedBffFetch(accessToken, "/users/me/email/request-code", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function verifyEmail(
  accessToken: string,
  email: string,
  code: string,
): Promise<LinkIdentifierResult> {
  return authedBffFetch(accessToken, "/users/me/email/verify", {
    method: "POST",
    body: JSON.stringify({ email, code }),
  });
}

/** Links a verified phone number to the currently logged-in user (e.g. a Google-login user
 * completing their profile) — distinct from verifyOtp() (login/signup by phone). */
export function linkPhone(
  accessToken: string,
  phone: string,
  code: string,
): Promise<LinkIdentifierResult> {
  return authedBffFetch(accessToken, "/auth/otp/link", { method: "POST", body: JSON.stringify({ phone, code }) });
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

/** The city to pre-select in the profile city step, guessed from this person's visit IPs. */
export function fetchSuggestedCity(accessToken: string): Promise<{ city: City | null }> {
  return authedBffFetch(accessToken, "/users/me/suggested-city");
}

export function fetchProfileNudge(accessToken: string): Promise<ProfileNudgeDto> {
  return authedBffFetch(accessToken, "/users/me/profile-nudge");
}

export function snoozeProfileNudge(accessToken: string): Promise<{ success: true }> {
  return authedBffFetch(accessToken, "/users/me/profile-nudge/snooze", { method: "POST" });
}

/** Mirrors the website's identical call (bff.ts's deleteAccount) — gated behind a freshly-sent
 * code (sendOtp for a phone-holding account, requestEmailCode otherwise) since it's
 * irreversible. Required in-app by App Store guideline 5.1.1(v) and the DPDP Act regardless of
 * platform. */
export function deleteAccount(
  accessToken: string,
  identifier: { phone?: string; email?: string; code: string },
): Promise<{ success: true }> {
  return authedBffFetch(accessToken, "/users/me", { method: "DELETE", body: JSON.stringify(identifier) });
}
