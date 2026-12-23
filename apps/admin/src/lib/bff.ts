import type { ChannelsDto } from "@bhavano/types/channels";
import type { AdsAndSalesBucket, AdsAndSalesDto } from "@bhavano/types/adsAndSales";
import type { UnpaidAdReleaseInput, UnpaidAdReleaseSettings } from "@bhavano/types/unpaidAdRelease";
import type { BulkPublishCheckDto, BulkPublishInput } from "@bhavano/types/bulkPublish";
import type { SchoolListsDto } from "@bhavano/types/assignedSchools";
import type { LoginSettingsDto, MoveToMobileAudienceDto, MoveToMobileSendResultDto } from "@bhavano/types/loginSettings";
import type { OwnerAlertSettingsDto } from "@bhavano/types/ownerAlerts";
import type { FeaturedUpsellSettingsDto } from "@bhavano/types/featuredUpsell";
import type { SeekerContactSettingsDto } from "@bhavano/types/seekerContact";
import type { CallbackRequestAdminDto, CallbackRequestSettingsDto } from "@bhavano/types/callbackRequest";
import type { PageVisitAdOptionsDto } from "@bhavano/types/pageVisitAdOptions";
import "server-only";
import { headers } from "next/headers";
import type { BoostPriceSettings } from "@bhavano/types/boostPricing";
import type { AppVersionSettingsDto } from "@bhavano/types/appVersion";
import type { CampaignAnalyticsDto, CampaignAnalyticsGroupByDto } from "@bhavano/types/campaignAnalytics";
import type { SubscriptionPlanSettings } from "@bhavano/types/subscriptionPricing";
import type { InstantAlertsPriceSettings } from "@bhavano/types/instantAlertsPricing";
import type { PurchaseSource } from "@bhavano/types/purchaseSource";
import type { AdminBuilderLeadPage } from "@bhavano/types/builderLead";
import type { AdminPostFeedbackPage } from "@bhavano/types/postFeedback";
import type { PostDetailsBlockersDto, PostFunnelDto } from "@bhavano/types/postFunnel";
import type {
  AdminAreaOverviewDetail,
  AdminAreaOverviewsPage,
  AdminCityOverviewDetail,
  AdminCityOverviewsPage,
  AreaOverviewContent,
  CityOverviewDto,
  AreaOverviewDto,
  AreaOverviewStatus,
  BulkAreaOverviewResult,
} from "@bhavano/types/areaOverview";
import type { PostEntrySource } from "@bhavano/types/postEntry";
import type { NotificationLogEntryDto, NotificationOverviewDto } from "@bhavano/types/notificationLog";
import type {
  AdminConversationRowsPage,
  ImpersonationPlatform,
  ImpersonationSessionDto,
  StartImpersonationResponse,
  AdminConversationsPage,
  AdminDiscountCodesPage,
  AdminListingsPage,
  AdminPaymentsPage,
  AdminReferralDetailDto,
  AdminReferralsPage,
  AdminRequirementsPage,
  AdminSavedSearchDto,
  AdminUpdateSavedSearchInput,
  AdminUpdateListingInput,
  AdminUsersPage,
  Area,
  AuthSession,
  City,
  ClaimSource,
  ClientErrorInput,
  ContactRevealSettingsDto,
  LoginNudgeSettingsDto,
  ConversationSummaryDto,
  CreateDiscountCodeInput,
  DeviceType,
  DiscountCodeDto,
  FlagListingInput,
  ListingCategory,
  ListingDetailDto,
  ListingEditLogPage,
  ListingEngagementPage,
  ListingOwnerDto,
  ListingPerformancePage,
  ListingPublishState,
  ListingStatus,
  LoginMethod,
  MessageDto,
  OsFamily,
  PageVisitsPage,
  PageVisitSummaryDto,
  PaymentPurpose,
  PaymentStatus,
  ModerationState,
  RateLimitSettingsDto,
  ReferralFunnelDto,
  ReferralSettingsDto,
  ReferralStatus,
  RequirementStatus,
  PostedConfirmationSettingsDto,
  ReminderSettingsDto,
  SavedSearchSettingsDto,
  SearchDemandPage,
  SendPostedNotificationInput,
  SendPostedNotificationResponseDto,
  SendWelcomeInput,
  SendWelcomeResponseDto,
  SessionTrailDto,
  TransactionType,
  UserActivityDto,
  UserLoginHistoryPage,
  UserLoginSummariesPage,
  UserRole,
  OutreachContactsPage,
  OutreachCampaignsPage,
  OutreachCampaignDto,
  CampaignPreviewDto,
  CampaignSendsPage,
  ClaimVerificationSendDto,
  PlacesFetchLogPage,
  CreateOutreachCampaignInput,
  UpdateOutreachCampaignInput,
  ImportOutreachContactsInput,
  ImportOutreachContactsResult,
} from "@bhavano/types";

/** Mirrors the BFF's ADMIN_LISTING_SORT_VALUES (apps/bff/src/admin/dto/list-admin-listings.dto.ts)
 * — one asc/desc pair per sortable column on the dashboard's listings table. */
export type AdminListingSortField =
  | "createdAt"
  | "updatedAt"
  | "status"
  | "title"
  | "category"
  | "transactionType"
  | "moderationState"
  | "source"
  | "claimSource"
  | "price"
  | "viewCount"
  | "organicViewCount"
  | "anonymousViewCount"
  | "likeCount"
  | "messageCount"
  | "expiresAt"
  | "owner"
  | "boosted";

export type AdminListingSort = `${AdminListingSortField}_asc` | `${AdminListingSortField}_desc`;

/** Mirrors the BFF's LISTING_PERFORMANCE_SORT_VALUES
 * (apps/bff/src/admin/dto/list-listing-performance.dto.ts). No pair for
 * totalMessages/uniqueMessageSenders/repliedThreads — see that file's own comment for why
 * (computed in-memory per page, same situation AdminPageVisitSortField's pageViewCount already
 * documents). */
export type ListingPerformanceSortField =
  | "createdAt"
  | "title"
  | "category"
  | "transactionType"
  | "viewCount"
  | "organicViewCount"
  | "anonymousViewCount"
  | "likeCount"
  | "enquiryCount"
  | "contactRevealCount"
  | "boosted";

export type ListingPerformanceSort = `${ListingPerformanceSortField}_asc` | `${ListingPerformanceSortField}_desc`;

/** Mirrors the BFF's LOGIN_SORT_VALUES (apps/bff/src/admin/dto/list-logins.dto.ts) — one row per
 * user now, not per LoginEvent, so the sortable columns are the per-user summary fields. */
export type AdminLoginSortField = "lastLoginAt" | "firstLoginAt" | "userName";
export type AdminLoginSort = `${AdminLoginSortField}_asc` | `${AdminLoginSortField}_desc`;

/** Mirrors the BFF's PAGE_VISIT_SORT_VALUES (apps/bff/src/admin/dto/list-page-visits.dto.ts) —
 * one asc/desc pair per sortable column, driving the page-visits table's header sort toggles.
 * No `pageViewCount` pair: see that constant's own comment for why it can't be ordered on. */
export type AdminPageVisitSortField =
  | "lastActivity"
  | "createdAt"
  | "user"
  | "city"
  | "deviceType"
  | "source"
  | "medium"
  | "campaign"
  | "campaignId"
  | "adGroupId"
  | "landingPath"
  | "ip"
  | "region"
  | "country";

export type AdminPageVisitSort = `${AdminPageVisitSortField}_asc` | `${AdminPageVisitSortField}_desc`;

/** Mirrors the BFF's PAGE_VISIT_IDENTITY_VALUES (apps/bff/src/admin/dto/list-page-visits.dto.ts). */
export type AdminPageVisitIdentity = "any" | "anonymous" | "logged_in";

/** Mirrors the BFF's ADMIN_PAYMENT_SORT_VALUES (apps/bff/src/admin/dto/list-payments.dto.ts) —
 * one asc/desc pair per sortable column. No `expiresAt` pair: see AdminPaymentDto's own doc
 * comment for why it can't be ordered on. */
export type AdminPaymentSortField = "createdAt" | "paidAt" | "amount" | "status" | "purpose" | "user" | "listing";

export type AdminPaymentSort = `${AdminPaymentSortField}_asc` | `${AdminPaymentSortField}_desc`;

/** Mirrors the BFF's PAGE_VISIT_TRAFFIC_VALUES. "humans" means *classified* as not-a-bot —
 * see that constant's own comment on why unclassified history can't be counted as human. */
export type AdminPageVisitTraffic = "any" | "humans" | "js_confirmed" | "bots" | "unclassified";

/** Mirrors the BFF's USER_SORT_VALUES (apps/bff/src/admin/dto/list-users.dto.ts). */
export type AdminUserSort =
  | "createdAt_desc"
  | "createdAt_asc"
  | "name_asc"
  | "name_desc"
  | "phone_asc"
  | "phone_desc"
  | "email_asc"
  | "email_desc"
  | "city_asc"
  | "city_desc"
  | "liveListings_asc"
  | "liveListings_desc"
  | "contactRevealsLeft_asc"
  | "contactRevealsLeft_desc"
  | "listings_desc";

const BFF_URL = process.env.BFF_INTERNAL_URL ?? "http://localhost:4000";

/** The visitor's IP as Caddy saw it, same last-hop convention as web's middleware.ts's own
 * clientIp() (see that function's comment for why last, not first). Needed here because every
 * call from this file reaches the BFF over BFF_INTERNAL_URL — a direct container-to-container
 * call that never passes through Caddy — so without this, the BFF would see this app's own
 * container IP for every visitor's request, not the real one. See
 * docs/plans/safely-reactivate-bff-throttling.md. */
async function clientIp(): Promise<string | undefined> {
  const forwarded = (await headers()).get("x-forwarded-for");
  if (!forwarded) return undefined;
  const hops = forwarded.split(",").map((v) => v.trim()).filter(Boolean);
  return hops[hops.length - 1];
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
        const parsed = JSON.parse(body) as { message?: string | string[] };
        return Array.isArray(parsed.message) ? parsed.message.join(", ") : parsed.message;
      } catch {
        return undefined;
      }
    })();
    throw new Error(parsedMessage ?? `BFF request failed (${res.status} ${path}): ${body}`);
  }
  const text = await res.text();
  if (!text) return null as T;
  return JSON.parse(text) as T;
}

function authedBffFetch<T>(accessToken: string, path: string, init?: RequestInit): Promise<T> {
  return bffFetch<T>(path, { ...init, headers: { Authorization: `Bearer ${accessToken}`, ...init?.headers } });
}

export function sendOtp(phone: string): Promise<{ success: true }> {
  return bffFetch("/auth/otp/send", { method: "POST", body: JSON.stringify({ phone }) });
}

export function verifyOtp(phone: string, code: string): Promise<AuthSession> {
  return bffFetch("/auth/otp/verify", { method: "POST", body: JSON.stringify({ phone, code }) });
}

/** Best-effort — a failed error *report* must never itself surface as a second error. See
 * docs/plans/client-error-reporting-loki-grafana.md. */
export async function reportClientError(input: ClientErrorInput): Promise<void> {
  try {
    await bffFetch<null>("/client-errors", { method: "POST", body: JSON.stringify(input) });
  } catch {
    // Nothing to do — there's no second place to report a failed error report to.
  }
}

export function loginWithGoogle(idToken: string): Promise<AuthSession> {
  return bffFetch("/auth/google", { method: "POST", body: JSON.stringify({ idToken }) });
}

/** No server-side session to end — this only exists so the BFF gets a logout signal to log
 * (see docs/plans/bff-loki-grafana-logging.md), since NextAuth's own signOut() never calls the
 * BFF on its own. */
export function logout(accessToken: string): Promise<{ success: true }> {
  return authedBffFetch(accessToken, "/auth/logout", { method: "POST" });
}

export interface AdminListingsQuery {
  search?: string;
  /** `now`, `ended`, `ever` or `never`: the Featured filter. */
  boosted?: "now" | "ended" | "ever" | "never";
  moderationState?: ModerationState;
  adminReviewed?: boolean;
  category?: ListingCategory;
  transactionType?: TransactionType;
  status?: ListingStatus;
  publishState?: ListingPublishState;
  /** Splits ads awaiting payment: `payment` = posted and not paid, `preview` = only saved at Preview. */
  unpaid?: "payment" | "preview";
  /** "exclude" hides listings created by the bulk-import tools, "only" shows just those. */
  bulkImport?: "exclude" | "only";
  cityId?: string;
  areaId?: string;
  userId?: string;
  createdFrom?: string;
  createdTo?: string;
  updatedFrom?: string;
  updatedTo?: string;
  sort?: AdminListingSort;
  offset?: number;
  limit?: number;
}

/** A school district's public schools, as the posting form offers them. Empty on any failure. */
export async function fetchDistrictSchoolNames(districtId: string): Promise<string[]> {
  try {
    const lists = await bffFetch<Omit<SchoolListsDto, "district">>(`/schools/by-district?id=${encodeURIComponent(districtId)}`, {
      cache: "no-store",
    });
    return [...lists.elementary, ...lists.middle, ...lists.high];
  } catch {
    return [];
  }
}

function adminListingsParams(query: AdminListingsQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.moderationState) params.set("moderationState", query.moderationState);
  if (query.adminReviewed !== undefined) params.set("adminReviewed", String(query.adminReviewed));
  if (query.category) params.set("category", query.category);
  if (query.transactionType) params.set("transactionType", query.transactionType);
  if (query.status) params.set("status", query.status);
  if (query.publishState) params.set("publishState", query.publishState);
  if (query.unpaid) params.set("unpaid", query.unpaid);
  if (query.bulkImport) params.set("bulkImport", query.bulkImport);
  if (query.boosted) params.set("boosted", query.boosted);
  if (query.cityId) params.set("cityId", query.cityId);
  if (query.areaId) params.set("areaId", query.areaId);
  if (query.userId) params.set("userId", query.userId);
  if (query.createdFrom) params.set("createdFrom", query.createdFrom);
  if (query.createdTo) params.set("createdTo", query.createdTo);
  if (query.updatedFrom) params.set("updatedFrom", query.updatedFrom);
  if (query.updatedTo) params.set("updatedTo", query.updatedTo);
  if (query.sort) params.set("sort", query.sort);
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  if (query.limit) params.set("limit", String(query.limit));
  return params;
}

export function fetchAdminListings(accessToken: string, query: AdminListingsQuery): Promise<AdminListingsPage> {
  return authedBffFetch(accessToken, `/admin/listings?${adminListingsParams(query).toString()}`, { cache: "no-store" });
}

/** The Listings CSV export for these filters and this order, as the BFF's raw streaming response, so the file is never held in
 * memory here. */
export async function openListingsExport(accessToken: string, query: AdminListingsQuery): Promise<Response> {
  const ip = await clientIp();
  return fetch(`${BFF_URL}/admin/listings/export?${adminListingsParams(query).toString()}`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${accessToken}`, ...(ip ? { "X-Forwarded-For": ip } : undefined) },
  });
}

/** How many ads the same query would list. */
export async function fetchAdminListingCount(accessToken: string, query: AdminListingsQuery): Promise<number> {
  const path = `/admin/listings/count?${adminListingsParams(query).toString()}`;
  return (await authedBffFetch<{ total: number }>(accessToken, path, { cache: "no-store" })).total;
}

export function fetchCities(q?: string, all?: boolean): Promise<City[]> {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (all) params.set("all", "true");
  return bffFetch<City[]>(`/locations/cities?${params.toString()}`, { cache: "no-store" });
}

/** How long the full city list is reused. A city added since (cities are created when a new
 * listing resolves one) shows up in the filter dropdowns within this window. */
const CITY_LIST_TTL_MS = 10 * 60 * 1000;
let cityListCache: { fetchedAt: number; cities: Promise<City[]> } | null = null;

/** The full city list (758 rows, ~100 KB) for list screens' City filter dropdowns, kept in this
 * server process for CITY_LIST_TTL_MS instead of fetched from the BFF on every render. It was in
 * the critical path of every Listings load and filter change (0.2-1 s measured). See
 * docs/plans/admin-slow-load-investigation.md. The edit-listing form keeps using fetchCities
 * directly, so it always sees a city created moments ago. A failed fetch is not cached. */
export function fetchAllCitiesCached(): Promise<City[]> {
  const now = Date.now();
  if (cityListCache && now - cityListCache.fetchedAt < CITY_LIST_TTL_MS) return cityListCache.cities;
  const cities = fetchCities(undefined, true);
  const entry = { fetchedAt: now, cities };
  cityListCache = entry;
  cities.catch(() => {
    if (cityListCache === entry) cityListCache = null;
  });
  return cities;
}

export function fetchAreas(cityId: string, q?: string, all?: boolean): Promise<Area[]> {
  const params = new URLSearchParams({ cityId });
  if (q) params.set("q", q);
  if (all) params.set("all", "true");
  return bffFetch<Area[]>(`/locations/areas?${params.toString()}`, { cache: "no-store" });
}

export function searchUsers(accessToken: string, q: string, limit = 10): Promise<ListingOwnerDto[]> {
  const params = new URLSearchParams({ q, limit: String(limit) });
  return authedBffFetch(accessToken, `/admin/users/search?${params.toString()}`, { cache: "no-store" });
}

export function fetchListingById(accessToken: string, id: string): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/listings/${id}`, { cache: "no-store" });
}

export function setReviewed(accessToken: string, id: string, adminReviewed: boolean): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/admin/listings/${id}/review`, {
    method: "PATCH",
    body: JSON.stringify({ adminReviewed }),
  });
}

export function flagListing(accessToken: string, id: string, input: FlagListingInput): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/admin/listings/${id}/flag`, { method: "POST", body: JSON.stringify(input) });
}

export function approveListing(accessToken: string, id: string): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/admin/listings/${id}/approve`, { method: "POST" });
}

/** Admin override: publish a `pending_checkout` listing without Razorpay confirmation. */
export function forcePublishListing(accessToken: string, id: string): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/admin/listings/${id}/force-publish`, { method: "POST" });
}

/** What publishing the selected unpaid ads would do. Changes nothing. */
export function checkBulkPublish(accessToken: string, listingIds: string[]): Promise<BulkPublishCheckDto> {
  return authedBffFetch(accessToken, "/admin/listings/bulk-publish/check", {
    method: "POST",
    body: JSON.stringify({ listingIds }),
    cache: "no-store",
  });
}

/** Puts the selected unpaid ads live without payment — see BFF AdminService.bulkPublish. */
export function bulkPublishListings(accessToken: string, input: BulkPublishInput): Promise<SendPostedNotificationResponseDto> {
  return authedBffFetch(accessToken, "/admin/listings/bulk-publish", { method: "POST", body: JSON.stringify(input) });
}

/** One bulk action on the selected ads, with a result per ad — see BFF AdminService.bulkMarkReviewed / bulkDeactivate and
 * PendingCheckoutReminderJob.sendNow. */
export function runListingBulkAction(
  accessToken: string,
  path: "bulk-review" | "bulk-deactivate" | "bulk-payment-reminder",
  listingIds: string[],
): Promise<SendPostedNotificationResponseDto> {
  return authedBffFetch(accessToken, `/admin/listings/${path}`, { method: "POST", body: JSON.stringify({ listingIds }) });
}

/** Permanent hard-delete with full R2 + DB cleanup — see BFF ListingsService.deleteCompletely. */
/** How many admin test-scenario ads ("[TEST]" title, admin owner) exist — see BFF AdminService.countTestAds. */
export async function fetchTestAdCount(accessToken: string): Promise<number> {
  const result = await authedBffFetch<{ count: number }>(accessToken, "/admin/test-ads", { cache: "no-store" });
  return result.count;
}

export function deleteTestAds(accessToken: string): Promise<{ deleted: number; failed: number }> {
  return authedBffFetch(accessToken, "/admin/test-ads", { method: "DELETE" });
}

export function deleteListing(accessToken: string, id: string): Promise<void> {
  return authedBffFetch(accessToken, `/admin/listings/${id}`, { method: "DELETE" });
}

/** Deletes every listing the user owns (with asset cleanup), then anonymises the account — see
 * BFF AdminService.deleteUser. Rejected for admin accounts. */
export function deleteUser(accessToken: string, id: string): Promise<void> {
  return authedBffFetch(accessToken, `/admin/users/${id}`, { method: "DELETE" });
}

/** "View as user": a one-time code (2 minutes) the public site exchanges for a read-only,
 * 60-minute session as this user. See docs/plans/admin-view-as-user.md. */
export function startImpersonation(
  accessToken: string,
  userId: string,
  input: { reason: string; platform: ImpersonationPlatform },
): Promise<StartImpersonationResponse> {
  return authedBffFetch(accessToken, `/admin/users/${encodeURIComponent(userId)}/impersonate`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** The user page's "Viewed by staff" list, newest first. */
export function fetchImpersonations(accessToken: string, userId: string): Promise<ImpersonationSessionDto[]> {
  return authedBffFetch(accessToken, `/admin/users/${encodeURIComponent(userId)}/impersonations`);
}

export function endImpersonation(accessToken: string, sessionId: string): Promise<void> {
  return authedBffFetch(accessToken, `/admin/impersonations/${encodeURIComponent(sessionId)}/end`, { method: "POST" });
}

/** Combines two accounts an admin has judged to belong to the same person — see BFF
 * AccountMergeService.mergeAsAdmin. `winnerId` survives; `loserId`'s row is retained but
 * retired (never hard-deleted), its data relocated onto the winner. */
export function mergeUsers(
  accessToken: string,
  input: { winnerId: string; loserId: string; reason?: string },
): Promise<void> {
  return authedBffFetch(accessToken, `/admin/users/merge`, { method: "POST", body: JSON.stringify(input) });
}

export function grantAgentPro(
  accessToken: string,
  id: string,
  input: { months: number; reason: "founding_broker" },
): Promise<{ agentProUntil: string }> {
  return authedBffFetch(accessToken, `/admin/users/${id}/agent-pro-grant`, { method: "POST", body: JSON.stringify(input) });
}

export function setReraVerified(accessToken: string, id: string, verified: boolean): Promise<void> {
  return authedBffFetch(accessToken, `/admin/users/${id}/rera-verified`, {
    method: "PATCH",
    body: JSON.stringify({ verified }),
  });
}

/** Make admin / Revoke admin — see docs/plans/admin-grant-revoke-admin-role.md. */
export function setUserRole(accessToken: string, id: string, role: UserRole): Promise<{ role: UserRole }> {
  return authedBffFetch(accessToken, `/admin/users/${encodeURIComponent(id)}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

export function setListingStatus(accessToken: string, id: string, status: ListingStatus): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/admin/listings/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

/** Admin override of a listing's own content — the fields the owner's own edit form sends, plus
 * admin-only category/transactionType/cityId/areaId/areaName/lat/lng — via the admin-only
 * PATCH /admin/listings/:id (see ListingsService.updateAsAdmin). Only the fields actually being
 * changed need to be included — same partial-update semantics as the owner-facing update. See
 * docs/plans/admin-edit-location-and-category.md. */
export function updateListingAsAdmin(
  accessToken: string,
  id: string,
  input: AdminUpdateListingInput,
): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/admin/listings/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function rotateListingPhoto(
  accessToken: string,
  id: string,
  photoNo: number,
  turns: number,
): Promise<{ rotation: number }> {
  return authedBffFetch(accessToken, `/admin/listings/${id}/photos/${photoNo}/rotate`, {
    method: "POST",
    body: JSON.stringify({ turns }),
  });
}

export function setCoverPhoto(
  accessToken: string,
  id: string,
  photoNo: number,
): Promise<{ displayOrder: number }> {
  return authedBffFetch(accessToken, `/admin/listings/${id}/photos/${photoNo}/set-cover`, { method: "POST" });
}

/** The listing's moderation thread, or `id: null` when nothing has been sent in it yet. Never creates one. */
export function fetchThread(accessToken: string, listingId: string): Promise<{ id: string | null }> {
  return authedBffFetch(accessToken, `/admin/listings/${listingId}/thread`, { cache: "no-store" });
}

/** Creates the thread if there is none yet. Only for the moment a message is sent. */
export function createThread(accessToken: string, listingId: string): Promise<{ id: string }> {
  return authedBffFetch(accessToken, `/admin/listings/${listingId}/thread`, { method: "POST" });
}

export function fetchConversations(accessToken: string): Promise<ConversationSummaryDto[]> {
  return authedBffFetch(accessToken, "/conversations", { cache: "no-store" });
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

export function fetchListingOwner(accessToken: string, listingId: string): Promise<ListingOwnerDto | null> {
  return authedBffFetch(accessToken, `/admin/listings/${listingId}/owner`, { cache: "no-store" });
}

export function fetchListingEngagement(
  accessToken: string,
  listingId: string,
  query: { offset?: number; limit?: number } = {},
): Promise<ListingEngagementPage> {
  const params = new URLSearchParams();
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  if (query.limit) params.set("limit", String(query.limit));
  return authedBffFetch(accessToken, `/admin/listings/${listingId}/engagement?${params.toString()}`, {
    cache: "no-store",
  });
}

export function fetchListingEditHistory(
  accessToken: string,
  listingId: string,
  query: { offset?: number; limit?: number } = {},
): Promise<ListingEditLogPage> {
  const params = new URLSearchParams();
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  if (query.limit) params.set("limit", String(query.limit));
  return authedBffFetch(accessToken, `/admin/listings/${listingId}/edit-history?${params.toString()}`, {
    cache: "no-store",
  });
}

export function fetchListingNotificationHistory(
  accessToken: string,
  listingId: string,
): Promise<NotificationLogEntryDto[]> {
  return authedBffFetch(accessToken, `/admin/listings/${listingId}/notifications`, {
    cache: "no-store",
  });
}

/** The admin Messages screen: every conversation, with filters. `from`/`to` are full ISO instants (IST day
 * bounds), like the other list screens. */
export interface AdminConversationsQuery {
  type?: "inquiry" | "moderation" | "announcement" | "any";
  from?: string;
  to?: string;
  userId?: string;
  listingId?: string;
  q?: string;
  offset?: number;
  limit?: number;
}

export function fetchAdminConversations(
  accessToken: string,
  query: AdminConversationsQuery = {},
): Promise<AdminConversationRowsPage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/conversations?${params.toString()}`, { cache: "no-store" });
}

/** Filters for the admin Feedback screen (the poster feedback of docs/plans/post-ad-experience-feedback.md); `from`/`to` are full ISO strings. */
export interface PostFeedbackQuery {
  from?: string;
  to?: string;
  rating?: number;
  band?: "low";
  difficulty?: string;
  source?: string;
  category?: string;
  platform?: "web" | "app";
  hasText?: "yes";
  canContact?: "yes";
  listingId?: string;
  userId?: string;
  offset?: number;
  limit?: number;
}

export function fetchAdminPostFeedback(accessToken: string, query: PostFeedbackQuery = {}): Promise<AdminPostFeedbackPage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/feedback/post?${params.toString()}`, { cache: "no-store" });
}

export function fetchAdminBuilderLeads(accessToken: string, query: { offset: number; limit: number }): Promise<AdminBuilderLeadPage> {
  return authedBffFetch(accessToken, `/admin/builder-leads?offset=${query.offset}&limit=${query.limit}`, { cache: "no-store" });
}

export function fetchAnyConversationMessages(accessToken: string, conversationId: string): Promise<MessageDto[]> {
  return authedBffFetch(accessToken, `/admin/conversations/${encodeURIComponent(conversationId)}/messages`, {
    cache: "no-store",
  });
}

export function fetchListingConversations(
  accessToken: string,
  listingId: string,
  query: { offset?: number; limit?: number } = {},
): Promise<AdminConversationsPage> {
  const params = new URLSearchParams();
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  if (query.limit) params.set("limit", String(query.limit));
  return authedBffFetch(accessToken, `/admin/listings/${listingId}/conversations?${params.toString()}`, {
    cache: "no-store",
  });
}

export function fetchListingConversationMessages(
  accessToken: string,
  listingId: string,
  conversationId: string,
): Promise<MessageDto[]> {
  return authedBffFetch(
    accessToken,
    `/admin/listings/${listingId}/conversations/${conversationId}/messages`,
    { cache: "no-store" },
  );
}

export interface RecentLoginsQuery {
  offset?: number;
  from?: string;
  to?: string;
  userId?: string;
  search?: string;
  method?: LoginMethod;
  isNewUser?: boolean;
  hasPostedAd?: boolean;
  sort?: AdminLoginSort;
  limit?: number;
}

export function fetchRecentLogins(accessToken: string, query: RecentLoginsQuery = {}): Promise<UserLoginSummariesPage> {
  const params = new URLSearchParams();
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.userId) params.set("userId", query.userId);
  if (query.search) params.set("search", query.search);
  if (query.method) params.set("method", query.method);
  if (query.isNewUser !== undefined) params.set("isNewUser", String(query.isNewUser));
  if (query.hasPostedAd !== undefined) params.set("hasPostedAd", String(query.hasPostedAd));
  if (query.sort) params.set("sort", query.sort);
  if (query.limit) params.set("limit", String(query.limit));
  return authedBffFetch(accessToken, `/admin/logins?${params.toString()}`, { cache: "no-store" });
}

export function fetchUserLoginHistory(
  accessToken: string,
  userId: string,
  query: { offset?: number; limit?: number } = {},
): Promise<UserLoginHistoryPage> {
  const params = new URLSearchParams();
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  if (query.limit) params.set("limit", String(query.limit));
  return authedBffFetch(accessToken, `/admin/users/${userId}/login-history?${params.toString()}`, {
    cache: "no-store",
  });
}

export interface PageVisitsQuery {
  offset?: number;
  /** Full ISO instants — the page turns its date pickers into day bounds in the market's zone (`+05:30` for India). */
  from?: string;
  to?: string;
  userId?: string;
  /** `anonymous`/`logged_in` are mutually exclusive with `userId` in the admin page's UI. */
  identity?: AdminPageVisitIdentity;
  traffic?: AdminPageVisitTraffic;
  /** `any`, `ad`, `featured`, `purchased` or `active`: keep only visits with that row highlight. */
  highlight?: string;
  /** `user` folds one account's sessions into a row. */
  groupBy?: "user" | "user_day";
  deviceType?: DeviceType;
  os?: OsFamily | "unknown";
  source?: string;
  medium?: string;
  ip?: string;
  /** A Google Ads campaign id, or `none` for visits that did not come from an ad. */
  campaignId?: string;
  /** A Google Ads ad group id, or `none`. */
  adGroupId?: string;
  landingPath?: string;
  /** Matches any page view in the session, not just the landing page — see ListPageVisitsDto. */
  pagePath?: string;
  city?: string;
  region?: string;
  country?: string;
  /** Matches `Visit.user.email` — see ListPageVisitsDto's own doc comment for the
   * Visit.userId-only scope limitation. */
  email?: string;
  /** Matches `Visit.user.phone`. Same scope limitation as `email` above. */
  phone?: string;
  sort?: AdminPageVisitSort;
  limit?: number;
}

export function fetchPageVisitAdOptions(accessToken: string): Promise<PageVisitAdOptionsDto> {
  return authedBffFetch(accessToken, "/admin/page-visits/ad-options", { cache: "no-store" });
}

export function fetchPageVisits(accessToken: string, query: PageVisitsQuery = {}): Promise<PageVisitsPage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/page-visits?${params.toString()}`, { cache: "no-store" });
}

/** The Page visits CSV export (B7) for these filters, as the BFF's raw streaming response: the admin route passes the
 * body and its file name straight through rather than reading 50k rows into memory. Paging is ignored; sort is kept. */
export async function openPageVisitExport(accessToken: string, query: Omit<PageVisitsQuery, "offset" | "limit">): Promise<Response> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (key === "groupBy") continue; // the export is always one row per session
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const ip = await clientIp();
  return fetch(`${BFF_URL}/admin/page-visits/export?${params.toString()}`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${accessToken}`, ...(ip ? { "X-Forwarded-For": ip } : undefined) },
  });
}

/** The figures above the Page visits table, for the same filters as `fetchPageVisits` (paging and sort are ignored). */
export function fetchPageVisitSummary(accessToken: string, query: PageVisitsQuery = {}): Promise<PageVisitSummaryDto> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (key === "offset" || key === "limit" || key === "sort") continue;
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/page-visits/summary?${params.toString()}`, { cache: "no-store" });
}

/** docs/plans/admin-listing-performance-screen.md. `createdFrom`/`createdTo` are full ISO
 * instants — the page turns its date pickers into day bounds in the market's zone (`+05:30` for India), same as PageVisitsQuery
 * does for `from`/`to`. */
export interface ListingPerformanceQuery {
  cityId?: string;
  areaId?: string;
  createdFrom?: string;
  createdTo?: string;
  sort?: ListingPerformanceSort;
  offset?: number;
  limit?: number;
}

export function fetchListingPerformance(
  accessToken: string,
  query: ListingPerformanceQuery = {},
): Promise<ListingPerformancePage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/listings/performance?${params.toString()}`, { cache: "no-store" });
}

export function fetchSessionTrail(accessToken: string, sessionId: string): Promise<SessionTrailDto> {
  return authedBffFetch(accessToken, `/admin/page-visits/${encodeURIComponent(sessionId)}/trail`, { cache: "no-store" });
}

export interface PostFunnelQuery {
  /** Full ISO instants — the page turns its date pickers into day bounds in the market's zone (`+05:30` for India), same
   * convention as PageVisitsQuery. */
  from?: string;
  to?: string;
  entry?: PostEntrySource;
  platform?: "web" | "app";
  loggedIn?: "yes" | "no";
  /** Where the visit's IP geolocates: `other` is every non-India session, including ones with no geolocation. */
  country?: "india" | "other";
  /** Which Details form the session saw: the original (`v1`) or the redesign (`v2`). Sessions from before it was recorded match neither. */
  variant?: "v1" | "v2" | "guided";
  /** Which location step the session saw: the map moves (`move`) or the pin does (`pin`). */
  map?: "move" | "pin";
}

export function fetchPostFunnel(accessToken: string, query: PostFunnelQuery = {}): Promise<PostFunnelDto> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/post-funnel?${params.toString()}`, { cache: "no-store" });
}

export function fetchPostDetailsBlockers(accessToken: string, query: PostFunnelQuery = {}): Promise<PostDetailsBlockersDto> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/post-funnel/details?${params.toString()}`, { cache: "no-store" });
}

export interface PaymentsQuery {
  offset?: number;
  /** Full ISO instants — the page turns its date pickers into day bounds in the market's zone (`+05:30` for India). */
  from?: string;
  to?: string;
  userId?: string;
  /** One listing's purchases (the admin listing page's Purchases panel). */
  listingId?: string;
  purpose?: PaymentPurpose;
  status?: PaymentStatus;
  /** Razorpay (web, Android) or Apple (iOS In-App Purchase). */
  provider?: "razorpay" | "apple";
  listingTitle?: string;
  source?: PurchaseSource;
  sort?: AdminPaymentSort;
  limit?: number;
}

export function fetchPayments(accessToken: string, query: PaymentsQuery = {}): Promise<AdminPaymentsPage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/payments?${params.toString()}`, { cache: "no-store" });
}

export function fetchUserActivity(accessToken: string, userId: string): Promise<UserActivityDto> {
  return authedBffFetch(accessToken, `/admin/users/${userId}/activity`, { cache: "no-store" });
}

export function fetchUserSavedSearches(accessToken: string, userId: string): Promise<AdminSavedSearchDto[]> {
  return authedBffFetch(accessToken, `/admin/users/${userId}/saved-searches`, { cache: "no-store" });
}

export function updateUserSavedSearch(
  accessToken: string,
  userId: string,
  searchId: string,
  input: AdminUpdateSavedSearchInput,
): Promise<AdminSavedSearchDto> {
  return authedBffFetch(accessToken, `/admin/users/${userId}/saved-searches/${searchId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteUserSavedSearch(accessToken: string, userId: string, searchId: string): Promise<void> {
  return authedBffFetch(accessToken, `/admin/users/${userId}/saved-searches/${searchId}`, { method: "DELETE" });
}

export interface AdminUsersQuery {
  offset?: number;
  from?: string;
  to?: string;
  q?: string;
  name?: string;
  phone?: string;
  email?: string;
  city?: string;
  minLiveListings?: number;
  maxLiveListings?: number;
  minContactRevealsLeft?: number;
  maxContactRevealsLeft?: number;
  role?: UserRole;
  welcomed?: "yes" | "no";
  /** `purchased`, `active` or `never`: the same rules as the Users row highlights. */
  purchase?: "purchased" | "active" | "never";
  sellerType?: "owner" | "agent" | "unset";
  sort?: AdminUserSort;
  limit?: number;
}

export function fetchUsers(accessToken: string, query: AdminUsersQuery = {}): Promise<AdminUsersPage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/users?${params.toString()}`, { cache: "no-store" });
}

export function sendWelcome(accessToken: string, input: SendWelcomeInput): Promise<SendWelcomeResponseDto> {
  return authedBffFetch(accessToken, "/admin/users/welcome", { method: "POST", body: JSON.stringify(input) });
}

/** Admin-triggered (re)send of the "your ad is live" acknowledgement for listings whose
 * creation-time send never landed — see AdminService.sendPostedNotification. */
export function sendPostedNotification(
  accessToken: string,
  input: SendPostedNotificationInput,
): Promise<SendPostedNotificationResponseDto> {
  return authedBffFetch(accessToken, "/admin/listings/notify-posted", { method: "POST", body: JSON.stringify(input) });
}

/** Promotes Boost and Instant Alerts to the owners of the selected live ads — see
 * AdminService.sendBoostPromotion for the cooldown and skip rules. */
export function sendBoostPromotion(
  accessToken: string,
  input: SendPostedNotificationInput,
): Promise<SendPostedNotificationResponseDto> {
  return authedBffFetch(accessToken, "/admin/listings/notify-boost-promotion", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** The same Boost promotion delivered as an in-app "Bhavano Admin" message in the owner's inbox
 * (free; has its own cooldown, separate from the email/WhatsApp one) — see
 * AdminService.sendBoostPromotion. */
export function sendBoostMessage(
  accessToken: string,
  input: SendPostedNotificationInput,
): Promise<SendPostedNotificationResponseDto> {
  return authedBffFetch(accessToken, "/admin/listings/notify-boost-message", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchRateLimitSettings(accessToken: string): Promise<RateLimitSettingsDto> {
  return authedBffFetch(accessToken, "/admin/rate-limits", { cache: "no-store" });
}

export function updateRateLimitSettings(accessToken: string, input: RateLimitSettingsDto): Promise<RateLimitSettingsDto> {
  return authedBffFetch(accessToken, "/admin/rate-limits", { method: "PATCH", body: JSON.stringify(input) });
}

/** Free Featured days for one live ad (BFF PaymentsService.grantFreeBoost). */
export function grantBoost(
  accessToken: string,
  listingId: string,
  body: { days: 7 | 15 | 30; reason: string },
): Promise<{ paymentId: string; boostedUntil: string; listingExpiresAt: string }> {
  return authedBffFetch(accessToken, `/admin/listings/${listingId}/grant-boost`, { method: "POST", body: JSON.stringify(body) });
}

export function revokeBoost(accessToken: string, listingId: string): Promise<{ success: true }> {
  return authedBffFetch(accessToken, `/admin/listings/${listingId}/revoke-boost`, { method: "POST" });
}

export function fetchSearchDemand(
  accessToken: string,
  query: { days?: number; limit?: number } = {},
): Promise<SearchDemandPage> {
  const params = new URLSearchParams();
  if (query.days !== undefined) params.set("days", String(query.days));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  return authedBffFetch(accessToken, `/admin/search-demand?${params.toString()}`, { cache: "no-store" });
}

export function fetchPostedConfirmationSettings(accessToken: string): Promise<PostedConfirmationSettingsDto> {
  return authedBffFetch(accessToken, "/admin/posted-confirmation-settings", { cache: "no-store" });
}

export function updatePostedConfirmationSettings(
  accessToken: string,
  input: PostedConfirmationSettingsDto,
): Promise<PostedConfirmationSettingsDto> {
  return authedBffFetch(accessToken, "/admin/posted-confirmation-settings", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function fetchSeekerContactSettings(accessToken: string): Promise<SeekerContactSettingsDto> {
  return authedBffFetch(accessToken, "/admin/seeker-contact-settings", { cache: "no-store" });
}

export function updateSeekerContactSettings(accessToken: string, input: SeekerContactSettingsDto): Promise<SeekerContactSettingsDto> {
  return authedBffFetch(accessToken, "/admin/seeker-contact-settings", { method: "PATCH", body: JSON.stringify(input) });
}

export function fetchCallbackRequestAdmin(accessToken: string): Promise<CallbackRequestAdminDto> {
  return authedBffFetch(accessToken, "/admin/callback-request-settings", { cache: "no-store" });
}

export function updateCallbackRequestSettings(accessToken: string, input: CallbackRequestSettingsDto): Promise<CallbackRequestSettingsDto> {
  return authedBffFetch(accessToken, "/admin/callback-request-settings", { method: "PATCH", body: JSON.stringify(input) });
}

export function fetchFeaturedUpsellSettings(accessToken: string): Promise<FeaturedUpsellSettingsDto> {
  return authedBffFetch(accessToken, "/admin/featured-upsell-settings", { cache: "no-store" });
}

export function updateFeaturedUpsellSettings(accessToken: string, input: FeaturedUpsellSettingsDto): Promise<FeaturedUpsellSettingsDto> {
  return authedBffFetch(accessToken, "/admin/featured-upsell-settings", { method: "PATCH", body: JSON.stringify(input) });
}

export function fetchOwnerAlertSettings(accessToken: string): Promise<OwnerAlertSettingsDto> {
  return authedBffFetch(accessToken, "/admin/owner-alert-settings", { cache: "no-store" });
}

export function updateOwnerAlertSettings(accessToken: string, input: OwnerAlertSettingsDto): Promise<OwnerAlertSettingsDto> {
  return authedBffFetch(accessToken, "/admin/owner-alert-settings", { method: "PATCH", body: JSON.stringify(input) });
}

export function fetchLoginSettings(accessToken: string): Promise<LoginSettingsDto> {
  return authedBffFetch(accessToken, "/admin/login-settings", { cache: "no-store" });
}

export function fetchMoveToMobileAudience(accessToken: string): Promise<MoveToMobileAudienceDto> {
  return authedBffFetch(accessToken, "/admin/move-to-mobile/audience", { cache: "no-store" });
}

export function sendMoveToMobile(accessToken: string, deadline?: string): Promise<MoveToMobileSendResultDto> {
  return authedBffFetch(accessToken, "/admin/move-to-mobile/send", { method: "POST", body: JSON.stringify({ deadline }) });
}

export function updateLoginSettings(accessToken: string, input: LoginSettingsDto): Promise<LoginSettingsDto> {
  return authedBffFetch(accessToken, "/admin/login-settings", { method: "PATCH", body: JSON.stringify(input) });
}

export function fetchReminderSettings(accessToken: string): Promise<ReminderSettingsDto> {
  return authedBffFetch(accessToken, "/admin/reminder-settings", { cache: "no-store" });
}

export function updateReminderSettings(accessToken: string, input: ReminderSettingsDto): Promise<ReminderSettingsDto> {
  return authedBffFetch(accessToken, "/admin/reminder-settings", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function fetchSavedSearchSettings(accessToken: string): Promise<SavedSearchSettingsDto> {
  return authedBffFetch(accessToken, "/admin/saved-search-settings", { cache: "no-store" });
}

export function updateSavedSearchSettings(
  accessToken: string,
  input: SavedSearchSettingsDto,
): Promise<SavedSearchSettingsDto> {
  return authedBffFetch(accessToken, "/admin/saved-search-settings", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function fetchRequirements(
  accessToken: string,
  query: { status?: RequirementStatus; offset?: number; limit?: number } = {},
): Promise<AdminRequirementsPage> {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  return authedBffFetch(accessToken, `/admin/requirements?${params.toString()}`, { cache: "no-store" });
}

export function updateRequirement(
  accessToken: string,
  id: string,
  input: { status?: RequirementStatus; adminNote?: string },
): Promise<void> {
  return authedBffFetch(accessToken, `/admin/requirements/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function fetchContactRevealSettings(accessToken: string): Promise<ContactRevealSettingsDto> {
  return authedBffFetch(accessToken, "/admin/contact-reveal-settings", { cache: "no-store" });
}

export function updateContactRevealSettings(
  accessToken: string,
  input: ContactRevealSettingsDto,
): Promise<ContactRevealSettingsDto> {
  return authedBffFetch(accessToken, "/admin/contact-reveal-settings", { method: "PATCH", body: JSON.stringify(input) });
}

export function fetchReferralSettings(accessToken: string): Promise<ReferralSettingsDto> {
  return authedBffFetch(accessToken, "/admin/referral-settings", { cache: "no-store" });
}

export function updateReferralSettings(accessToken: string, input: ReferralSettingsDto): Promise<ReferralSettingsDto> {
  return authedBffFetch(accessToken, "/admin/referral-settings", { method: "PATCH", body: JSON.stringify(input) });
}

export function fetchReferrals(
  accessToken: string,
  query: { status?: ReferralStatus; frozen?: boolean; referrerId?: string; offset?: number; limit?: number } = {},
): Promise<AdminReferralsPage> {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.frozen) params.set("frozen", "true");
  if (query.referrerId) params.set("referrerId", query.referrerId);
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  return authedBffFetch(accessToken, `/admin/referrals?${params.toString()}`, { cache: "no-store" });
}

export function fetchReferralFunnel(accessToken: string, sinceDays?: number): Promise<ReferralFunnelDto> {
  const qs = sinceDays ? `?sinceDays=${sinceDays}` : "";
  return authedBffFetch(accessToken, `/admin/referrals/funnel${qs}`, { cache: "no-store" });
}

export function fetchReferral(accessToken: string, id: string): Promise<AdminReferralDetailDto> {
  return authedBffFetch(accessToken, `/admin/referrals/${id}`, { cache: "no-store" });
}

export function approveReferral(accessToken: string, id: string, note?: string): Promise<AdminReferralDetailDto> {
  return authedBffFetch(accessToken, `/admin/referrals/${id}/approve`, { method: "POST", body: JSON.stringify({ note }) });
}

export function reverseReferral(accessToken: string, id: string, reason: string): Promise<AdminReferralDetailDto> {
  return authedBffFetch(accessToken, `/admin/referrals/${id}/reverse`, { method: "POST", body: JSON.stringify({ reason }) });
}

export function freezeReferrals(accessToken: string, userId: string, reason: string): Promise<void> {
  return authedBffFetch(accessToken, `/admin/users/${userId}/referral-freeze`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function unfreezeReferrals(accessToken: string, userId: string, note?: string): Promise<void> {
  return authedBffFetch(accessToken, `/admin/users/${userId}/referral-unfreeze`, {
    method: "POST",
    body: JSON.stringify({ note }),
  });
}

export interface CampaignAnalyticsQuery {
  from?: string;
  to?: string;
  groupBy?: CampaignAnalyticsGroupByDto;
  traffic?: "humans" | "js_confirmed" | "any" | "bots" | "unclassified";
  platform?: "any" | "web" | "app";
  deviceType?: string;
  paid?: "any" | "paid" | "google" | "meta" | "organic";
  converted?: "any" | "yes" | "no";
  /** `first_click` credits sign-ups, posts and payments to the person's first landing instead of the visit they followed. */
  attribution?: "visit" | "first_click";
  campaignId?: string;
  adGroupId?: string;
  search?: string;
  minVisits?: number;
  sort?: string;
}

/** Visits by campaign / ad group / ad / source / landing page, and what each went on to do. */
export function fetchCampaignAnalytics(accessToken: string, query: CampaignAnalyticsQuery = {}): Promise<CampaignAnalyticsDto> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "" && !(typeof value === "number" && Number.isNaN(value))) params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/analytics/campaigns?${params.toString()}`, { cache: "no-store" });
}

export interface AdsAndSalesQuery {
  from?: string;
  to?: string;
  bucket?: AdsAndSalesBucket;
  /** Google Ads campaign ids, comma separated. */
  campaigns?: string;
  compare?: "previous" | "off";
  yearStartMonth?: "1" | "4";
}

/** Google Ads spend and sales over time. */
export function fetchAdsAndSales(accessToken: string, query: AdsAndSalesQuery): Promise<AdsAndSalesDto> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
  return authedBffFetch(accessToken, `/admin/analytics/ads-and-sales?${params.toString()}`, { cache: "no-store" });
}

/** Visits, sign-ups, listings, payments and sales by channel over time. */
export function fetchChannels(accessToken: string, query: AdsAndSalesQuery): Promise<ChannelsDto> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
  return authedBffFetch(accessToken, `/admin/analytics/channels?${params.toString()}`, { cache: "no-store" });
}

/** The CSV for these filters, as the BFF's raw response: the admin route passes the body and file name on. */
export async function openAdsAndSalesExport(accessToken: string, query: AdsAndSalesQuery): Promise<Response> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
  const ip = await clientIp();
  return fetch(`${BFF_URL}/admin/analytics/ads-and-sales/export?${params.toString()}`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${accessToken}`, ...(ip ? { "X-Forwarded-For": ip } : undefined) },
  });
}

export function fetchAppVersionSettings(accessToken: string): Promise<AppVersionSettingsDto> {
  return authedBffFetch(accessToken, "/admin/app-version-settings", { cache: "no-store" });
}

export function updateAppVersionSettings(
  accessToken: string,
  input: AppVersionSettingsDto,
): Promise<AppVersionSettingsDto> {
  return authedBffFetch(accessToken, "/admin/app-version-settings", { method: "PATCH", body: JSON.stringify(input) });
}

export function fetchLoginNudgeSettings(accessToken: string): Promise<LoginNudgeSettingsDto> {
  return authedBffFetch(accessToken, "/admin/login-nudge-settings", { cache: "no-store" });
}

export function updateLoginNudgeSettings(
  accessToken: string,
  input: LoginNudgeSettingsDto,
): Promise<LoginNudgeSettingsDto> {
  return authedBffFetch(accessToken, "/admin/login-nudge-settings", { method: "PATCH", body: JSON.stringify(input) });
}

/** Share of visitors (0 to 100) who get the redesigned post-ad Details form. See docs/plans/post-ad-simpler-form.md. */
export interface PostFormSettings {
  v2Percent: number;
  guidedPercent: number;
  /** Share of Android and iPhone installs that get the guided questions. */
  appGuidedPercent: number;
  /** Share of website visitors whose location step moves the map under a fixed pin. */
  mapMovePercent: number;
}

export function fetchPostFormSettings(accessToken: string): Promise<PostFormSettings> {
  return authedBffFetch(accessToken, "/admin/post-form-settings", { cache: "no-store" });
}

export function updatePostFormSettings(accessToken: string, input: PostFormSettings): Promise<PostFormSettings> {
  return authedBffFetch(accessToken, "/admin/post-form-settings", { method: "PATCH", body: JSON.stringify(input) });
}

export function fetchBoostPricingSettings(accessToken: string): Promise<BoostPriceSettings> {
  return authedBffFetch(accessToken, "/admin/boost-pricing", { cache: "no-store" });
}

export function updateBoostPricingSettings(
  accessToken: string,
  input: BoostPriceSettings,
): Promise<BoostPriceSettings> {
  return authedBffFetch(accessToken, "/admin/boost-pricing", { method: "PATCH", body: JSON.stringify(input) });
}

export function fetchSubscriptionPlanSettings(accessToken: string): Promise<SubscriptionPlanSettings> {
  return authedBffFetch(accessToken, "/admin/subscription-plans", { cache: "no-store" });
}

export function updateSubscriptionPlanSettings(
  accessToken: string,
  input: SubscriptionPlanSettings,
): Promise<SubscriptionPlanSettings> {
  return authedBffFetch(accessToken, "/admin/subscription-plans", { method: "PATCH", body: JSON.stringify(input) });
}

export function fetchInstantAlertsPricingSettings(accessToken: string): Promise<InstantAlertsPriceSettings> {
  return authedBffFetch(accessToken, "/admin/instant-alerts-pricing", { cache: "no-store" });
}

export function updateInstantAlertsPricingSettings(
  accessToken: string,
  input: InstantAlertsPriceSettings,
): Promise<InstantAlertsPriceSettings> {
  return authedBffFetch(accessToken, "/admin/instant-alerts-pricing", { method: "PATCH", body: JSON.stringify(input) });
}

export function fetchPlatformFeeSettings(accessToken: string): Promise<import("@bhavano/types/platformFeePricing").PlatformFeeSettings> {
  return authedBffFetch(accessToken, "/admin/platform-fee", { cache: "no-store" });
}

/** iPhone prices at Apple against the given fees, or the saved ones. */
export function fetchApplePrices(
  accessToken: string,
  fees?: { property: number; other: number },
): Promise<import("@bhavano/types/applePrices").ApplePrices> {
  const query = fees ? `?property=${fees.property}&other=${fees.other}` : "";
  return authedBffFetch(accessToken, `/admin/apple-prices${query}`, { cache: "no-store" });
}

/** Sends the saved fee to Apple, for every product that differs or for one. */
export function updateApplePrices(
  accessToken: string,
  productId?: string,
): Promise<import("@bhavano/types/applePrices").ApplePrices> {
  return authedBffFetch(accessToken, "/admin/apple-prices", { method: "POST", body: JSON.stringify(productId ? { productId } : {}) });
}

export function updatePlatformFeeSettings(
  accessToken: string,
  input: import("@bhavano/types/platformFeePricing").PlatformFeeSettings,
): Promise<import("@bhavano/types/platformFeePricing").PlatformFeeSettings> {
  return authedBffFetch(accessToken, "/admin/platform-fee", { method: "PATCH", body: JSON.stringify(input) });
}

export async function fetchUnpaidAdReleaseSettings(accessToken: string): Promise<UnpaidAdReleaseSettings> {
  return authedBffFetch(accessToken, "/admin/unpaid-ad-release", { cache: "no-store" });
}

export async function updateUnpaidAdReleaseSettings(
  accessToken: string,
  input: UnpaidAdReleaseInput,
): Promise<UnpaidAdReleaseSettings> {
  return authedBffFetch(accessToken, "/admin/unpaid-ad-release", { method: "PATCH", body: JSON.stringify(input) });
}

export interface ListDiscountCodesQuery {
  offset?: number;
  limit?: number;
}

export function fetchDiscountCodes(
  accessToken: string,
  query: ListDiscountCodesQuery = {},
): Promise<AdminDiscountCodesPage> {
  const params = new URLSearchParams();
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  if (query.limit) params.set("limit", String(query.limit));
  return authedBffFetch(accessToken, `/admin/discount-codes?${params.toString()}`, { cache: "no-store" });
}

export function createDiscountCode(accessToken: string, input: CreateDiscountCodeInput): Promise<DiscountCodeDto> {
  return authedBffFetch(accessToken, "/admin/discount-codes", { method: "POST", body: JSON.stringify(input) });
}

export function setDiscountCodeActive(accessToken: string, id: string, active: boolean): Promise<DiscountCodeDto> {
  return authedBffFetch(accessToken, `/admin/discount-codes/${id}`, { method: "PATCH", body: JSON.stringify({ active }) });
}

// --- Outreach / campaigns ---------------------------------------------------

export interface ListOutreachContactsQuery {
  offset?: number;
  limit?: number;
  search?: string;
  cityId?: string;
  areaId?: string;
  status?: string;
  businessCategory?: string;
  placesFetchLogId?: string;
  consentState?: string;
  hasListing?: string;
  notificationStatus?: string;
  sort?: string;
}

export function fetchOutreachContacts(
  accessToken: string,
  query: ListOutreachContactsQuery = {},
): Promise<OutreachContactsPage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value != null && value !== "") params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/outreach/contacts?${params.toString()}`, { cache: "no-store" });
}

export interface ClaimReminderAudienceQuery {
  cityId?: string;
  areaId?: string;
  status?: string;
  businessCategory?: string;
  placesFetchLogId?: string;
  reminderNumber?: number;
  minDaysSinceLast?: number;
  limit?: number;
}

export interface ClaimReminderAudience {
  total: number;
  items: { id: string; name: string }[];
}

/** Who a second/third claim message would go to, for the given filters. Sends nothing. */
export function fetchClaimReminderAudience(
  accessToken: string,
  query: ClaimReminderAudienceQuery,
): Promise<ClaimReminderAudience> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value != null && value !== "") params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/outreach/contacts/claim-reminder-audience?${params.toString()}`, {
    cache: "no-store",
  });
}

/** Distinct businessCategory values actually present, for the filter dropdown — see
 * OutreachService.listBusinessCategories's doc comment for why this stays derived from data
 * rather than a hardcoded list. */
export function fetchOutreachContactCategories(accessToken: string): Promise<string[]> {
  return authedBffFetch(accessToken, "/admin/outreach/contacts/categories", { cache: "no-store" });
}

export function importOutreachContacts(
  accessToken: string,
  input: ImportOutreachContactsInput,
): Promise<ImportOutreachContactsResult> {
  return authedBffFetch(accessToken, "/admin/outreach/contacts/import", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function optOutContact(accessToken: string, contactId: string, reason?: string): Promise<{ success: true }> {
  return authedBffFetch(accessToken, `/admin/outreach/contacts/${contactId}/opt-out`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function sendClaimVerification(
  accessToken: string,
  contactId: string,
): Promise<{ sent: boolean; channels: ClaimSource[]; reason?: string }> {
  return authedBffFetch(accessToken, `/admin/outreach/contacts/${contactId}/send-claim-verification`, {
    method: "POST",
  });
}

export function createListingFromContact(accessToken: string, contactId: string): Promise<ListingDetailDto> {
  return authedBffFetch(accessToken, `/admin/outreach/contacts/${contactId}/create-listing`, {
    method: "POST",
  });
}

export function fetchPlacesFetchLog(
  accessToken: string,
  query: { offset?: number; limit?: number; cityId?: string; businessCategory?: string } = {},
): Promise<PlacesFetchLogPage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value != null && value !== "") params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/outreach/places-fetch-log?${params.toString()}`, {
    cache: "no-store",
  });
}

export function fetchCampaigns(
  accessToken: string,
  query: { offset?: number; limit?: number } = {},
): Promise<OutreachCampaignsPage> {
  const params = new URLSearchParams();
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  if (query.limit) params.set("limit", String(query.limit));
  return authedBffFetch(accessToken, `/admin/outreach/campaigns?${params.toString()}`, { cache: "no-store" });
}

export function fetchCampaign(accessToken: string, id: string): Promise<OutreachCampaignDto> {
  return authedBffFetch(accessToken, `/admin/outreach/campaigns/${id}`, { cache: "no-store" });
}

export function createCampaign(
  accessToken: string,
  input: CreateOutreachCampaignInput,
): Promise<OutreachCampaignDto> {
  return authedBffFetch(accessToken, "/admin/outreach/campaigns", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateCampaign(
  accessToken: string,
  id: string,
  input: UpdateOutreachCampaignInput,
): Promise<OutreachCampaignDto> {
  return authedBffFetch(accessToken, `/admin/outreach/campaigns/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function previewCampaign(accessToken: string, id: string): Promise<CampaignPreviewDto> {
  return authedBffFetch(accessToken, `/admin/outreach/campaigns/${id}/preview`, { cache: "no-store" });
}

export function runCampaign(
  accessToken: string,
  id: string,
): Promise<{ sent: number; failed: number; skipped: number }> {
  return authedBffFetch(accessToken, `/admin/outreach/campaigns/${id}/run`, { method: "POST" });
}

export interface DeliveryReportResult {
  matched: number;
  unmatched: number;
  delivered: number;
  failed: number;
  pending: number;
  blocked: number;
}

export function applyDeliveryReport(
  accessToken: string,
  input: { rows: { requestId: string; status: string; failureReason?: string; deliveredAt?: string }[]; blockUnexplainedFailures: boolean },
): Promise<DeliveryReportResult> {
  return authedBffFetch(accessToken, "/admin/outreach/delivery-report", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function resetCampaignRun(accessToken: string, id: string): Promise<{ reset: number }> {
  return authedBffFetch(accessToken, `/admin/outreach/campaigns/${id}/reset-run`, { method: "POST" });
}

export function fetchCampaignSends(
  accessToken: string,
  query: { offset?: number; limit?: number; campaignId?: string; contactId?: string } = {},
): Promise<CampaignSendsPage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value != null && value !== "") params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/outreach/sends?${params.toString()}`, { cache: "no-store" });
}

export function fetchClaimVerificationSends(
  accessToken: string,
  contactId: string,
): Promise<ClaimVerificationSendDto[]> {
  return authedBffFetch(accessToken, `/admin/outreach/contacts/${contactId}/notification-log`, {
    cache: "no-store",
  });
}

export interface NotificationLogDetailFilters {
  channel?: string;
  category?: string;
  kind?: string;
  userId?: string;
}

export interface NotificationLogQuery extends NotificationLogDetailFilters {
  from?: string;
  to?: string;
}

export function fetchNotificationOverview(
  accessToken: string,
  query: NotificationLogQuery = {},
): Promise<NotificationOverviewDto> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return authedBffFetch(accessToken, `/admin/notifications/overview?${params.toString()}`, { cache: "no-store" });
}

export function fetchNotificationDayDetail(
  accessToken: string,
  date: string,
  filters: NotificationLogDetailFilters = {},
): Promise<NotificationLogEntryDto[]> {
  const params = new URLSearchParams({ date });
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  return authedBffFetch(accessToken, `/admin/notifications/daily-summary/detail?${params.toString()}`, {
    cache: "no-store",
  });
}

export function fetchNotificationKinds(accessToken: string): Promise<string[]> {
  return authedBffFetch(accessToken, `/admin/notifications/kinds`, { cache: "no-store" });
}

export interface AreaOverviewListQuery {
  status?: string;
  city?: string;
  q?: string;
  updatedFrom?: string;
  updatedTo?: string;
  minListings?: string;
  maxListings?: string;
  sort?: string;
  dir?: string;
  offset?: number;
  limit?: number;
}

export function fetchAreaOverviews(accessToken: string, query: AreaOverviewListQuery = {}): Promise<AdminAreaOverviewsPage> {
  const params = new URLSearchParams();
  for (const key of ["status", "city", "q", "updatedFrom", "updatedTo", "minListings", "maxListings", "sort", "dir"] as const) {
    const value = query[key];
    if (value) params.set(key, value);
  }
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  if (query.limit) params.set("limit", String(query.limit));
  return authedBffFetch(accessToken, `/admin/area-overviews?${params.toString()}`, { cache: "no-store" });
}

export function bulkSetAreaOverviewStatus(
  accessToken: string,
  areaIds: string[],
  status: "published" | "draft",
  checklistConfirmed: boolean,
): Promise<BulkAreaOverviewResult> {
  return authedBffFetch(accessToken, "/admin/area-overviews/bulk-status", {
    method: "POST",
    body: JSON.stringify({ areaIds, status, checklistConfirmed }),
  });
}

export function fetchAreaOverview(accessToken: string, areaId: string): Promise<AdminAreaOverviewDetail> {
  return authedBffFetch(accessToken, `/admin/area-overviews/${encodeURIComponent(areaId)}`, { cache: "no-store" });
}

export function saveAreaOverview(accessToken: string, areaId: string, content: AreaOverviewContent): Promise<AreaOverviewDto> {
  return authedBffFetch(accessToken, `/admin/area-overviews/${encodeURIComponent(areaId)}`, {
    method: "PUT",
    body: JSON.stringify(content),
  });
}

export function setAreaOverviewStatus(
  accessToken: string,
  areaId: string,
  status: AreaOverviewStatus,
  checklistConfirmed: boolean,
): Promise<AreaOverviewDto> {
  return authedBffFetch(accessToken, `/admin/area-overviews/${encodeURIComponent(areaId)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, checklistConfirmed }),
  });
}

export function fetchCityOverviews(accessToken: string, query: { status?: string; q?: string } = {}): Promise<AdminCityOverviewsPage> {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.q) params.set("q", query.q);
  return authedBffFetch(accessToken, `/admin/city-overviews?${params.toString()}`, { cache: "no-store" });
}

export function fetchCityOverview(accessToken: string, cityId: string): Promise<AdminCityOverviewDetail> {
  return authedBffFetch(accessToken, `/admin/city-overviews/${encodeURIComponent(cityId)}`, { cache: "no-store" });
}

export function saveCityOverview(accessToken: string, cityId: string, content: AreaOverviewContent): Promise<CityOverviewDto> {
  return authedBffFetch(accessToken, `/admin/city-overviews/${encodeURIComponent(cityId)}`, {
    method: "PUT",
    body: JSON.stringify(content),
  });
}

export function setCityOverviewStatus(
  accessToken: string,
  cityId: string,
  status: AreaOverviewStatus,
  checklistConfirmed: boolean,
): Promise<CityOverviewDto> {
  return authedBffFetch(accessToken, `/admin/city-overviews/${encodeURIComponent(cityId)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, checklistConfirmed }),
  });
}
