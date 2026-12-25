import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isOnAdminAllowlist } from '../auth/admin-allowlist';
import { Prisma } from '@prisma/client';
import type {
  UserRole,
  ActivityEventDto,
  AdminConversationsPage,
  AdminDiscountCodesPage,
  AdminListingsPage,
  AdminPaymentsPage,
  AdminUpdateListingInput,
  AdminRequirementsPage,
  AdminSavedSearchDto,
  AdminUsersPage,
  ContactRevealSettingsDto,
  DeviceType,
  DiscountCodeDto,
  ListingDetailDto,
  ListingEditLogPage,
  ListingCategory,
  ListingEngagementPage,
  ListingOwnerDto,
  ListingPerformancePage,
  ListingStatus,
  LoginMethod,
  MessageDto,
  OsFamily,
  PageVisitDto,
  PageVisitHighlights,
  PageVisitSessionLogin,
  PageVisitsPage,
  PageVisitPeriodCounts,
  PageVisitSummaryDto,
  RateLimitSettingsDto,
  SendPostedNotificationResponseDto,
  SendPostedNotificationResultDto,
  SendWelcomeResponseDto,
  SavedSearchSettingsDto,
  SearchDemandPage,
  SearchDemandRowDto,
  SendWelcomeResultDto,
  PostedConfirmationSettingsDto,
  ReminderSettingsDto,
  SessionTrailDto,
  UserActivityDto,
  UserLoginHistoryPage,
  UserLoginSummariesPage,
  UserLoginSummaryDto,
  WelcomeChannel,
  BoostOfferMessageCardDto,
} from '@bhavano/types';
import { SharedQueryCache } from './shared-query-cache';
import { PrismaService } from '../prisma/prisma.service';
import {
  boostPriceFor,
  enabledBoostDurations,
  type BoostDurationDays,
  type BoostPriceSettings,
} from '@bhavano/types/boostPricing';
import { ACTIVE_PROMO_CODE, promoPriceFor } from '@bhavano/types/promoCode';
import { RECENT_CHECKOUT_MINUTES, summarizeBulkPublish, type BulkPublishCheckDto } from '@bhavano/types/bulkPublish';
import { unpaidFeeFor } from '../listings/holds-for-payment';
import { bulkPublishEligibility } from './bulk-publish-rules';
import { ListingsService } from '../listings/listings.service';
import { MessagingService } from '../messaging/messaging.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RateLimitService } from '../rate-limit/rate-limit.service';
import { ContactRevealService } from '../contact-reveal/contact-reveal.service';
import { BoostPricingSettingsService } from '../plans/boost-pricing-settings.service';
import { PlatformFeeSettingsService } from '../plans/platform-fee-settings.service';
import { UpdatePlatformFeeDto } from './dto/update-platform-fee.dto';
import { InstantAlertsPricingSettingsService } from '../plans/instant-alerts-pricing-settings.service';
import { SubscriptionPlanSettingsService } from '../plans/subscription-plan-settings.service';
import { AccountDeletionService } from '../users/account-deletion.service';
import { AccountMergeService } from '../users/account-merge.service';
import { MergeUsersDto } from './dto/merge-users.dto';
import { SavedSearchesService } from '../saved-searches/saved-searches.service';
import { areaNamesFor, toRequirementDto } from '../requirements/requirements.service';
import { ListAdminListingsDto } from './dto/list-admin-listings.dto';
import { ListListingPerformanceDto } from './dto/list-listing-performance.dto';
import type { CreateAssistedListingDto } from './dto/create-assisted-listing.dto';
import { ListLoginsDto, LoginSort } from './dto/list-logins.dto';
import { ListUserLoginHistoryDto } from './dto/list-user-login-history.dto';
import { ListPageVisitsDto, PageVisitHighlightFilter, PageVisitSort } from './dto/list-page-visits.dto';
import {
  REQUIREMENT_SESSION_LEAD_MS,
  REQUIREMENT_SESSION_SLACK_MS,
  sessionWindow,
  visitHighlights,
  type SessionListingFacts,
  type SessionRequirementFacts,
} from './page-visit-highlights';
import { groupVisitsByUser, groupVisitsByUserDay, marketDay, mergeVisitGroup, PAGE_VISIT_GROUP_SCAN_CAP } from './page-visit-groups';
import { dailyVisitCounts, PAGE_VISIT_DAILY_SCAN_CAP } from './page-visit-daily';
import { previousPeriod } from './page-visit-period';
import { LISTING_CSV_HEADER, LISTING_EXPORT_CAP, LISTING_EXPORT_CHUNK, listingCsvRow } from './listing-csv';
import { csvLine, marketDateTime, PAGE_VISIT_CSV_HEADER, PAGE_VISIT_EXPORT_CAP, PAGE_VISIT_EXPORT_CHUNK, pageVisitCsvRow } from './page-visit-csv';

type VisitWithUser = Prisma.VisitGetPayload<{ include: { user: { select: { name: true; phone: true; email: true; deletedAt: true } } } }>;
import { PostFunnelQueryDto } from './dto/post-funnel-query.dto';
import { countStartSeen, summarizePostFieldEvents, type PostDetailsBlockersDto, type PostFunnelDto } from '@bhavano/types/postFunnel';
import { START_TAPS_SINCE, parsePostFieldEventPath, POST_FIELD_PATH_PREFIX } from '@bhavano/types/postFieldEvents';
import { NotificationLogQueryDto } from './dto/notification-log-query.dto';
import { isDuplicateMarker, notificationKindInfo, type NotificationLogEntryDto, type NotificationOverviewDto } from '@bhavano/types/notificationLog';
import { buildNotificationOverview } from './notification-overview';
import { normalizeOffChannels, normalizeOwnerAlertOrder } from '@bhavano/types/ownerAlerts';
import { ListRequirementsDto } from './dto/list-requirements.dto';
import { UpdateRequirementDto } from './dto/update-requirement.dto';
import { UpdateSavedSearchSettingsDto } from './dto/update-saved-search-settings.dto';
import { UpdatePostedConfirmationSettingsDto } from './dto/update-posted-confirmation-settings.dto';
import { UpdateReminderSettingsDto } from './dto/update-reminder-settings.dto';
import { getReminderSettings, setReminderSettings } from './reminder-settings';
import { getLoginSettings, setLoginSettings } from '../auth/login-settings';
import { loginSettingsProblem, type LoginSettingsDto, type MoveToMobileAudienceDto, type MoveToMobileSendResultDto } from '@bhavano/types/loginSettings';
import { UpdateLoginSettingsDto } from './dto/update-login-settings.dto';
import { UpdateOwnerAlertSettingsDto } from './dto/update-owner-alert-settings.dto';
import { UpdateFeaturedUpsellSettingsDto } from './dto/update-featured-upsell-settings.dto';
import { UpdateSeekerContactSettingsDto } from './dto/update-seeker-contact-settings.dto';
import { getSeekerContactSettings, setSeekerContactSettings } from '../seeker-contact/seeker-contact-settings';
import type { SeekerContactSettingsDto } from '@bhavano/types/seekerContact';
import { getFeaturedUpsellSettings, setFeaturedUpsellSettings } from '../featured-upsell/featured-upsell-settings';
import type { FeaturedUpsellSettingsDto } from '@bhavano/types/featuredUpsell';
import { getOwnerAlertSettings, setOwnerAlertSettings } from '../owner-alerts/owner-alert-settings';
import type { OwnerAlertSettingsDto } from '@bhavano/types/ownerAlerts';
import { getPostedTimingSettings, setPostedTimingSettings } from '../listings/posted-confirmation-settings';
import { UpdateSavedSearchDto } from './dto/update-saved-search.dto';
import { ListUsersDto, UserSort } from './dto/list-users.dto';
import { AdminPaymentSort, ListPaymentsDto } from './dto/list-payments.dto';
import { ListDiscountCodesDto } from './dto/list-discount-codes.dto';
import { CreateDiscountCodeDto } from './dto/create-discount-code.dto';
import { UpdateRateLimitsDto } from './dto/update-rate-limits.dto';
import { UpdateContactRevealSettingsDto } from './dto/update-contact-reveal-settings.dto';
import { UpdateBoostPricingDto } from './dto/update-boost-pricing.dto';
import { UpdateInstantAlertsPricingDto } from './dto/update-instant-alerts-pricing.dto';
import { UpdateSubscriptionPlanDto } from './dto/update-subscription-plan.dto';
import type { AgentProGrantReason } from './dto/grant-agent-pro.dto';
import { utcMonthKey } from '../payments/payments.service';
import { CAMPAIGN_NAMES, AD_GROUP_NAMES, isMarketAdId } from '../ads/campaign-names';
import { adIdClause } from './ad-id-filter';
import type { PageVisitAdOptionsDto } from '@bhavano/types/pageVisitAdOptions';
import { PushService } from '../push/push.service';
import { MessagingGateway } from '../messaging/messaging.gateway';
import { STAFF_SENDER_LABEL } from '../messaging/messaging.service';
import {
  boostMessagePath,
  buildBoostMessageBody,
  buildBoostMessageCard,
  buildExpiryReminderBody,
  buildExpiryReminderCard,
  buildExpiryReminderEmail,
  buildFeaturedEndedBody,
  buildFeaturedEndedCard,
  buildFeaturedEndedEmail,
  expiryReminderPath,
  FEATURED_ENDED_KIND,
  type FeaturedReminderEmail,
  type FeaturedResults,
  type BoostMessageInput,
} from './boost-message';
import {
  POST_FEEDBACK_REQUEST_KIND,
  buildPostFeedbackBody,
  buildPostFeedbackCard,
  postFeedbackRequestPath,
} from './post-feedback-message';
import { normalizedPhoneDigitsForSearch, buildUserSearchOr } from './user-search';
import { isListingBoosted } from '../listings/listing-boost.util';
import { bothAppsSell } from '@bhavano/types/market';
import { dayInZone, zonedDayEnd, zonedDayStart } from '@bhavano/types/zonedTime';
import { MARKET, MARKET_TIME_ZONE } from '../market/market-config';
import { assertBothAppsSell } from '../market/payments-available';

const APPROVED_MESSAGE = 'Your listing has been reviewed and is live again.';
const ACTIVITY_LIMIT_PER_SOURCE = 50;
const ACTIVITY_TIMELINE_CAP = 100;
const SESSION_TRAIL_CAP = 1000;

/** The `/post` wizard's funnel, in order — see AdminService.getPostFunnel. `exact: true` for the
 * two real paths with no query string of their own (the bare arrival, and success, written
 * server-side with nothing appended); every synthetic step path is a `startsWith`, since each
 * one always carries `?from=&loggedIn=`. */
const POST_FUNNEL_STEPS: { path: string; label: string; exact: boolean }[] = [
  { path: '/post', label: 'Arrived at /post', exact: true },
  { path: '/post/category', label: 'Category', exact: false },
  { path: '/post/transaction-type', label: 'Transaction type', exact: false },
  { path: '/post/details', label: 'Details', exact: false },
  { path: '/post/preview', label: 'Preview', exact: false },
  { path: '/post/success', label: 'Success', exact: true },
  // Written by the wizard after posting, so it follows Success: sessions that were shown the
  // optional Featured offer (docs/plans/post-first-featured-upsell.md).
  { path: '/post/offer', label: 'Featured offer screen', exact: false },
];

function postFunnelStepForPath(path: string): string | null {
  for (const step of POST_FUNNEL_STEPS) {
    if (step.exact ? path === step.path : path.startsWith(step.path)) return step.path;
  }
  return null;
}

/** The `form=` or `map=` value on a `/post/...` step path, or null when it has none (recorded before the split). */
function versionFromPath(path: string, name: 'form' | 'map'): string | null {
  try {
    return new URL(path, 'https://x.invalid').searchParams.get(name);
  } catch {
    return null;
  }
}

interface PostFunnelVisitInfo {
  isApp: boolean;
  isIndia: boolean;
}

/** Whether a session's visit passes the funnel's platform and country filters. `country: 'other'` is every
 * session that is not India, including ones with no geolocation or no `Visit` row. */
function visitMatches(
  visit: PostFunnelVisitInfo | undefined,
  platform: PostFunnelQueryDto['platform'],
  country: PostFunnelQueryDto['country'],
): boolean {
  if (platform && (platform === 'app') !== (visit?.isApp ?? false)) return false;
  if (country && (country === 'india') !== (visit?.isIndia ?? false)) return false;
  return true;
}

/** `YYYY-MM-DD` for the calendar day a UTC instant falls on in the market's zone (IST for India, Eastern for the US,
 * daylight saving included). Used by `getNotificationOverview` to bucket `ListingNotificationLog`/
 * `UserNotificationLog` rows by day regardless of the server's own timezone. */
function marketDateKey(d: Date): string {
  return dayInZone(d, MARKET_TIME_ZONE);
}

/** listRecentLogins is one row per user, built from an in-memory aggregate (see its own doc
 * comment for why) — so sorting is a plain comparator over that set rather than a Prisma
 * `orderBy`. ISO date strings sort correctly with `localeCompare` (lexicographic order on
 * ISO 8601 timestamps is chronological order). */
const LOGIN_SUMMARY_COMPARATORS: Record<LoginSort, (a: UserLoginSummaryDto, b: UserLoginSummaryDto) => number> = {
  lastLoginAt_desc: (a, b) => b.lastLoginAt.localeCompare(a.lastLoginAt),
  lastLoginAt_asc: (a, b) => a.lastLoginAt.localeCompare(b.lastLoginAt),
  firstLoginAt_desc: (a, b) => b.firstLoginAt.localeCompare(a.firstLoginAt),
  firstLoginAt_asc: (a, b) => a.firstLoginAt.localeCompare(b.firstLoginAt),
  userName_asc: (a, b) => (a.userName ?? '').localeCompare(b.userName ?? ''),
  userName_desc: (a, b) => (b.userName ?? '').localeCompare(a.userName ?? ''),
};

/** Every entry keeps `createdAt desc` then `id asc` as tiebreakers, so a column full of nulls or
 * repeated values still paginates deterministically instead of shuffling rows between pages.
 * Nulls sort last in both directions on purpose — an empty cell is never the most interesting
 * row to lead with, whichever way the admin is sorting. */
function visitOrderBy(
  field: Prisma.VisitOrderByWithRelationInput,
): Prisma.VisitOrderByWithRelationInput[] {
  return [field, { createdAt: 'desc' }, { id: 'asc' }];
}

const nullsLast = (direction: 'asc' | 'desc') => ({ sort: direction, nulls: 'last' }) as const;

const PAGE_VISIT_ORDER_BY: Record<PageVisitSort, Prisma.VisitOrderByWithRelationInput[]> = {
  lastActivity_desc: [{ lastActivityAt: nullsLast('desc') }, { createdAt: 'desc' }, { id: 'asc' }],
  lastActivity_asc: [{ lastActivityAt: nullsLast('asc') }, { createdAt: 'asc' }, { id: 'asc' }],
  createdAt_desc: [{ createdAt: 'desc' }, { id: 'asc' }],
  createdAt_asc: [{ createdAt: 'asc' }, { id: 'asc' }],
  user_asc: visitOrderBy({ userId: nullsLast('asc') }),
  user_desc: visitOrderBy({ userId: nullsLast('desc') }),
  city_asc: visitOrderBy({ ipCity: nullsLast('asc') }),
  city_desc: visitOrderBy({ ipCity: nullsLast('desc') }),
  deviceType_asc: visitOrderBy({ deviceType: nullsLast('asc') }),
  deviceType_desc: visitOrderBy({ deviceType: nullsLast('desc') }),
  source_asc: visitOrderBy({ source: nullsLast('asc') }),
  source_desc: visitOrderBy({ source: nullsLast('desc') }),
  medium_asc: visitOrderBy({ medium: nullsLast('asc') }),
  medium_desc: visitOrderBy({ medium: nullsLast('desc') }),
  campaign_asc: visitOrderBy({ campaign: nullsLast('asc') }),
  campaign_desc: visitOrderBy({ campaign: nullsLast('desc') }),
  campaignId_asc: visitOrderBy({ campaignId: nullsLast('asc') }),
  campaignId_desc: visitOrderBy({ campaignId: nullsLast('desc') }),
  adGroupId_asc: visitOrderBy({ adGroupId: nullsLast('asc') }),
  adGroupId_desc: visitOrderBy({ adGroupId: nullsLast('desc') }),
  landingPath_asc: visitOrderBy({ landingPath: nullsLast('asc') }),
  landingPath_desc: visitOrderBy({ landingPath: nullsLast('desc') }),
  ip_asc: visitOrderBy({ ip: nullsLast('asc') }),
  ip_desc: visitOrderBy({ ip: nullsLast('desc') }),
  region_asc: visitOrderBy({ ipRegion: nullsLast('asc') }),
  region_desc: visitOrderBy({ ipRegion: nullsLast('desc') }),
  country_asc: visitOrderBy({ ipCountry: nullsLast('asc') }),
  country_desc: visitOrderBy({ ipCountry: nullsLast('desc') }),
};

const USER_SORT_SQL: Record<UserSort, { column: Prisma.Sql; direction: 'ASC' | 'DESC' }> = {
  createdAt_desc: { column: Prisma.sql`"createdAt"`, direction: 'DESC' },
  createdAt_asc: { column: Prisma.sql`"createdAt"`, direction: 'ASC' },
  name_asc: { column: Prisma.sql`"name"`, direction: 'ASC' },
  name_desc: { column: Prisma.sql`"name"`, direction: 'DESC' },
  phone_asc: { column: Prisma.sql`"phone"`, direction: 'ASC' },
  phone_desc: { column: Prisma.sql`"phone"`, direction: 'DESC' },
  email_asc: { column: Prisma.sql`"email"`, direction: 'ASC' },
  email_desc: { column: Prisma.sql`"email"`, direction: 'DESC' },
  city_asc: { column: Prisma.sql`"cityName"`, direction: 'ASC' },
  city_desc: { column: Prisma.sql`"cityName"`, direction: 'DESC' },
  liveListings_asc: { column: Prisma.sql`"liveListings"`, direction: 'ASC' },
  liveListings_desc: { column: Prisma.sql`"liveListings"`, direction: 'DESC' },
  contactRevealsLeft_asc: { column: Prisma.sql`"contactRevealsLeft"`, direction: 'ASC' },
  contactRevealsLeft_desc: { column: Prisma.sql`"contactRevealsLeft"`, direction: 'DESC' },
  listings_desc: { column: Prisma.sql`"allListings"`, direction: 'DESC' },
};

function paymentOrderBy(
  field: Prisma.PaymentOrderByWithRelationInput,
): Prisma.PaymentOrderByWithRelationInput[] {
  return [field, { id: 'asc' }];
}

const ADMIN_PAYMENT_ORDER_BY: Record<AdminPaymentSort, Prisma.PaymentOrderByWithRelationInput[]> = {
  createdAt_desc: paymentOrderBy({ createdAt: 'desc' }),
  createdAt_asc: paymentOrderBy({ createdAt: 'asc' }),
  paidAt_desc: paymentOrderBy({ paidAt: nullsLast('desc') }),
  paidAt_asc: paymentOrderBy({ paidAt: nullsLast('asc') }),
  amount_desc: paymentOrderBy({ amount: 'desc' }),
  amount_asc: paymentOrderBy({ amount: 'asc' }),
  status_desc: paymentOrderBy({ status: 'desc' }),
  status_asc: paymentOrderBy({ status: 'asc' }),
  purpose_desc: paymentOrderBy({ purpose: 'desc' }),
  purpose_asc: paymentOrderBy({ purpose: 'asc' }),
  user_desc: paymentOrderBy({ user: { name: nullsLast('desc') } }),
  user_asc: paymentOrderBy({ user: { name: nullsLast('asc') } }),
  // Listing.title is a required column (unlike User.name) — nulls-handling isn't a valid option
  // on it at all, even though the *relation* itself is optional (a non-listing purchase has none).
  listing_desc: paymentOrderBy({ listing: { title: 'desc' } }),
  listing_asc: paymentOrderBy({ listing: { title: 'asc' } }),
};

/**
 * The admin page-visits text-filter DSL → a Prisma string clause (see ListPageVisitsDto for the
 * user-facing summary). `undefined` when the filter is blank.
 *
 *   plain / `%x%`  →  contains
 *   `x%`           →  startsWith
 *   `%x`           →  endsWith
 *   `{a, b, c}`    →  in (exact, any of; a lone `{x}` is exact-equals)
 *   leading `!`    →  negates whichever of the above it wraps
 *
 * All matches are case-insensitive. `%`/`{`/`}`/`!` are operators here, not literals — there is
 * no escape, which is fine for an internal analytics view.
 */
/** The filters of a Page visits query, as a stable cache key: everything except paging, sort and grouping. */
const PAGE_VISIT_NON_FILTER_KEYS = new Set(['offset', 'limit', 'sort', 'groupBy']);
function pageVisitFilterKey(query: ListPageVisitsDto): string {
  return JSON.stringify(
    Object.entries(query)
      .filter(([key]) => !PAGE_VISIT_NON_FILTER_KEYS.has(key))
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}

function parseTextFilter(raw: string | undefined): Prisma.StringNullableFilter | undefined {
  let value = raw?.trim();
  if (!value) return undefined;

  let negate = false;
  if (value.startsWith('!')) {
    negate = true;
    value = value.slice(1).trim();
    if (!value) return undefined;
  }

  // The comparison operator, without `mode` — `mode` is a sibling of `not`/the operator on the
  // final filter, not something the nested comparison object carries.
  let op: Prisma.NestedStringNullableFilter;

  const inMatch = /^\{(.*)\}$/s.exec(value);
  if (inMatch) {
    const values = inMatch[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (values.length === 0) return undefined;
    op = { in: values };
  } else {
    const startsWith = value.length > 1 && value.endsWith('%') && !value.startsWith('%');
    const endsWith = value.length > 1 && value.startsWith('%') && !value.endsWith('%');
    const body = value.replace(/^%+/, '').replace(/%+$/, '');
    if (!body) return undefined;
    if (startsWith) op = { startsWith: body };
    else if (endsWith) op = { endsWith: body };
    else op = { contains: body };
  }

  // `mode: 'insensitive'` at this level applies to the comparison whether it is negated or not.
  return negate ? { not: op, mode: 'insensitive' } : { ...op, mode: 'insensitive' };
}

// Same literal as ListingsService/OutreachService's own BULK_IMPORT_OWNER_PHONE and
// seedBulkImportOwner.ts — the placeholder account bulk-imported listings are posted under
// until claimed. Never a real recipient for "your ad is live".
const BULK_IMPORT_OWNER_PHONE = '9000000002';

/** "30 September" in IST — the offer's own deadline, in the timezone every recipient is in.
 * Rendered from the DiscountCode row rather than written into the copy, so extending the offer in
 * the admin screen changes what the next message says. An open-ended code says "while it lasts",
 * which is the only honest thing to say about a date that does not exist. */
function formatOfferEnd(expiresAt: Date | null): string {
  if (!expiresAt) return 'while it lasts';
  return new Intl.DateTimeFormat(MARKET.locale, {
    day: 'numeric',
    month: 'long',
    timeZone: MARKET_TIME_ZONE,
  }).format(expiresAt);
}

/** `ListingNotificationLog.kind` for the Boost/Instant Alerts promotion, alongside 'posted' and
 * the expiry reminder's own kind. */
const BOOST_PROMO_NOTIFICATION_KIND = 'boost_promo';

/** How long the same listing is left alone after a promotion. A second nudge weeks later is fair;
 * two in a week is spam, and an owner who reads it that way stops reading everything else. */
const PROMO_COOLDOWN_DAYS = 14;

/** The `ListingNotificationLog.kind` values written by OwnerAlertsService's dispatcher: the owner's chosen channel is shown next to these. */
const OWNER_ALERT_LOG_KINDS = new Set(['new_message', 'listing_interest', 'contact_revealed', 'callback_request', 'callback_reminder']);

/** `ListingNotificationLog.channel` for a message delivered inside the app (an announcement thread). */
const IN_APP_CHANNEL = 'in_app';

interface InAppMessageState {
  readAt: Date | null;
  deletedAt: Date | null;
  body?: string;
}
/** The title prefix the /post test scenarios give their ads (apps/web/src/lib/postAdScenarios.ts). */
export const TEST_AD_TITLE_PREFIX = '[TEST]';

/** `ListingNotificationLog.kind` of the "add your mobile number" in-app message; its presence on any of an owner's ads means they were already sent it. */
const MOVE_TO_MOBILE_KIND = 'move_to_mobile';

/** The duration quoted in the message: the shortest one offered, as the entry price. The dialog
 * the link opens offers the rest. */
function promoBoostDays(settings: BoostPriceSettings): BoostDurationDays {
  return enabledBoostDurations(settings)[0] ?? 7;
}

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  /** Page visits' window-wide average and total, shared between identical requests, kept for a minute, and computed by at most
   * two queries at a time (see SharedQueryCache). Bursts of these used to hold every pooled DB connection for up to 75 s. */
  private readonly pageVisitTotals = new SharedQueryCache(60_000, 2);
  /** The session sets behind Page visits' highlight filters and summary counts (see highlightWhere). */
  private readonly pageVisitHighlightSets = new SharedQueryCache(60_000, 3);

  constructor(
    private readonly prisma: PrismaService,
    private readonly listingsService: ListingsService,
    private readonly messagingService: MessagingService,
    private readonly notificationsService: NotificationsService,
    private readonly rateLimitService: RateLimitService,
    private readonly contactRevealService: ContactRevealService,
    private readonly boostPricingSettingsService: BoostPricingSettingsService,
    private readonly subscriptionPlanSettingsService: SubscriptionPlanSettingsService,
    private readonly instantAlertsPricingSettingsService: InstantAlertsPricingSettingsService,
    private readonly platformFeeSettingsService: PlatformFeeSettingsService,
    private readonly accountDeletion: AccountDeletionService,
    private readonly accountMerge: AccountMergeService,
    private readonly savedSearchesService: SavedSearchesService,
    private readonly pushService: PushService,
    private readonly messagingGateway: MessagingGateway,
    /** Only for the ADMIN_EMAILS / ADMIN_PHONES check in setUserRole; optional so unit tests can omit it. */
    @Optional() private readonly config?: ConfigService,
  ) {}

  listListings(query: ListAdminListingsDto): Promise<AdminListingsPage> {
    return this.listingsService.listForAdmin(query);
  }

  async countListings(query: ListAdminListingsDto): Promise<{ total: number }> {
    return { total: await this.listingsService.countForAdmin(query) };
  }

  listListingPerformance(query: ListListingPerformanceDto): Promise<ListingPerformancePage> {
    return this.listingsService.listPerformanceForAdmin(query);
  }

  createAssistedListing(dto: CreateAssistedListingDto, adminId: string): Promise<ListingDetailDto> {
    return this.listingsService.createAssisted(dto, adminId);
  }

  setReviewed(id: string, adminReviewed: boolean): Promise<ListingDetailDto> {
    return this.listingsService.setAdminReviewed(id, adminReviewed);
  }

  /** The listing's moderation thread for this admin, or `id: null` when nothing has been sent yet. Lookup only: opening a listing
   * must not create a thread, because an empty thread is a phantom "message" in the admin Messages views. */
  async getThread(id: string, adminId: string): Promise<{ id: string | null }> {
    const thread = await this.messagingService.findModerationThread(id, adminId);
    return { id: thread?.id ?? null };
  }

  /** Get-or-create, used only when an admin is about to send a message in the thread. Safe and idempotent. */
  async createThread(id: string, adminId: string): Promise<{ id: string }> {
    const thread = await this.messagingService.getOrCreateModerationThread(id, adminId);
    return { id: thread.id };
  }

  listListingEngagement(
    listingId: string,
    offset: number,
    limit: number,
  ): Promise<ListingEngagementPage> {
    return this.listingsService.listEngagement(listingId, offset, limit);
  }

  listListingEditHistory(
    listingId: string,
    offset: number,
    limit: number,
  ): Promise<ListingEditLogPage> {
    return this.listingsService.listEditHistory(listingId, offset, limit);
  }

  listListingConversations(
    listingId: string,
    offset: number,
    limit: number,
  ): Promise<AdminConversationsPage> {
    return this.messagingService.listConversationsForListingAsAdmin(
      listingId,
      offset,
      limit,
    );
  }

  listConversations(query: Parameters<MessagingService['listConversationsAsAdmin']>[0]) {
    return this.messagingService.listConversationsAsAdmin(query);
  }

  getConversationMessages(conversationId: string) {
    return this.messagingService.getConversationMessagesAsAdmin(conversationId);
  }

  getListingConversationMessages(
    listingId: string,
    conversationId: string,
  ): Promise<MessageDto[]> {
    return this.messagingService.getMessagesAsAdmin(listingId, conversationId);
  }

  /** The combined soft-delete + notify-owner action: takes the listing offline, posts the
   * discrepancy as the first message of the admin↔owner moderation thread, and emails/texts
   * the owner so they don't have to notice the message on their own. */
  async flagListing(id: string, adminId: string, message: string): Promise<ListingDetailDto> {
    const listing = await this.listingsService.flag(id, adminId);
    await this.sendModerationMessage(id, adminId, message);

    const owner = await this.getListingOwner(id);
    if (owner) {
      const channel = await this.notificationsService.notifyListingFlagged(owner, listing, message);
      if (channel) {
        await this.prisma.listingNotificationLog.create({
          data: { listingId: id, kind: 'flagged', channel },
        });
      }
    }

    return listing;
  }

  /** Permanent hard-delete with full asset cleanup — see ListingsService.deleteCompletely. No
   * owner notification: this is for spam/junk/duplicates where "flag & message" doesn't apply.
   * `adminId` is accepted for call-site symmetry with the other moderation actions; the audit
   * line is emitted by ListingsService. */
  async deleteListing(id: string, _adminId: string): Promise<void> {
    await this.listingsService.deleteCompletely(id);
  }

  /** Ads made from the admin test scenarios on /post (docs/plans/post-ad-test-scenarios.md): a title that starts with "[TEST]" AND
   * an owner who is an admin. Both, so a real user's ad that happens to be titled "[TEST] ..." is never matched. */
  private testAdsWhere(): Prisma.ListingWhereInput {
    return { title: { startsWith: TEST_AD_TITLE_PREFIX }, owner: { role: 'admin' } };
  }

  countTestAds(): Promise<number> {
    return this.prisma.listing.count({ where: this.testAdsWhere() });
  }

  /** Hard-deletes every test ad (with the same asset cleanup as a single admin delete) and returns how many went. One bad row does not
   * stop the rest; the ids that failed are logged. */
  async deleteTestAds(adminId: string): Promise<{ deleted: number; failed: number }> {
    const rows = await this.prisma.listing.findMany({ where: this.testAdsWhere(), select: { id: true }, take: 500 });
    let deleted = 0;
    let failed = 0;
    for (const { id } of rows) {
      try {
        await this.deleteListing(id, adminId);
        deleted += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn(`Test ad ${id} could not be deleted: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return { deleted, failed };
  }

  /** Permanent removal of a user: hard-deletes every listing they own (with R2 asset cleanup),
   * then anonymises the account and drops its saved searches (via AccountDeletionService — the
   * same code path as a self-serve deletion). The `User` row itself is retained, scrubbed of all
   * PII with `deletedAt` set, because Payment / Conversation / UserSubscription rows reference it
   * with a non-nullable, no-cascade FK — a literal row drop would destroy financial and audit
   * history. Refuses to delete an admin account. */
  async deleteUser(userId: string, _adminId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, deletedAt: true },
    });
    if (!user) throw new NotFoundException(`User ${userId} not found`);
    if (user.role === 'admin') {
      throw new ForbiddenException('Admin accounts cannot be deleted from here');
    }
    if (user.deletedAt) return; // already anonymised — deleting twice is not an error

    const listings = await this.prisma.listing.findMany({
      where: { ownerId: userId },
      select: { id: true },
    });
    for (const { id } of listings) {
      await this.listingsService.deleteCompletely(id);
    }

    await this.accountDeletion.deleteOwnAccount(userId);
  }

  mergeUsers(dto: MergeUsersDto, adminId: string): Promise<void> {
    return this.accountMerge.mergeAsAdmin(adminId, dto.winnerId, dto.loserId, dto.reason);
  }

  async approveListing(id: string, adminId: string): Promise<ListingDetailDto> {
    const listing = await this.listingsService.approve(id, adminId);
    await this.sendModerationMessage(id, adminId, APPROVED_MESSAGE);

    const owner = await this.getListingOwner(id);
    if (owner) {
      const channel = await this.notificationsService.notifyListingApproved(owner, listing);
      if (channel) {
        await this.prisma.listingNotificationLog.create({
          data: { listingId: id, kind: 'approved', channel },
        });
      }
    }

    return listing;
  }

  /** Waives the publish-checkout gate — support cases where payment was settled offline, fee
   * waived, or Razorpay never confirmed. Never silent: a moderation-thread note and the ad's edit
   * history record who overrode. Idempotent when already live. */
  async forcePublishListing(id: string, adminId: string): Promise<ListingDetailDto> {
    await this.publishAsStaff(id, adminId);
    return this.listingsService.findOne(id, { id: adminId, role: 'admin' });
  }

  /** Puts one held ad live without payment, for both the single-ad button and the bulk one. Returns whether this call is the
   * one that put it live, so a double click or two admins never leave two notes. */
  private async publishAsStaff(id: string, adminId: string, options: { skipFacebook?: boolean } = {}): Promise<boolean> {
    const existing = await this.prisma.listing.findUnique({
      where: { id },
      select: { id: true, publishState: true, previewOnly: true, photosPending: true },
    });
    if (!existing) throw new NotFoundException(`Listing ${id} not found`);
    if (existing.photosPending) throw new BadRequestException('This ad is waiting for photos, so it cannot go live yet.');

    const wentLive = await this.listingsService.completePendingPublish(id, undefined, 'staff', options);
    if (!wentLive) return false;

    // The ad is live from here on, so nothing below may report the publish as failed.
    await this.prisma.listingEditLog
      .create({
        data: {
          listingId: id,
          actorType: 'admin',
          actorId: adminId,
          action: 'published_by_staff',
          changes: { publishState: { before: existing.publishState, after: 'live' } },
        },
      })
      .catch((error: unknown) => this.logger.warn(`Failed to log staff publish of ${id}: ${String(error)}`));

    // Closes the order the seller left unpaid, as their own cancel does. A payment they still complete is honoured by the
    // webhook, which matches on the Razorpay order and not on this status.
    await this.prisma.payment
      .updateMany({ where: { listingId: id, purpose: 'listing_publish', status: 'created' }, data: { status: 'failed' } })
      .catch((error: unknown) => this.logger.warn(`Failed to close the unpaid order of ${id}: ${String(error)}`));

    const note =
      existing.publishState === 'scheduled'
        ? 'An admin published this ad ahead of its scheduled time.'
        : existing.publishState !== 'pending_checkout'
          ? null
          : existing.previewOnly
            ? 'An admin published this saved ad before you posted it. No payment was taken.'
            : 'An admin published this ad without payment (fee waived / settled offline).';
    if (note) {
      await this.sendModerationMessage(id, adminId, note).catch((error: unknown) =>
        this.logger.warn(`Failed to send the staff-publish note for ${id}: ${String(error)}`),
      );
    }
    return true;
  }

  /** What bulk publishing the selected ads would do — the confirmation on admin Listings. Changes nothing. */
  async checkBulkPublish(listingIds: string[]): Promise<BulkPublishCheckDto> {
    const ids = [...new Set(listingIds)];
    const [rows, feeSettings] = await Promise.all([
      this.prisma.listing.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          title: true,
          category: true,
          publishState: true,
          previewOnly: true,
          photosPending: true,
          status: true,
          moderationState: true,
          owner: { select: { deletedAt: true } },
          payments: {
            where: {
              purpose: 'listing_publish',
              status: 'created',
              createdAt: { gte: new Date(Date.now() - RECENT_CHECKOUT_MINUTES * 60 * 1000) },
            },
            select: { id: true },
            take: 1,
          },
        },
      }),
      this.platformFeeSettingsService.getSettings(),
    ]);
    const byId = new Map(rows.map((row) => [row.id, row]));

    return {
      items: ids.map((listingId) => {
        const row = byId.get(listingId);
        if (!row) {
          return { listingId, title: listingId, kind: null, skipReason: 'No longer exists', fee: 0, checkoutOpenedRecently: false };
        }
        const eligibility = bulkPublishEligibility({ ...row, ownerDeleted: !!row.owner.deletedAt });
        return {
          listingId,
          title: row.title,
          ...eligibility,
          fee: unpaidFeeFor(row, feeSettings),
          checkoutOpenedRecently: row.payments.length > 0,
        };
      }),
    };
  }

  /** Puts the selected unpaid ads live, one after another, each exactly as the single-ad button does. One failure does not stop
   * the rest. docs/plans/admin-listings-bulk-publish.md. */
  async bulkPublish(listingIds: string[], includePreviewOnly: boolean, adminId: string): Promise<SendPostedNotificationResponseDto> {
    const { items } = await this.checkBulkPublish(listingIds);
    const { skipsFacebook } = summarizeBulkPublish(items, includePreviewOnly);
    const results: SendPostedNotificationResultDto[] = [];
    for (const { listingId, kind, skipReason } of items) {
      if (kind === null) {
        results.push({ listingId, success: false, error: skipReason ?? 'Cannot be published' });
        continue;
      }
      if (kind === 'preview' && !includePreviewOnly) {
        results.push({ listingId, success: false, error: 'Only saved at Preview, never posted by the seller' });
        continue;
      }
      try {
        const wentLive = await this.publishAsStaff(listingId, adminId, { skipFacebook: skipsFacebook });
        results.push(wentLive ? { listingId, success: true } : { listingId, success: false, error: 'Already live' });
      } catch (error) {
        this.logger.error(`Bulk publish failed for ${listingId}: ${error instanceof Error ? error.message : String(error)}`);
        results.push({ listingId, success: false, error: 'Something went wrong, try again' });
      }
    }
    const sent = results.filter((r) => r.success).length;
    this.logger.log(`Bulk publish by ${adminId}: ${sent} of ${items.length} went live`);
    return { sent, failed: results.length - sent, results };
  }

  /** Marks the selected ads reviewed, as the single-ad button does. Nothing is sent to the owner. */
  async bulkMarkReviewed(listingIds: string[]): Promise<SendPostedNotificationResponseDto> {
    return this.bulkEach('mark reviewed', listingIds, async (row) => {
      if (row.adminReviewed) return 'Already reviewed';
      const { count } = await this.prisma.listing.updateMany({
        where: { id: row.id, adminReviewed: false },
        data: { adminReviewed: true },
      });
      return count > 0 ? null : 'Already reviewed';
    });
  }

  /** Takes the selected ads off the site, each exactly as the single-ad status change does. The owner can make them active
   * again, so this is not the way to keep a bad ad down: that is Flag. */
  async bulkDeactivate(listingIds: string[], adminId: string): Promise<SendPostedNotificationResponseDto> {
    return this.bulkEach('deactivate', listingIds, async (row) => {
      if (row.status === 'deactivated') return 'Already deactivated';
      // Overwriting sold or rented would lose what the owner told us.
      if (row.status !== 'active') return `Marked ${row.status}`;
      await this.setListingStatus(row.id, 'deactivated', adminId);
      return null;
    });
  }

  /** Runs one action on each ad in turn, reading the ad just before acting on it. `act` returns null when it is done, or why it
   * was skipped. One failure does not stop the rest. */
  private async bulkEach(
    label: string,
    listingIds: string[],
    act: (row: { id: string; status: ListingStatus; adminReviewed: boolean }) => Promise<string | null>,
  ): Promise<SendPostedNotificationResponseDto> {
    const results: SendPostedNotificationResultDto[] = [];
    for (const listingId of new Set(listingIds)) {
      try {
        const row = await this.prisma.listing.findUnique({
          where: { id: listingId },
          select: { id: true, status: true, adminReviewed: true },
        });
        const skipped = row ? await act(row) : 'No longer exists';
        results.push(skipped === null ? { listingId, success: true } : { listingId, success: false, error: skipped });
      } catch (error) {
        this.logger.error(`Bulk ${label} failed for ${listingId}: ${error instanceof Error ? error.message : String(error)}`);
        results.push({ listingId, success: false, error: 'Something went wrong, try again' });
      }
    }
    const sent = results.filter((r) => r.success).length;
    return { sent, failed: results.length - sent, results };
  }

  /** Admin override of a listing's status (active/sold/rented/deactivated) — see
   * ListingsService.setStatusAsAdmin's doc comment for why this exists. Same transparency
   * principle as flag/approve above: never silent, always a message in the moderation thread the
   * owner already sees. The message reaches the app as a push like any admin message, but there is
   * no email/SMS/WhatsApp here (unlike flag/approve) — this is a support/correction action, not
   * something worth chasing the owner across channels for. */
  async setListingStatus(id: string, status: ListingStatus, adminId: string): Promise<ListingDetailDto> {
    const listing = await this.listingsService.setStatusAsAdmin(id, status, adminId);
    // The status has changed by now, so a failed note must not report it as failed.
    await this.sendModerationMessage(id, adminId, `Status changed to "${status}" by an admin.`).catch((error: unknown) =>
      this.logger.warn(`Failed to send the status note for ${id}: ${String(error)}`),
    );
    return listing;
  }

  /** Same "never silent" principle as flag/approve/setListingStatus above — the owner sees a
   * message in the moderation thread whenever an admin edits their listing's content, even
   * though (unlike a status change) there's no separate notification for this. What exactly
   * changed is visible in ListingEditLog for anyone who needs the precise diff. */
  async updateListing(id: string, dto: AdminUpdateListingInput, adminId: string): Promise<ListingDetailDto> {
    const listing = await this.listingsService.updateAsAdmin(id, dto, adminId);
    await this.sendModerationMessage(id, adminId, "This listing's details were updated by an admin.");
    return listing;
  }

  /** Posts into the listing's admin↔owner moderation thread and delivers it the way a chat message
   * is delivered — see deliverStaffMessage. */
  private async sendModerationMessage(listingId: string, adminId: string, body: string): Promise<void> {
    const thread = await this.messagingService.getOrCreateModerationThread(listingId, adminId);
    const { message, recipientId, listingTitle } = await this.messagingService.sendMessage(thread.id, adminId, body);
    this.deliverStaffMessage({ conversationId: thread.id, message, recipientId, listingId, listingTitle });
  }

  /** What `MessagingController.sendMessage` does after saving a chat message, for a message sent
   * from here: the realtime update for any open thread, the unread badge, and the mobile push
   * (titled with the ad, from "Bhavano Admin"). All best-effort side effects of a message that
   * already exists, so a failure is logged and never fails the admin action. */
  private deliverStaffMessage(params: {
    conversationId: string;
    message: MessageDto;
    recipientId: string;
    listingId: string;
    listingTitle: string;
    imageUrl?: string;
  }): void {
    const { conversationId, message, recipientId, listingId, listingTitle } = params;
    this.messagingGateway.broadcastMessage(conversationId, message);
    void this.messagingService
      .getUnreadTotal(recipientId)
      .then(async (unreadCount) => {
        this.messagingGateway.notifyUnread(recipientId, { conversationId, unreadCount });
        const imageUrl =
          params.imageUrl ?? (await this.messagingService.getListingPushImageUrl(listingId).catch(() => undefined));
        const sent = await this.pushService.notifyNewMessage(
          recipientId,
          message,
          STAFF_SENDER_LABEL,
          {
            unreadCount,
            listingTitle,
            imageUrl,
          },
        );
        if (!sent) return;
        await this.prisma.listingNotificationLog.create({
          data: { listingId, kind: 'new_message', channel: 'push' },
        });
      })
      .catch((error) =>
        this.logger.warn(`Post-send unread/push step failed: ${error instanceof Error ? error.message : String(error)}`),
      );
  }

  /** Used both internally (flag/approve notifications) and by the admin UI's listing-detail
   * page, which links to /users/:id/activity from here without ownerId ever appearing in the
   * public ListingDetailDto. */
  async getListingOwner(listingId: string): Promise<ListingOwnerDto | null> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { owner: { select: { id: true, name: true, phone: true, email: true } } },
    });
    return listing?.owner ?? null;
  }

  /** Backs the admin filter bars' UserId picker — type-ahead by name/phone/email, resolving
   * to a userId to filter listings/logins by. Empty/whitespace query short-circuits to no
   * results rather than returning an arbitrary page of users. */
  async searchUsers(q: string, limit: number): Promise<ListingOwnerDto[]> {
    const or = buildUserSearchOr(q);
    if (!or) return [];

    return this.prisma.user.findMany({
      where: { OR: or },
      select: { id: true, name: true, phone: true, email: true },
      orderBy: { name: 'asc' },
      take: limit,
    });
  }

  /** One row per user (not per LoginEvent) — every user with a login *within the selected
   * date range* (see below), collapsed into a summary: their first/last login within that range
   * (and the last one's method/device), whether they've posted an ad, and whether their very
   * first-ever login falls inside this range ("New user" — see UserLoginSummaryDto.isNewUser's
   * own doc comment, and the note on `trueFirstByUser` further down for why this is no longer a
   * plain equality check on the windowed aggregate alone).
   *
   * `from`/`to` are pushed into this groupBy's `where` (LoginEvent has `@@index([userId,
   * createdAt])`/`@@index([createdAt])`) rather than applied afterward — the admin screen this
   * backs now defaults to a 1-day window, and scanning the entire LoginEvent table on every
   * request to then throw most of it away in memory stopped being the cheap option once the
   * common case is "just today". Still not one SQL aggregate for the rest: getting a per-user
   * MIN/MAX *and* the method/session of specifically the MAX row *and* a Listing-ownership join in
   * one query needs either raw SQL or a window function Prisma doesn't expose cleanly, and the
   * date-scoped result set is small enough that filtering/sorting/paginating the rest in memory is
   * still simpler and safer than hand-written raw SQL for it. */
  async listRecentLogins(query: ListLoginsDto): Promise<UserLoginSummariesPage> {
    const { offset = 0, from, to, userId, search, method, isNewUser, hasPostedAd, sort, limit } = query;

    // Step 1: every user's first/last login WITHIN the window — one indexed groupBy.
    const dateWhere: Prisma.LoginEventWhereInput = {
      ...(userId ? { userId } : {}),
      ...(from || to
        ? { createdAt: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) } }
        : {}),
    };
    const grouped = await this.prisma.loginEvent.groupBy({
      by: ['userId'],
      where: dateWhere,
      _min: { createdAt: true },
      _max: { createdAt: true },
    });
    if (grouped.length === 0) return { items: [], total: 0 };

    const userIds = grouped.map((g) => g.userId);

    // Step 1b: each of these users' TRUE all-time first login, not just within the window —
    // an indexed per-user lookup (userId IN (...)), not a scan, so this stays cheap regardless of
    // the date range. Without this, someone who logged in months ago and then again today would
    // read as "New user" in a "last 1 day" view, because their windowed min and max would
    // coincide even though they are nothing of the kind. Skipped entirely when there's no `from`
    // — an unbounded-below window's own windowed min already IS the true one, `to` alone never
    // excludes an earlier login.
    const trueFirstLogins = from
      ? await this.prisma.loginEvent.groupBy({
          by: ['userId'],
          where: { userId: { in: userIds } },
          _min: { createdAt: true },
        })
      : grouped;
    const trueFirstByUser = new Map(trueFirstLogins.map((g) => [g.userId, g._min.createdAt!]));

    // Step 2: the specific LoginEvent matching each user's own lastLoginAt, for its method and
    // session (session resolves device, below). Matched by (userId, createdAt) rather than a
    // second groupBy-to-id lookup, since there's no unique constraint tying an aggregate value
    // straight back to one row's id — two logins landing on the exact same millisecond for one
    // user isn't a real case worth defending against here.
    const lastEvents = await this.prisma.loginEvent.findMany({
      where: { OR: grouped.map((g) => ({ userId: g.userId, createdAt: g._max.createdAt! })) },
      select: { userId: true, method: true, sessionId: true },
    });
    const lastEventByUser = new Map(lastEvents.map((e) => [e.userId, e]));

    // Step 3: device — only resolvable for a web login with a session. See
    // UserLoginSummaryDto.lastLoginDevice's own doc comment for why a mobile-app login never has
    // one, at all, regardless of what device was actually used.
    const sessionIds = lastEvents.map((e) => e.sessionId).filter((id): id is string => Boolean(id));
    const visits = sessionIds.length
      ? await this.prisma.visit.findMany({
          where: { sessionId: { in: sessionIds } },
          select: { sessionId: true, deviceType: true },
        })
      : [];
    const deviceBySession = new Map(visits.map((v) => [v.sessionId, v.deviceType as DeviceType | null]));

    // Step 4: has this user ever posted an ad, of any status — a distinct-owner scan, same
    // batched-not-per-row shape as the device/user lookups above.
    const listingOwners = await this.prisma.listing.findMany({
      where: { ownerId: { in: userIds } },
      select: { ownerId: true },
      distinct: ['ownerId'],
    });
    const hasAdSet = new Set(listingOwners.map((l) => l.ownerId));

    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, phone: true, email: true },
    });
    const userById = new Map(users.map((u) => [u.id, u]));

    let items: UserLoginSummaryDto[] = grouped.map((g) => {
      const user = userById.get(g.userId);
      const lastEvent = lastEventByUser.get(g.userId);
      const firstAt = g._min.createdAt!;
      const lastAt = g._max.createdAt!;
      const trueFirstAt = trueFirstByUser.get(g.userId) ?? firstAt;
      return {
        userId: g.userId,
        userName: user?.name ?? null,
        userPhone: user?.phone ?? null,
        userEmail: user?.email ?? null,
        firstLoginAt: firstAt.toISOString(),
        lastLoginAt: lastAt.toISOString(),
        // Two conditions, both necessary: only one login fell within the window (the original,
        // unwindowed check was exactly this — firstAt === lastAt — and stays exactly this when
        // there's no `from` at all, since trueFirstByUser then just reuses `grouped` and the
        // second condition is trivially true), AND that one login is also this user's true
        // all-time first — without this second check, someone who logged in months ago and then
        // again within a narrow window would have their windowed first/last coincide (only the
        // recent login is even visible to the query) and read as "new" despite being nothing of
        // the kind. See trueFirstByUser's own comment above.
        isNewUser: firstAt.getTime() === lastAt.getTime() && trueFirstAt.getTime() === firstAt.getTime(),
        lastLoginMethod: lastEvent?.method ?? 'otp',
        lastLoginDevice: lastEvent?.sessionId ? deviceBySession.get(lastEvent.sessionId) ?? null : null,
        hasPostedAd: hasAdSet.has(g.userId),
      };
    });

    // from/to are already enforced at the DB level via dateWhere above — no in-memory date
    // filtering needed here, unlike search/method/isNewUser/hasPostedAd below.
    if (search) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (i) =>
          i.userName?.toLowerCase().includes(q) ||
          i.userPhone?.toLowerCase().includes(q) ||
          i.userEmail?.toLowerCase().includes(q),
      );
    }
    if (method) items = items.filter((i) => i.lastLoginMethod === method);
    // IsBooleanString validates the shape but doesn't coerce it — @Type(() => Boolean) would
    // convert the literal string "false" to `true` (any non-empty string is JS-truthy), so the
    // comparison against the real accepted values stays explicit here instead.
    if (isNewUser !== undefined) {
      const want = isNewUser === 'true' || isNewUser === '1';
      items = items.filter((i) => i.isNewUser === want);
    }
    if (hasPostedAd !== undefined) {
      const want = hasPostedAd === 'true' || hasPostedAd === '1';
      items = items.filter((i) => i.hasPostedAd === want);
    }

    items.sort(LOGIN_SUMMARY_COMPARATORS[sort ?? 'lastLoginAt_desc']);

    const total = items.length;
    return { items: items.slice(offset, offset + limit), total };
  }

  /** A single user's full login history — the row-expand for the Recent logins screen, which
   * otherwise only ever shows the one most-recent login per user. Device resolution follows the
   * same manual `sessionId`-based `Visit` lookup `listRecentLogins` already uses (LoginEvent.
   * sessionId is deliberately not a Prisma relation — see the schema comment on it), just scoped
   * to one user's own events instead of a batch of many users' latest ones. */
  async getUserLoginHistory(userId: string, query: ListUserLoginHistoryDto): Promise<UserLoginHistoryPage> {
    const { offset = 0, limit } = query;

    const [events, total] = await Promise.all([
      this.prisma.loginEvent.findMany({
        where: { userId },
        select: { id: true, method: true, sessionId: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        skip: offset,
        take: limit,
      }),
      this.prisma.loginEvent.count({ where: { userId } }),
    ]);

    const sessionIds = events.map((e) => e.sessionId).filter((id): id is string => Boolean(id));
    const visits = sessionIds.length
      ? await this.prisma.visit.findMany({
          where: { sessionId: { in: sessionIds } },
          select: { sessionId: true, deviceType: true },
        })
      : [];
    const deviceBySession = new Map(visits.map((v) => [v.sessionId, v.deviceType as DeviceType | null]));

    return {
      items: events.map((e) => ({
        id: e.id,
        method: e.method,
        device: e.sessionId ? deviceBySession.get(e.sessionId) ?? null : null,
        createdAt: e.createdAt.toISOString(),
      })),
      total,
    };
  }

  /** Page-visit log for the admin analytics screen — the raw per-session `Visit` rows behind
   * `User.acquisition*`, filterable on every column. `from`/`to` are already offset-adjusted ISO
   * strings (the admin page turns its IST date pickers into `+05:30` bounds), so a plain
   * `new Date()` here lands on the right instant. */
  /** The Campaign / Ad group dropdowns on Page visits: every known campaign and ad group, plus any id seen on a visit in the last 120 days, with how many visits each had. */
  async getPageVisitAdOptions(): Promise<PageVisitAdOptionsDto> {
    const since = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000);
    const rows = await this.prisma.visit.groupBy({
      by: ['campaignId', 'adGroupId'],
      where: { campaignId: { not: null }, createdAt: { gte: since } },
      _count: { _all: true },
    });
    const campaignVisits = new Map<string, number>();
    const adGroups = new Map<string, { campaignId: string | null; visits: number }>();
    for (const row of rows) {
      if (row.campaignId) campaignVisits.set(row.campaignId, (campaignVisits.get(row.campaignId) ?? 0) + row._count._all);
      if (row.adGroupId) {
        const seen = adGroups.get(row.adGroupId);
        adGroups.set(row.adGroupId, { campaignId: seen?.campaignId ?? row.campaignId, visits: (seen?.visits ?? 0) + row._count._all });
      }
    }
    // Known ids with no visits yet are listed too, but only this market's: India's admin shouldn't offer US campaigns.
    for (const id of Object.keys(CAMPAIGN_NAMES)) if (!campaignVisits.has(id) && isMarketAdId(id, MARKET.id)) campaignVisits.set(id, 0);
    for (const id of Object.keys(AD_GROUP_NAMES)) {
      if (!adGroups.has(id) && isMarketAdId(id, MARKET.id)) adGroups.set(id, { campaignId: null, visits: 0 });
    }
    const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
    return {
      campaigns: [...campaignVisits].map(([id, visits]) => ({ id, name: CAMPAIGN_NAMES[id] ?? `Campaign ${id}`, visits })).sort(byName),
      adGroups: [...adGroups]
        .map(([id, g]) => ({
          id,
          name: AD_GROUP_NAMES[id] ?? `Ad group ${id}`,
          campaignId: g.campaignId,
          campaignName: g.campaignId ? (CAMPAIGN_NAMES[g.campaignId] ?? null) : null,
          visits: g.visits,
        }))
        .sort(byName),
    };
  }

  /** The Visit filter for the Page visits screen: shared by the list and the summary, so the figures above the table always
   * count the same rows the table shows. `withHighlight: false` leaves out the Highlights filter (the summary counts each
   * highlight on its own). */
  private async pageVisitWhere(query: ListPageVisitsDto, opts: { withHighlight: boolean }): Promise<Prisma.VisitWhereInput> {
    const { from, to, userId, identity, deviceType, os, traffic } = query;

    // Resolved up front, not a relation `some` filter: PageView.sessionId is deliberately not a
    // Prisma relation to Visit (see PageView's own schema comment), so "any page view in this
    // session matches X" has to go the long way — find the matching sessionIds first, then
    // filter Visit by `sessionId: { in: … }` below. An empty result here correctly yields zero
    // Visit rows rather than an unfiltered query: `in: []` matches nothing in Prisma.
    const pagePathClause = parseTextFilter(query.pagePath);
    const pagePathSessionIds = pagePathClause
      ? (
          await this.prisma.pageView.findMany({
            // `parseTextFilter` is typed nullable (it's shared with nullable Visit columns);
            // PageView.path never is — the cast is just that nullability mismatch, not a real
            // `null` value anywhere in the clauses parseTextFilter actually produces.
            where: { path: pagePathClause as Prisma.StringFilter<'PageView'> },
            distinct: ['sessionId'],
            select: { sessionId: true },
          })
        ).map((row) => row.sessionId)
      : undefined;

    const where: Prisma.VisitWhereInput = {
      ...(pagePathSessionIds ? { sessionId: { in: pagePathSessionIds } } : {}),
      // `humans` is `isBot: false`, not "not true" — a null (unclassified, i.e. every row from
      // before the column existed, ~99.85% of which is crawler traffic) must not pass as human.
      ...(traffic === 'humans'
        ? { isBot: false }
        : // Stronger than `humans`, and not a User-Agent claim: a JS engine actually ran.
          traffic === 'js_confirmed'
          ? { jsConfirmedAt: { not: null } }
          : traffic === 'bots'
            ? { isBot: true }
            : traffic === 'unclassified'
              ? { isBot: null }
              : {}),
      // "Active in the window", not "started in it": a session cookie lives for weeks, so a visitor who comes back days
      // later is still the same row. A row with no lastActivityAt yet is read as its start time.
      ...(from || to
        ? {
            AND: [
              {
                OR: [
                  { lastActivityAt: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) } },
                  { lastActivityAt: null, createdAt: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) } },
                ],
              },
            ],
          }
        : {}),
      ...(identity === 'anonymous'
        ? { userId: null }
        : identity === 'logged_in'
          ? { userId: { not: null } }
          : userId
            ? { userId }
            : {}),
      ...(deviceType ? { deviceType } : {}),
      ...(os ? { os: os === 'unknown' ? null : os } : {}),
    };

    for (const [field, raw] of [
      ['source', query.source],
      ['medium', query.medium],
      ['ip', query.ip],
      ['landingPath', query.landingPath],
      ['ipCity', query.city],
      ['ipRegion', query.region],
      ['ipCountry', query.country],
    ] as const) {
      const clause = parseTextFilter(raw);
      if (clause) where[field] = clause;
    }

    // Exact ids chosen from the dropdowns (several allowed); `none` means the visit did not come from an ad.
    const adClauses = [adIdClause('campaignId', query.campaignId), adIdClause('adGroupId', query.adGroupId)].filter(
      (c): c is Prisma.VisitWhereInput => !!c,
    );
    if (adClauses.length) {
      const existing = where.AND ? (Array.isArray(where.AND) ? where.AND : [where.AND]) : [];
      where.AND = [...existing, ...adClauses];
    }

    if (query.highlight && opts.withHighlight) {
      const existing = where.AND ? (Array.isArray(where.AND) ? where.AND : [where.AND]) : [];
      where.AND = [...existing, await this.highlightWhere(query.highlight, new Date())];
    }

    // Relation filters, not direct Visit columns — see ListPageVisitsDto's email/phone doc
    // comments for the Visit.userId-only scope limitation this inherits.
    const emailClause = parseTextFilter(query.email);
    const phoneClause = parseTextFilter(query.phone);
    if (emailClause || phoneClause) {
      where.user = {
        ...(emailClause ? { email: emailClause } : {}),
        ...(phoneClause ? { phone: phoneClause } : {}),
      };
    }

    return where;
  }

  async listPageVisits(query: ListPageVisitsDto): Promise<PageVisitsPage> {
    const { offset, from, to, traffic, sort, limit } = query;
    const where = await this.pageVisitWhere(query, { withHighlight: true });

    // The average below honours the date range and the crawler filter, and nothing else — see
    // `PageVisitsPage.avgPageViewsPerSession`'s doc comment. Joining Visit to PageView is what
    // makes the crawler part possible at all (PageView itself carries no isBot), and it has to:
    // crawlers are one page view per session by construction, so including them pins the average
    // at ~1.0 and makes the headline number on this screen meaningless.
    // Depends on from/to/traffic only, so that is its whole cache key: paging, sorting and every other filter reuse it.
    const [avgRow] = await this.pageVisitTotals.get(`avg:${from ?? ''}|${to ?? ''}|${traffic ?? ''}`, async () => this.prisma.$queryRaw<{ views: number; sessions: number }[]>`
      SELECT COUNT(pv.id)::int AS views, COUNT(DISTINCT v."sessionId")::int AS sessions
      FROM "Visit" v
      LEFT JOIN "PageView" pv ON pv."sessionId" = v."sessionId"
      WHERE (${from}::timestamptz IS NULL OR COALESCE(v."lastActivityAt", v."createdAt") >= ${from}::timestamptz)
        AND (${to}::timestamptz IS NULL OR COALESCE(v."lastActivityAt", v."createdAt") <= ${to}::timestamptz)
        AND (${traffic ?? null}::text IS NULL
             OR (${traffic}::text = 'any')
             OR (${traffic}::text = 'humans' AND v."isBot" = false)
             OR (${traffic}::text = 'js_confirmed' AND v."jsConfirmedAt" IS NOT NULL)
             OR (${traffic}::text = 'bots' AND v."isBot" = true)
             OR (${traffic}::text = 'unclassified' AND v."isBot" IS NULL))`);

    if (query.groupBy === 'user' || query.groupBy === 'user_day') {
      const grouped = await this.listPageVisitsGrouped(where, offset ?? 0, limit, query.groupBy === 'user_day');
      return { ...grouped, avgPageViewsPerSession: avgRow && avgRow.sessions > 0 ? avgRow.views / avgRow.sessions : null };
    }

    const [rows, total] = await Promise.all([
      this.prisma.visit.findMany({
        where,
        include: { user: { select: { name: true, phone: true, email: true, deletedAt: true } } },
        orderBy: PAGE_VISIT_ORDER_BY[sort ?? 'lastActivity_desc'],
        skip: offset ?? 0,
        take: limit,
      }),
      // Keyed on every filter but not the page or sort, which do not change the total.
      this.pageVisitTotals.get(`count:${pageVisitFilterKey(query)}`, () =>
        this.prisma.visit.count({ where }),
      ),
    ]);

    return {
      items: await this.buildPageVisitItems(rows),
      total,
      avgPageViewsPerSession: avgRow && avgRow.sessions > 0 ? avgRow.views / avgRow.sessions : null,
    };
  }

  /** The admin Listings list for these filters as CSV: every page of it, in the chosen order, up to LISTING_EXPORT_CAP. Lines are
   * produced a chunk at a time so a large export never sits in memory whole. */
  async listingsExport(query: ListAdminListingsDto): Promise<{ filename: string; lines: AsyncGenerator<string> }> {
    const listings = this.listingsService;
    const total = await listings.countForAdmin(query);
    const wanted = Math.min(total, LISTING_EXPORT_CAP);
    const today = marketDateTime(new Date().toISOString(), MARKET_TIME_ZONE).slice(0, 10);
    const filename = `listings-${MARKET.id}-${today}${total > wanted ? `-first-${LISTING_EXPORT_CAP}` : ''}.csv`;

    async function* lines(): AsyncGenerator<string> {
      // A byte-order mark, so Excel opens the file as UTF-8 (titles in other scripts).
      yield `\uFEFF${csvLine([...LISTING_CSV_HEADER])}`;
      for (let offset = 0; offset < wanted; offset += LISTING_EXPORT_CHUNK) {
        const { items } = await listings.listForAdmin({ ...query, offset, limit: Math.min(LISTING_EXPORT_CHUNK, wanted - offset) });
        if (items.length === 0) return;
        yield items.map((ad) => listingCsvRow(ad, MARKET_TIME_ZONE)).join('');
      }
    }
    return { filename, lines: lines() };
  }

  /**
   * The Page visits rows for these filters as CSV (B7 in docs/plans/admin-page-visits-v2-and-dark-theme.md): one line per
   * session in the chosen sort, whatever the screen's grouping, up to PAGE_VISIT_EXPORT_CAP. Lines are produced a chunk at a
   * time so a large export never sits in memory whole. The columns hold no email, phone, IP or name (page-visit-csv.ts).
   */
  async pageVisitExport(query: ListPageVisitsDto): Promise<{ filename: string; lines: AsyncGenerator<string> }> {
    const where = await this.pageVisitWhere(query, { withHighlight: true });
    const total = await this.prisma.visit.count({ where });
    const capped = total > PAGE_VISIT_EXPORT_CAP;
    const day = (iso: string | undefined) => (iso ? iso.slice(0, 10) : 'all');
    const filename = `page-visits-${MARKET.id}-${day(query.from)}-to-${day(query.to)}${capped ? `-newest-${PAGE_VISIT_EXPORT_CAP}` : ''}.csv`;
    const orderBy = PAGE_VISIT_ORDER_BY[query.sort ?? 'lastActivity_desc'];
    const wanted = Math.min(total, PAGE_VISIT_EXPORT_CAP);
    const build = (rows: VisitWithUser[]) => this.buildPageVisitItems(rows);
    const prisma = this.prisma;

    async function* lines(): AsyncGenerator<string> {
      // A byte-order mark, so Excel opens the file as UTF-8 (city names, paths in other scripts).
      yield `\uFEFF${csvLine([...PAGE_VISIT_CSV_HEADER])}`;
      for (let offset = 0; offset < wanted; offset += PAGE_VISIT_EXPORT_CHUNK) {
        const rows = await prisma.visit.findMany({
          where,
          include: { user: { select: { name: true, phone: true, email: true, deletedAt: true } } },
          orderBy,
          skip: offset,
          take: Math.min(PAGE_VISIT_EXPORT_CHUNK, wanted - offset),
        });
        if (rows.length === 0) return;
        yield (await build(rows)).map((v) => pageVisitCsvRow(v, MARKET_TIME_ZONE)).join('');
      }
    }
    return { filename, lines: lines() };
  }

  /** The figures above the Page visits table (B1 in docs/plans/admin-page-visits-v2-and-dark-theme.md), for the same filters
   * as the list. Highlight counts leave out an applied Highlights filter, so picking "Ad posted" still shows how many were
   * featured, purchased and so on. Separate from the list endpoint so paging through the table stays cheap. */
  /** The summary's headline numbers for one set of filters: run for the range and again for the period before it. */
  private async pageVisitCounts(query: ListPageVisitsDto, now: Date): Promise<PageVisitPeriodCounts> {
    const [where, base] = await Promise.all([
      this.pageVisitWhere(query, { withHighlight: true }),
      this.pageVisitWhere(query, { withHighlight: false }),
    ]);
    const and = (...clauses: Prisma.VisitWhereInput[]): Prisma.VisitWhereInput => ({ AND: clauses });
    const highlightKeys = ['ad', 'featured', 'requirement', 'purchased', 'purchased_here', 'active'] as const;
    const [sessions, loggedInSessions, users, highlightCounts] = await Promise.all([
      this.prisma.visit.count({ where }),
      this.prisma.visit.count({ where: and(where, { userId: { not: null } }) }),
      this.prisma.visit.groupBy({ by: ['userId'], where: and(where, { userId: { not: null } }) }),
      Promise.all(
        highlightKeys.map(async (key) => this.prisma.visit.count({ where: and(base, await this.highlightWhere(key, now)) })),
      ),
    ]);
    const [ad, featured, requirement, purchased, purchasedHere, active] = highlightCounts;
    return {
      sessions,
      loggedInSessions,
      uniqueUsers: users.length,
      highlights: { ad, featured, requirement, purchased, purchasedHere, active },
    };
  }

  async pageVisitSummary(query: ListPageVisitsDto): Promise<PageVisitSummaryDto> {
    const where = await this.pageVisitWhere(query, { withHighlight: true });
    const and = (...clauses: Prisma.VisitWhereInput[]): Prisma.VisitWhereInput => ({ AND: clauses });
    const now = new Date();
    // B8: the same figures for the same-length window just before, with every other filter unchanged.
    const before = previousPeriod(query.from, query.to);

    const [counts, previous, sources, landings, campaigns, dailyRows] = await Promise.all([
      this.pageVisitCounts(query, now),
      before ? this.pageVisitCounts({ ...query, ...before }, now) : Promise.resolve(null),
      this.prisma.visit.groupBy({
        by: ['source', 'medium'],
        where,
        _count: { _all: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),
      this.prisma.visit.groupBy({
        by: ['landingPath'],
        where: and(where, { landingPath: { not: null } }),
        _count: { _all: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),
      this.prisma.visit.groupBy({
        by: ['campaignId'],
        where: and(where, { campaignId: { not: null } }),
        _count: { _all: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),
      // The trend (B2) buckets by market-local day, which Prisma's groupBy can't, so it reads three small columns per
      // session, newest first, up to a cap.
      this.prisma.visit.findMany({
        where,
        select: { lastActivityAt: true, createdAt: true, userId: true },
        orderBy: [{ lastActivityAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
        take: PAGE_VISIT_DAILY_SCAN_CAP + 1,
      }),
    ]);

    const dailyCapped = dailyRows.length > PAGE_VISIT_DAILY_SCAN_CAP;
    const daily = dailyVisitCounts(
      dailyRows.slice(0, PAGE_VISIT_DAILY_SCAN_CAP).map((r) => ({ at: r.lastActivityAt ?? r.createdAt, userId: r.userId })),
      { from: query.from, to: query.to, timeZone: MARKET_TIME_ZONE, capped: dailyCapped },
    );

    return {
      ...counts,
      previous: previous && before ? { ...previous, from: before.from, to: before.to } : null,
      topSources: sources.map((r) => ({
        value: r.source ?? '',
        label: r.source ? (r.medium ? `${r.source} / ${r.medium}` : r.source) : '(none)',
        sessions: r._count._all,
      })),
      topLandingPaths: landings.map((r) => ({ value: r.landingPath!, label: r.landingPath!, sessions: r._count._all })),
      topCampaigns: campaigns.map((r) => ({
        value: r.campaignId!,
        label: CAMPAIGN_NAMES[r.campaignId!] ?? r.campaignId!,
        sessions: r._count._all,
      })),
      daily,
      dailyCapped,
    };
  }

  /** Turns a page of Visit rows into the list items: page-view counts, every account that logged in, and the row highlights. */
  private async buildPageVisitItems(rows: VisitWithUser[]): Promise<PageVisitDto[]> {
    const sessionIds = rows.map((r) => r.sessionId);

    const pageViewCounts = rows.length
      ? await this.prisma.pageView.groupBy({
          by: ['sessionId'],
          where: { sessionId: { in: sessionIds } },
          _count: { _all: true },
        })
      : [];
    const pageViewCountBySessionId = new Map(pageViewCounts.map((c) => [c.sessionId, c._count._all]));

    // Every account that logged in during each of these sessions — `Visit.userId` alone can only
    // name whoever logged in first, which silently hid real signups (see PageVisitDto's
    // `sessionLogins`). Scoped to the page of rows on screen, like the page-view counts above.
    const logins = rows.length
      ? await this.prisma.loginEvent.findMany({
          where: { sessionId: { in: sessionIds } },
          include: { user: { select: { id: true, name: true, phone: true, email: true, deletedAt: true } } },
          orderBy: { createdAt: 'asc' },
        })
      : [];
    const loginsBySessionId = new Map<string, PageVisitSessionLogin[]>();
    for (const login of logins) {
      if (!login.sessionId) continue;
      const list = loginsBySessionId.get(login.sessionId) ?? [];
      // One entry per account, not per login — someone logging in three times in a session is
      // one account on this screen, not three.
      if (!list.some((l) => l.userId === login.user.id)) {
        list.push({
          userId: login.user.id,
          name: login.user.name,
          phone: login.user.phone,
          email: login.user.email,
          deleted: login.user.deletedAt != null,
          method: login.method as LoginMethod,
          createdAt: login.createdAt.toISOString(),
        });
      }
      loginsBySessionId.set(login.sessionId, list);
    }

    const highlightsBySessionId = await this.pageVisitHighlights(
      rows.map((r) => ({ sessionId: r.sessionId, userId: r.userId, createdAt: r.createdAt, lastActivityAt: r.lastActivityAt })),
      loginsBySessionId,
    );

    return rows.map((row) => ({
        id: row.id,
        sessionId: row.sessionId,
        createdAt: row.createdAt.toISOString(),
        lastActivityAt: (row.lastActivityAt ?? row.createdAt).toISOString(),
        userId: row.userId,
        userName: row.user?.name ?? null,
        userPhone: row.user?.phone ?? null,
        userEmail: row.user?.email ?? null,
        userDeleted: row.user?.deletedAt != null,
        source: row.source,
        medium: row.medium,
        campaign: row.campaign,
        campaignId: row.campaignId ?? undefined,
        adGroupId: row.adGroupId ?? undefined,
        campaignName: row.campaignId ? CAMPAIGN_NAMES[row.campaignId] : undefined,
        adGroupName: row.adGroupId ? AD_GROUP_NAMES[row.adGroupId] : undefined,
        gclid: row.gclid ?? undefined,
        landingPath: row.landingPath,
        ip: row.ip,
        ipCity: row.ipCity,
        ipRegion: row.ipRegion,
        ipCountry: row.ipCountry,
        deviceType: row.deviceType as DeviceType | null,
        os: row.os as OsFamily | null,
        jsConfirmedAt: row.jsConfirmedAt?.toISOString() ?? null,
        pageViewCount: pageViewCountBySessionId.get(row.sessionId) ?? 0,
        sessionLogins: loginsBySessionId.get(row.sessionId) ?? [],
        highlights: highlightsBySessionId.get(row.sessionId),
      }));
  }

  /** "Group by user": looks at the newest matching visits, folds each account's sessions into one row and pages over those
   * rows, so a person who opened the app three times is one row with the three sessions combined (page-visit-groups.ts). */
  private async listPageVisitsGrouped(
    where: Prisma.VisitWhereInput,
    offset: number,
    limit: number,
    perDay = false,
  ): Promise<{ items: PageVisitDto[]; total: number; groupedScanCapped: boolean }> {
    const scanned = await this.prisma.visit.findMany({
      where,
      select: { id: true, userId: true, createdAt: true },
      orderBy: PAGE_VISIT_ORDER_BY.lastActivity_desc,
      take: PAGE_VISIT_GROUP_SCAN_CAP + 1,
    });
    const capped = scanned.length > PAGE_VISIT_GROUP_SCAN_CAP;
    const kept = capped ? scanned.slice(0, PAGE_VISIT_GROUP_SCAN_CAP) : scanned;
    const groups = perDay ? groupVisitsByUserDay(kept) : groupVisitsByUser(kept);
    const pageGroups = groups.slice(offset, offset + limit);

    const ids = pageGroups.flatMap((g) => g.ids);
    const rows = ids.length
      ? await this.prisma.visit.findMany({
          where: { id: { in: ids } },
          include: { user: { select: { name: true, phone: true, email: true, deletedAt: true } } },
        })
      : [];
    const byId = new Map((await this.buildPageVisitItems(rows)).map((item) => [item.id, item]));
    const items = pageGroups.map((g) => {
      const merged = mergeVisitGroup(g.ids.map((id) => byId.get(id)).filter((i): i is PageVisitDto => !!i));
      // The day label goes on a logged-in row only; a visit nobody logged in on is not a day's worth of one person.
      return perDay && merged?.userId ? { ...merged, groupedDay: marketDay(new Date(merged.createdAt)) } : merged;
    });
    return { items: items.filter((i) => !!i), total: groups.length, groupedScanCapped: capped };
  }

  /** Accounts that have paid real money at least once, ever; narrowed to `among` when given. Paid rows of amount 0 (credits, referral
   * rewards, 100%-off checkouts, admin grants) are free Featured, not a purchase, so they do not count. */
  private async usersWithPurchase(among?: string[]): Promise<Set<string>> {
    const rows = await this.prisma.payment.groupBy({
      by: ['userId'],
      where: { status: 'paid', amount: { gt: 0 }, ...(among ? { userId: { in: among } } : {}) },
    });
    return new Set(rows.map((r) => r.userId));
  }

  /** Accounts holding something paid right now: an unexpired subscription, or a listing they own with a running boost or
   * instant-alerts window. Narrowed to `among` when given. */
  private async usersWithActivePurchase(now: Date, among?: string[]): Promise<Set<string>> {
    const owner = among ? { in: among } : undefined;
    const [subscriptions, running] = await Promise.all([
      this.prisma.userSubscription.findMany({
        where: { ...(owner ? { userId: owner } : {}), startsAt: { lte: now }, endsAt: { gt: now } },
        select: { userId: true },
      }),
      this.prisma.listing.findMany({
        where: { ...(owner ? { ownerId: owner } : {}), OR: [{ boostedUntil: { gt: now } }, { instantAlertsUntil: { gt: now } }] },
        select: { ownerId: true },
      }),
    ]);
    return new Set([...subscriptions.map((s) => s.userId), ...running.map((l) => l.ownerId)]);
  }

  /** The Visit filter behind `highlight`: the same four rules as the row colours (page-visit-highlights.ts), expressed as a
   * query. Person-level rules match a visit whose account is one of those users or who logged in during that session. */
  private async highlightWhere(highlight: PageVisitHighlightFilter, now: Date): Promise<Prisma.VisitWhereInput> {
    const byUsers = async (ids: Set<string>): Promise<Prisma.VisitWhereInput> => {
      if (ids.size === 0) return { id: { in: [] } };
      const list = [...ids];
      const logins = await this.prisma.loginEvent.findMany({
        where: { userId: { in: list }, sessionId: { not: null } },
        select: { sessionId: true },
        distinct: ['sessionId'],
      });
      return { OR: [{ userId: { in: list } }, { sessionId: { in: logins.map((l) => l.sessionId as string) } }] };
    };
    const bySessions = async (where: Prisma.ListingWhereInput): Promise<Prisma.VisitWhereInput> => {
      const rows = await this.prisma.listing.findMany({
        where: { createSessionId: { not: null }, ...where },
        select: { createSessionId: true },
        distinct: ['createSessionId'],
      });
      return { sessionId: { in: rows.map((r) => r.createSessionId as string) } };
    };

    const clauses: Record<Exclude<PageVisitHighlightFilter, 'any'>, () => Promise<Prisma.VisitWhereInput>> = {
      ad: () =>
        bySessions({
          OR: [
            { publishState: 'live', status: 'active', expiresAt: { gt: now } },
            { publishState: { in: ['pending_checkout', 'scheduled'] } },
          ],
        }),
      featured: () => bySessions({ listingBoosts: { some: {} } }),
      requirement: async () => {
        // A requirement belongs to the visit its seeker was logged into when it was created (no session id is stored on it).
        // Driven from the few requirements to their seekers' visits (Visit.userId, or a session they logged into), not from
        // all of Visit: the old `Visit JOIN Requirement ON <time range> AND (userId OR EXISTS login)` probed every visit
        // (plan cost 90M, ~20 s on India's 700k visits; this one ~6k). Same rows: the same window, the same two ways in.
        const rows = await this.prisma.$queryRaw<{ sessionId: string }[]>`
          WITH r AS (SELECT "createdAt", "seekerId" AS uid FROM "Requirement"),
          cand AS (
            SELECT r."createdAt" AS at, v."sessionId", v."createdAt" AS vc, v."lastActivityAt" AS vl
            FROM r JOIN "Visit" v ON v."userId" = r.uid
            UNION ALL
            SELECT r."createdAt", v."sessionId", v."createdAt", v."lastActivityAt"
            FROM r JOIN "LoginEvent" le ON le."userId" = r.uid JOIN "Visit" v ON v."sessionId" = le."sessionId"
          )
          SELECT DISTINCT "sessionId" FROM cand
          WHERE at >= vc - (${REQUIREMENT_SESSION_LEAD_MS} * interval '1 millisecond')
            AND at <= COALESCE(vl, vc) + (${REQUIREMENT_SESSION_SLACK_MS} * interval '1 millisecond')`;
        return { sessionId: { in: rows.map((r) => r.sessionId) } };
      },
      purchased: async () => byUsers(await this.usersWithPurchase()),
      purchased_here: async () => {
        // A session in which one of its accounts opened a checkout that was paid (the same window as sessionWindow()).
        // Driven from the paid payments, like `requirement` above (old plan cost 264M; this one ~6k).
        const rows = await this.prisma.$queryRaw<{ sessionId: string }[]>`
          WITH r AS (SELECT "createdAt", "userId" AS uid FROM "Payment" WHERE "status" = 'paid' AND "amount" > 0),
          cand AS (
            SELECT r."createdAt" AS at, v."sessionId", v."createdAt" AS vc, v."lastActivityAt" AS vl
            FROM r JOIN "Visit" v ON v."userId" = r.uid
            UNION ALL
            SELECT r."createdAt", v."sessionId", v."createdAt", v."lastActivityAt"
            FROM r JOIN "LoginEvent" le ON le."userId" = r.uid JOIN "Visit" v ON v."sessionId" = le."sessionId"
          )
          SELECT DISTINCT "sessionId" FROM cand
          WHERE at >= vc - (${REQUIREMENT_SESSION_LEAD_MS} * interval '1 millisecond')
            AND at <= COALESCE(vl, vc) + (${REQUIREMENT_SESSION_SLACK_MS} * interval '1 millisecond')`;
        return { sessionId: { in: rows.map((r) => r.sessionId) } };
      },
      active: async () => byUsers(await this.usersWithActivePurchase(now)),
    };
    // None of these depends on the date window, and the summary needs every one twice (this period and the previous), so
    // each set is shared and kept for a minute (SharedQueryCache), instead of being rebuilt for every count on every load.
    const cached = (key: Exclude<PageVisitHighlightFilter, 'any'>) =>
      this.pageVisitHighlightSets.get(`highlight:${key}`, clauses[key]);
    if (highlight !== 'any') return cached(highlight);
    // `purchased_here` is a subset of `purchased`, so "any highlight" doesn't need it (or its query).
    const anyOf = (Object.keys(clauses) as Exclude<PageVisitHighlightFilter, 'any'>[]).filter((key) => key !== 'purchased_here');
    return { OR: await Promise.all(anyOf.map((key) => cached(key))) };
  }

  /** Highlights for the page of visits on screen, in five small queries scoped to those sessions and accounts:
   * the listings each session created (and whether any was featured), then each account's payments and what it holds
   * right now. The rules live in page-visit-highlights.ts. */
  private async pageVisitHighlights(
    visits: { sessionId: string; userId: string | null; createdAt: Date; lastActivityAt: Date | null }[],
    loginsBySessionId: Map<string, PageVisitSessionLogin[]>,
  ): Promise<Map<string, PageVisitHighlights>> {
    const result = new Map<string, PageVisitHighlights>();
    if (visits.length === 0) return result;
    const now = new Date();

    const userIdsBySession = new Map<string, string[]>();
    for (const v of visits) {
      const ids = new Set<string>(v.userId ? [v.userId] : []);
      for (const login of loginsBySessionId.get(v.sessionId) ?? []) ids.add(login.userId);
      userIdsBySession.set(v.sessionId, [...ids]);
    }
    const allUserIds = [...new Set([...userIdsBySession.values()].flat())];

    const earliest = new Date(Math.min(...visits.map((v) => v.createdAt.getTime())) - REQUIREMENT_SESSION_LEAD_MS);
    const [listings, requirements, paidUserIds, activeUserIds, payments] = await Promise.all([
      this.prisma.listing.findMany({
        where: { createSessionId: { in: visits.map((v) => v.sessionId) } },
        select: {
          createSessionId: true,
          publishState: true,
          status: true,
          expiresAt: true,
          boostedUntil: true,
          _count: { select: { listingBoosts: true } },
        },
      }),
      allUserIds.length
        ? this.prisma.requirement.findMany({
            where: {
              seekerId: { in: allUserIds },
              createdAt: { gte: new Date(Math.min(...visits.map((v) => v.createdAt.getTime())) - REQUIREMENT_SESSION_LEAD_MS) },
            },
            select: { seekerId: true, createdAt: true, status: true, expiresAt: true },
          })
        : Promise.resolve([] as { seekerId: string; createdAt: Date; status: string; expiresAt: Date }[]),
      allUserIds.length ? this.usersWithPurchase(allUserIds) : new Set<string>(),
      allUserIds.length ? this.usersWithActivePurchase(now, allUserIds) : new Set<string>(),
      allUserIds.length
        ? this.prisma.payment.findMany({
            where: { userId: { in: allUserIds }, status: 'paid', amount: { gt: 0 }, createdAt: { gte: earliest } },
            select: { userId: true, createdAt: true },
          })
        : Promise.resolve([] as { userId: string; createdAt: Date }[]),
    ]);

    const listingsBySession = new Map<string, SessionListingFacts[]>();
    for (const l of listings) {
      if (!l.createSessionId) continue;
      const list = listingsBySession.get(l.createSessionId) ?? [];
      list.push({
        publishState: l.publishState,
        status: l.status,
        expiresAt: l.expiresAt,
        boostedUntil: l.boostedUntil,
        everBoosted: l._count.listingBoosts > 0,
      });
      listingsBySession.set(l.createSessionId, list);
    }
    // A requirement counts for the session its seeker was in when it was saved: created between the visit's start and its last
    // activity (with a little slack either side).
    const requirementsFor = (v: (typeof visits)[number], userIds: string[]): SessionRequirementFacts[] => {
      const { from, to } = sessionWindow(v);
      return requirements.filter((r) => userIds.includes(r.seekerId) && r.createdAt.getTime() >= from && r.createdAt.getTime() <= to);
    };
    // Same matching for a purchase: a paid checkout one of the session's accounts opened while the session was running.
    const paidIn = (v: (typeof visits)[number], userIds: string[]): boolean => {
      const { from, to } = sessionWindow(v);
      return payments.some((p) => userIds.includes(p.userId) && p.createdAt.getTime() >= from && p.createdAt.getTime() <= to);
    };
    for (const v of visits) {
      result.set(
        v.sessionId,
        visitHighlights({
          listings: listingsBySession.get(v.sessionId) ?? [],
          requirements: requirementsFor(v, userIdsBySession.get(v.sessionId) ?? []),
          userIds: userIdsBySession.get(v.sessionId) ?? [],
          paidUserIds,
          paidInSession: paidIn(v, userIdsBySession.get(v.sessionId) ?? []),
          activeUserIds,
          now,
        }),
      );
    }
    return result;
  }

  /** Ordered session counts through the `/post` wizard's five real steps (plus the bare `/post`
   * arrival), sliceable by entry point/platform/logged-in state — see
   * docs/plans/post-ad-funnel-step-tracking-and-entry-attribution.md. Every step but `/post`
   * itself is a synthetic PageView PostAdWizard's StepTracker writes (category/transaction-type/
   * details/preview carry `?from=&loggedIn=`; `/post/success` is written bare, server-side, by
   * ListingsService once the listing actually goes live).
   *
   * Done in application code rather than SQL: `from`/`loggedIn` live inside PageView.path's own
   * query string (PageView has no columns for either — see its schema comment), and unpacking a
   * percent-encoded query string per row is a worse fit for SQL than a single pass over however
   * many `/post*` rows exist in the requested range, which for an admin-only, occasionally-hit
   * report is never going to be a lot. */
  /** The field-level view of the Details step: how many sessions touched a field, which field blocked Preview, and
   * where sessions that left stopped. Built from the `/post/field` events the wizards write
   * (docs/plans/post-details-step-experience.md, Phase 0). `platform` and the date range work as in getPostFunnel. */
  async getPostDetailsBlockers(query: PostFunnelQueryDto): Promise<PostDetailsBlockersDto> {
    const { from, to, platform, country, variant, map } = query;
    const range = from || to ? { createdAt: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) } } : {};
    // First-screen views: only since taps were recorded, and not the last half hour, when someone may still be choosing.
    const tapsSince = new Date(START_TAPS_SINCE[MARKET.id]);
    const settledBy = new Date(Date.now() - 30 * 60_000);
    const seenFrom = from && new Date(from) > tapsSince ? new Date(from) : tapsSince;
    const seenTo = to && new Date(to) < settledBy ? new Date(to) : settledBy;
    const [events, detailsViews, previewViews, firstScreenViews] = await Promise.all([
      this.prisma.pageView.findMany({
        where: { path: { startsWith: POST_FIELD_PATH_PREFIX }, ...range },
        select: { sessionId: true, path: true },
      }),
      this.prisma.pageView.findMany({
        where: { path: { startsWith: '/post/details' }, ...range },
        // The path carries `form=v1|v2` (which Details form the session saw), used by the `variant` filter.
        select: { sessionId: true, path: true },
        distinct: ['sessionId'],
      }),
      this.prisma.pageView.findMany({
        where: { path: { startsWith: '/post/preview' }, ...range },
        select: { sessionId: true },
        distinct: ['sessionId'],
      }),
      // The app shows this screen too but sends no taps, so it is left out here and below.
      platform === 'app'
        ? Promise.resolve([] as { sessionId: string; path: string }[])
        : this.prisma.pageView.findMany({
            where: { path: { startsWith: '/post/category' }, createdAt: { gte: seenFrom, lte: seenTo } },
            select: { sessionId: true, path: true },
            distinct: ['sessionId'],
          }),
    ]);

    let keep: (sessionId: string) => boolean = () => true;
    if (platform || country) {
      const ids = [...new Set([...events, ...detailsViews, ...previewViews].map((r) => r.sessionId))];
      const visits = await this.visitInfoBySessionId(ids);
      keep = (sessionId) => visitMatches(visits.get(sessionId), platform, country);
    }
    for (const [name, wanted] of [['form', variant], ['map', map]] as const) {
      if (!wanted) continue;
      // A session's version is read from its Details step; sessions with none (recorded before the split) never match.
      const bySession = new Map(detailsViews.map((r) => [r.sessionId, versionFromPath(r.path, name)]));
      const keepOther = keep;
      keep = (sessionId) => keepOther(sessionId) && bySession.get(sessionId) === wanted;
    }

    const previewSessionIds = new Set(previewViews.filter((r) => keep(r.sessionId)).map((r) => r.sessionId));
    const summary = summarizePostFieldEvents(
      events.filter((e) => keep(e.sessionId)),
      parsePostFieldEventPath,
      previewSessionIds,
    );

    const firstScreenVisits = await this.visitInfoBySessionId(firstScreenViews.map((r) => r.sessionId));
    // The version comes from this screen's own path: someone who left here never reached Details.
    const seen = firstScreenViews.filter(
      (r) =>
        visitMatches(firstScreenVisits.get(r.sessionId), 'web', country) &&
        (!variant || versionFromPath(r.path, 'form') === variant) &&
        (!map || versionFromPath(r.path, 'map') === map),
    );
    const tapped = new Set(events.filter((e) => parsePostFieldEventPath(e.path)?.event === 'start_tap').map((e) => e.sessionId));
    const wentOn = new Set([...detailsViews, ...previewViews].map((r) => r.sessionId));
    return {
      startSeen: platform === 'app' ? null : countStartSeen(seen.map((r) => r.sessionId), tapped, wentOn),
      sessionsAtDetails: detailsViews.filter((r) => keep(r.sessionId)).length,
      sessionsAtPreview: previewSessionIds.size,
      ...summary,
    };
  }

  /** What the post-funnel filters need to know about each session's visit: whether it was the native app and
   * whether its IP geolocates to India. A session with no `Visit` row counts as neither the app nor India. */
  private async visitInfoBySessionId(sessionIds: string[]): Promise<Map<string, PostFunnelVisitInfo>> {
    const visits = await this.prisma.visit.findMany({
      where: { sessionId: { in: sessionIds } },
      select: { sessionId: true, deviceType: true, ipCountry: true },
    });
    return new Map(
      visits.map((v) => [v.sessionId, { isApp: v.deviceType === 'mobile_app', isIndia: v.ipCountry === MARKET.name }]),
    );
  }

  async getPostFunnel(query: PostFunnelQueryDto): Promise<PostFunnelDto> {
    const { from, to, entry, platform, loggedIn, country, variant, map } = query;

    const pageViews = await this.prisma.pageView.findMany({
      where: {
        OR: POST_FUNNEL_STEPS.map(({ path, exact }) =>
          exact ? { path } : { path: { startsWith: path } },
        ),
        ...(from || to
          ? { createdAt: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) } }
          : {}),
      },
      select: { sessionId: true, path: true },
    });

    const sessionIds = [...new Set(pageViews.map((pv) => pv.sessionId))];
    // Only fetched when actually needed — every other filter is answerable from `pageViews`
    // alone. "mobile_app" is Visit.deviceType's own value for the native app (see that column's
    // doc comment) — there's no separate boolean for it.
    const visitBySessionId = platform || country ? await this.visitInfoBySessionId(sessionIds) : null;

    interface SessionInfo {
      steps: Set<string>;
      entry?: string;
      loggedIn?: boolean;
      /** Which Details form the session was given (`v1` or `v2`), from the first step event that carries `form=`. */
      form?: string;
      /** Which location step (`move` or `pin`), from the first step event that carries `map=`. */
      map?: string;
    }
    const bySessionId = new Map<string, SessionInfo>();
    for (const pv of pageViews) {
      const stepPath = postFunnelStepForPath(pv.path);
      if (!stepPath) continue;
      const info = bySessionId.get(pv.sessionId) ?? { steps: new Set<string>() };
      info.steps.add(stepPath);
      try {
        const params = new URL(pv.path, 'https://x.invalid').searchParams;
        const fromParam = params.get('from');
        if (fromParam && info.entry === undefined) info.entry = fromParam;
        const loggedInParam = params.get('loggedIn');
        if (loggedInParam !== null && info.loggedIn === undefined) info.loggedIn = loggedInParam === '1';
        const formParam = params.get('form');
        if (formParam && info.form === undefined) info.form = formParam;
        const mapParam = params.get('map');
        if (mapParam && info.map === undefined) info.map = mapParam;
      } catch {
        // Malformed path — the step itself is still counted, just without entry/loggedIn info.
      }
      bySessionId.set(pv.sessionId, info);
    }

    const matchesFilters = (sessionId: string, info: SessionInfo): boolean => {
      if (entry && info.entry !== entry) return false;
      if (loggedIn && info.loggedIn !== (loggedIn === 'yes')) return false;
      if (variant && info.form !== variant) return false;
      if (map && info.map !== map) return false;
      if (visitBySessionId && !visitMatches(visitBySessionId.get(sessionId), platform, country)) return false;
      return true;
    };

    const counts = POST_FUNNEL_STEPS.map(({ path, label }) => {
      let sessions = 0;
      for (const [sessionId, info] of bySessionId) {
        if (info.steps.has(path) && matchesFilters(sessionId, info)) sessions++;
      }
      return { path, label, sessions };
    });

    return {
      steps: counts.map((c, i) => ({
        ...c,
        pctOfPrevious:
          i === 0 || counts[i - 1].sessions === 0
            ? null
            : Math.round((c.sessions / counts[i - 1].sessions) * 1000) / 10,
      })),
    };
  }

  /** Counts for the admin notification log: per category, kind, day and person, across `ListingNotificationLog` and
   * `UserNotificationLog` — see docs/plans/admin-notification-log-categories.md. Category and kind are applied in
   * `buildNotificationOverview`, not in SQL, because the category tiles need the counts of the categories not picked. */
  async getNotificationOverview(query: NotificationLogQueryDto): Promise<NotificationOverviewDto> {
    const { from, to, channel, category, kind, userId } = query;
    const where = {
      ...(from || to
        ? { sentAt: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) } }
        : {}),
      ...(channel ? { channel } : {}),
    };

    const [listingLogs, userLogs] = await Promise.all([
      this.prisma.listingNotificationLog.findMany({
        // `userId` on this table is only ever set for `saved_search_match`'s seeker — every
        // other kind's recipient is the listing's own owner, so a recipient filter has to match
        // either one (see getNotificationDayDetail's identical OR for the same reason).
        where: { ...where, ...(userId ? { OR: [{ userId }, { listing: { ownerId: userId } }] } : {}) },
        select: {
          kind: true,
          channel: true,
          sentAt: true,
          userId: true,
          providerMessageId: true,
          deliveryStatus: true,
          deliveryStatusAt: true,
          listing: { select: { ownerId: true } },
        },
      }),
      this.prisma.userNotificationLog.findMany({
        where: { ...where, ...(userId ? { userId } : {}) },
        select: { kind: true, channel: true, sentAt: true, userId: true },
      }),
    ]);

    const inAppById = await this.inAppMessagesFor(listingLogs);
    const rows = [
      ...listingLogs.map((row) => ({
        kind: row.kind,
        channel: row.channel,
        sentAt: row.sentAt,
        // Same rule as getNotificationDayDetail: an old saved_search_match row never named its recipient.
        userId: row.userId ?? (row.kind === 'saved_search_match' ? null : row.listing.ownerId),
        status: this.deliveryOf(row, inAppById).deliveryStatus,
      })),
      ...userLogs.map((row) => ({ ...row, status: null })),
    ];
    const { recipients, ...overview } = buildNotificationOverview(rows, { category, kind }, marketDateKey);

    const users = recipients.length
      ? await this.prisma.user.findMany({
          where: { id: { in: recipients.map((r) => r.userId) } },
          select: { id: true, name: true, phone: true, email: true },
        })
      : [];
    const userById = new Map(users.map((u) => [u.id, u]));
    return {
      ...overview,
      topRecipients: recipients.map((r) => {
        const user = userById.get(r.userId);
        return { ...r, userName: user?.name ?? null, userPhone: user?.phone ?? null, userEmail: user?.email ?? null };
      }),
    };
  }

  /** The actual notification sends for one calendar day (`YYYY-MM-DD`) in the market's zone — the lazy drill-down
   * behind `getNotificationOverview`'s per-day counts, fetched only when that day is clicked,
   * mirroring `PageVisitsTable`'s own fetch-once-per-row cache on the admin UI side. */
  async getNotificationDayDetail(
    date: string,
    filters: Pick<NotificationLogQueryDto, 'channel' | 'category' | 'kind' | 'userId'> = {},
  ): Promise<NotificationLogEntryDto[]> {
    // Bounds in the market's zone; a US day on which the clocks change is 23 or 25 hours long, not 24.
    const dayStart = new Date(zonedDayStart(date, MARKET_TIME_ZONE));
    const dayEnd = new Date(new Date(zonedDayEnd(date, MARKET_TIME_ZONE)).getTime() + 1);
    const { channel, category, kind, userId } = filters;
    const commonWhere = {
      sentAt: { gte: dayStart, lt: dayEnd },
      ...(channel ? { channel } : {}),
      ...(kind ? { kind } : {}),
    };

    const [listingLogs, userLogs] = await Promise.all([
      this.prisma.listingNotificationLog.findMany({
        where: {
          ...commonWhere,
          ...(userId
            ? { OR: [{ userId }, { listing: { ownerId: userId } }] }
            : {}),
        },
        include: {
          listing: {
            select: {
              id: true,
              title: true,
              owner: {
                select: { id: true, name: true, phone: true, email: true },
              },
            },
          },
          // Only ever set for `saved_search_match` — see ListingNotificationLog.userId's own doc
          // comment. Every other kind's recipient is the listing's own owner, read from the
          // `listing.owner` include above instead.
          user: { select: { id: true, name: true, phone: true, email: true } },
        },
      }),
      this.prisma.userNotificationLog.findMany({
        where: { ...commonWhere, ...(userId ? { userId } : {}) },
        include: {
          user: { select: { id: true, name: true, phone: true, email: true } },
        },
      }),
    ]);

    // An in-app send logs the id of the message it created, so its read state is the message's own:
    // readAt is set when the owner opens the thread (see MessagingService.markRead).
    const inAppById = await this.inAppMessagesFor(listingLogs, true);

    const fromListings: NotificationLogEntryDto[] = listingLogs.map((row) => {
      // `saved_search_match` notifies the matching seeker, not the listing's owner — `row.user`
      // is that seeker when this row was logged after the fix. An older `saved_search_match` row
      // never recorded who it went to, so there's nothing honest to show but null, rather than
      // falling back to the owner (who was never the actual recipient).
      const recipient =
        row.user ??
        (row.kind === 'saved_search_match' ? null : row.listing.owner);
      return {
        kind: row.kind,
        channel: row.channel,
        sentAt: row.sentAt.toISOString(),
        userId: recipient?.id ?? null,
        userName: recipient?.name ?? null,
        userPhone: recipient?.phone ?? null,
        userEmail: recipient?.email ?? null,
        listingId: row.listing.id,
        listingTitle: row.listing.title,
        ...this.deliveryOf(row, inAppById),
        ...this.previewOf(row, inAppById),
      };
    });
    const fromUsers: NotificationLogEntryDto[] = userLogs.map((row) => ({
      kind: row.kind,
      channel: row.channel,
      sentAt: row.sentAt.toISOString(),
      userId: row.user.id,
      userName: row.user.name,
      userPhone: row.user.phone,
      userEmail: row.user.email,
    }));

    const entries = await this.withPreferredChannel([...fromListings, ...fromUsers]);
    return entries
      .filter((e) => !isDuplicateMarker(e) && (!category || notificationKindInfo(e.kind).category === category))
      .sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  }

  /** Adds `preferredChannel` to the owner-alert rows, so the log shows the channel the owner chose next to the one that delivered. */
  private async withPreferredChannel(entries: NotificationLogEntryDto[]): Promise<NotificationLogEntryDto[]> {
    const userIds = [...new Set(entries.filter((e) => OWNER_ALERT_LOG_KINDS.has(e.kind) && e.userId).map((e) => e.userId as string))];
    if (userIds.length === 0) return entries;
    const prefs = await this.prisma.ownerAlertPreference.findMany({
      where: { userId: { in: userIds } },
      select: { userId: true, channels: true },
    });
    const first = new Map(prefs.map((p) => [p.userId, normalizeOwnerAlertOrder(p.channels)[0]]));
    return entries.map((e) =>
      OWNER_ALERT_LOG_KINDS.has(e.kind) ? { ...e, preferredChannel: (e.userId && first.get(e.userId)) || null } : e,
    );
  }

  /** The in-app messages behind a set of logged sends, keyed by message id. */
  private async inAppMessagesFor(
    rows: { channel: string; providerMessageId: string | null }[],
    withBody = false,
  ): Promise<Map<string, InAppMessageState>> {
    const ids = rows
      .filter((row) => row.channel === IN_APP_CHANNEL && row.providerMessageId)
      .map((row) => row.providerMessageId as string);
    if (ids.length === 0) return new Map();
    const messages = await this.prisma.message.findMany({
      where: { id: { in: ids } },
      select: { id: true, readAt: true, deletedAt: true, ...(withBody ? { body: true } : {}) },
    });
    return new Map(messages.map((m) => [m.id, m]));
  }

  /** Delivery state of one logged send. WhatsApp reports its own status back; an in-app message is
   * `read` once the owner opened the thread, `deleted` if it was removed, else `delivered` (sitting
   * in their inbox). Email and push report nothing, so those stay null. */
  private deliveryOf(
    row: { channel: string; providerMessageId: string | null; deliveryStatus: string | null; deliveryStatusAt: Date | null },
    inAppById: Map<string, InAppMessageState>,
  ): { deliveryStatus: string | null; deliveryStatusAt: string | null } {
    if (row.channel === IN_APP_CHANNEL) {
      const message = row.providerMessageId ? inAppById.get(row.providerMessageId) : undefined;
      if (!message) return { deliveryStatus: null, deliveryStatusAt: null };
      if (message.deletedAt) return { deliveryStatus: 'deleted', deliveryStatusAt: message.deletedAt.toISOString() };
      if (message.readAt) return { deliveryStatus: 'read', deliveryStatusAt: message.readAt.toISOString() };
      return { deliveryStatus: 'delivered', deliveryStatusAt: null };
    }
    return {
      deliveryStatus: row.deliveryStatus ?? null,
      deliveryStatusAt: row.deliveryStatusAt?.toISOString() ?? null,
    };
  }

  /** The opening of an in-app message, so the log shows what was said. A deleted message keeps its text out of the log. */
  private previewOf(
    row: { channel: string; providerMessageId: string | null },
    inAppById: Map<string, InAppMessageState>,
  ): { messagePreview?: string } {
    const message = row.channel === IN_APP_CHANNEL && row.providerMessageId ? inAppById.get(row.providerMessageId) : undefined;
    if (!message?.body || message.deletedAt) return {};
    const text = message.body.replace(/\s+/g, ' ').trim();
    return { messagePreview: text.length > 160 ? `${text.slice(0, 159)}…` : text };
  }

  /** Listing-scoped notification history for the moderation detail page. */
  async getListingNotificationHistory(
    listingId: string,
  ): Promise<NotificationLogEntryDto[]> {
    const rows = await this.prisma.listingNotificationLog.findMany({
      where: { listingId },
      orderBy: { sentAt: 'desc' },
      include: {
        listing: {
          select: {
            id: true,
            title: true,
            owner: {
              select: { id: true, name: true, phone: true, email: true },
            },
          },
        },
        user: { select: { id: true, name: true, phone: true, email: true } },
      },
    });

    const inAppById = await this.inAppMessagesFor(rows);
    const entries = rows.map((row) => {
      const recipient =
        row.user ??
        (row.kind === 'saved_search_match' ? null : row.listing.owner);
      return {
        kind: row.kind,
        channel: row.channel,
        sentAt: row.sentAt.toISOString(),
        userId: recipient?.id ?? null,
        userName: recipient?.name ?? null,
        userPhone: recipient?.phone ?? null,
        userEmail: recipient?.email ?? null,
        listingId: row.listing.id,
        listingTitle: row.listing.title,
        ...this.deliveryOf(row, inAppById),
      };
    });
    return this.withPreferredChannel(entries);
  }

  /** Every distinct `kind` value ever logged across both notification tables, for the Kind filter
   * dropdown on the notification-log page — there's no central enum of these (each call site logs
   * its own literal), so the valid set has to come from the data itself rather than being
   * hardcoded and risking drift as new kinds get added. */
  async getNotificationKinds(): Promise<string[]> {
    const [listingKinds, userKinds] = await Promise.all([
      this.prisma.listingNotificationLog.findMany({
        distinct: ['kind'],
        select: { kind: true },
      }),
      this.prisma.userNotificationLog.findMany({
        distinct: ['kind'],
        select: { kind: true },
      }),
    ]);
    const kinds = new Set(
      [...listingKinds, ...userKinds].map((row) => row.kind),
    );
    return [...kinds].sort();
  }

  /** A single session's full page-view trail plus its Visit summary, for the admin page-visits
   * screen's drill-down. */
  async getSessionTrail(sessionId: string): Promise<SessionTrailDto> {
    const [visit, pageViews, pageViewCount, sessionLoginRows] = await Promise.all([
      this.prisma.visit.findUnique({
        where: { sessionId },
        include: { user: { select: { name: true, phone: true, email: true, deletedAt: true } } },
      }),
      // Capped rather than unbounded — a long-lived tab left open for days is the only realistic
      // way a single session racks up more than this many rows.
      this.prisma.pageView.findMany({ where: { sessionId }, orderBy: { createdAt: 'asc' }, take: SESSION_TRAIL_CAP }),
      this.prisma.pageView.count({ where: { sessionId } }),
      this.prisma.loginEvent.findMany({
        where: { sessionId },
        include: { user: { select: { id: true, name: true, phone: true, email: true, deletedAt: true } } },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    if (!visit) throw new NotFoundException('No visit found for this session');

    // Same de-duplication as listPageVisits — one entry per account, not per login.
    const sessionLogins: PageVisitSessionLogin[] = [];
    for (const login of sessionLoginRows) {
      if (sessionLogins.some((l) => l.userId === login.user.id)) continue;
      sessionLogins.push({
        userId: login.user.id,
        name: login.user.name,
        phone: login.user.phone,
        email: login.user.email,
        deleted: login.user.deletedAt != null,
        method: login.method as LoginMethod,
        createdAt: login.createdAt.toISOString(),
      });
    }

    return {
      visit: {
        id: visit.id,
        sessionId: visit.sessionId,
        createdAt: visit.createdAt.toISOString(),
        userId: visit.userId,
        userName: visit.user?.name ?? null,
        userPhone: visit.user?.phone ?? null,
        userEmail: visit.user?.email ?? null,
        userDeleted: visit.user?.deletedAt != null,
        source: visit.source,
        medium: visit.medium,
        campaign: visit.campaign,
        campaignId: visit.campaignId ?? undefined,
        adGroupId: visit.adGroupId ?? undefined,
        campaignName: visit.campaignId ? CAMPAIGN_NAMES[visit.campaignId] : undefined,
        adGroupName: visit.adGroupId ? AD_GROUP_NAMES[visit.adGroupId] : undefined,
        landingPath: visit.landingPath,
        ip: visit.ip,
        ipCity: visit.ipCity,
        ipRegion: visit.ipRegion,
        ipCountry: visit.ipCountry,
        deviceType: visit.deviceType as DeviceType | null,
        os: visit.os as OsFamily | null,
        jsConfirmedAt: visit.jsConfirmedAt?.toISOString() ?? null,
        pageViewCount,
        sessionLogins,
      },
      pageViews: pageViews.map((p) => ({ path: p.path, query: p.query, createdAt: p.createdAt.toISOString() })),
    };
  }

  /** The admin users list — every user, filterable/sortable, with a derived notification status.
   * `welcomed`/`welcomedChannel`/`welcomedAt` come from the most recent `UserNotificationLog`
   * row with `kind: 'welcome'`, not from `User.welcomedAt` — that flag is set the moment a send
   * is *attempted*, regardless of whether it actually succeeded (see
   * docs/plans/whatsapp-welcome-mobile-signups.md's backfill, which found 34 users with the flag
   * set and zero real log rows). */
  async listUsers(query: ListUsersDto): Promise<AdminUsersPage> {
    const {
      offset = 0,
      from,
      to,
      q,
      name,
      phone,
      email,
      city,
      minLiveListings,
      maxLiveListings,
      minContactRevealsLeft,
      maxContactRevealsLeft,
      role,
      welcomed,
      purchase,
      sellerType,
      sort = 'createdAt_desc',
      limit,
    } = query;
    const userConditions: Prisma.Sql[] = [Prisma.sql`u."deletedAt" IS NULL`];
    const filteredConditions: Prisma.Sql[] = [];

    const addTextMatch = (value: string | undefined, expression: Prisma.Sql) => {
      const normalized = value?.trim();
      if (normalized) {
        userConditions.push(Prisma.sql`POSITION(LOWER(${normalized}) IN LOWER(${expression})) > 0`);
      }
    };

    if (from) userConditions.push(Prisma.sql`u."createdAt" >= ${new Date(from)}`);
    if (to) userConditions.push(Prisma.sql`u."createdAt" <= ${new Date(to)}`);
    if (role) userConditions.push(Prisma.sql`u."role" = ${role}`);
    if (sellerType) {
      userConditions.push(sellerType === 'unset' ? Prisma.sql`u."sellerType" IS NULL` : Prisma.sql`u."sellerType" = ${sellerType}`);
    }
    if (welcomed === 'yes') {
      userConditions.push(
        Prisma.sql`EXISTS (SELECT 1 FROM "UserNotificationLog" welcome WHERE welcome."userId" = u."id" AND welcome."kind" = 'welcome')`,
      );
    } else if (welcomed === 'no') {
      userConditions.push(
        Prisma.sql`NOT EXISTS (SELECT 1 FROM "UserNotificationLog" welcome WHERE welcome."userId" = u."id" AND welcome."kind" = 'welcome')`,
      );
    }

    // Purchase filter: the same three questions as the row highlights (usersWithPurchase / usersWithActivePurchase).
    const hasPaid = Prisma.sql`EXISTS (SELECT 1 FROM "Payment" pay WHERE pay."userId" = u."id" AND pay."status" = 'paid' AND pay."amount" > 0)`;
    if (purchase === 'purchased') userConditions.push(hasPaid);
    else if (purchase === 'never') userConditions.push(Prisma.sql`NOT ${hasPaid}`);
    else if (purchase === 'active') {
      userConditions.push(Prisma.sql`(
        EXISTS (SELECT 1 FROM "UserSubscription" sub WHERE sub."userId" = u."id" AND sub."startsAt" <= NOW() AND sub."endsAt" > NOW())
        OR EXISTS (SELECT 1 FROM "Listing" live WHERE live."ownerId" = u."id" AND (live."boostedUntil" > NOW() OR live."instantAlertsUntil" > NOW()))
      )`);
    }

    const normalizedQuery = q?.trim();
    if (normalizedQuery) {
      const phoneDigits = normalizedPhoneDigitsForSearch(normalizedQuery);
      const queryMatches = [
        Prisma.sql`POSITION(LOWER(${normalizedQuery}) IN LOWER(COALESCE(u."name", ''))) > 0`,
        Prisma.sql`POSITION(${normalizedQuery} IN COALESCE(u."phone", '')) > 0`,
        ...(phoneDigits && phoneDigits !== normalizedQuery
          ? [
              Prisma.sql`POSITION(${phoneDigits} IN COALESCE(u."phone", '')) > 0`,
            ]
          : []),
        Prisma.sql`POSITION(LOWER(${normalizedQuery}) IN LOWER(COALESCE(u."email", ''))) > 0`,
      ];
      userConditions.push(Prisma.sql`(${Prisma.join(queryMatches, ' OR ')})`);
    }
    addTextMatch(name, Prisma.sql`COALESCE(u."name", '')`);
    addTextMatch(phone, Prisma.sql`COALESCE(u."phone", '')`);
    addTextMatch(email, Prisma.sql`COALESCE(u."email", '')`);
    addTextMatch(city, Prisma.sql`COALESCE(c."name", '')`);

    if (minLiveListings !== undefined) {
      filteredConditions.push(Prisma.sql`"liveListings" >= ${minLiveListings}`);
    }
    if (maxLiveListings !== undefined) {
      filteredConditions.push(Prisma.sql`"liveListings" <= ${maxLiveListings}`);
    }
    if (minContactRevealsLeft !== undefined) {
      filteredConditions.push(Prisma.sql`"contactRevealsLeft" >= ${minContactRevealsLeft}`);
    }
    if (maxContactRevealsLeft !== undefined) {
      filteredConditions.push(Prisma.sql`"contactRevealsLeft" <= ${maxContactRevealsLeft}`);
    }

    const ctes = Prisma.sql`
      WITH user_base AS (
        SELECT
          u."id",
          u."createdAt",
          u."name",
          u."phone",
          u."email",
          c."name" AS "cityName",
          COALESCE((
            SELECT COUNT(*)::int FROM "Listing" l
            WHERE l."ownerId" = u."id" AND l."status" = 'active' AND l."publishState" = 'live'
          ), 0) AS "liveListings",
          ${
            sort === 'listings_desc'
              ? Prisma.sql`(SELECT COUNT(*)::int FROM "Listing" all_listings WHERE all_listings."ownerId" = u."id")`
            : Prisma.sql`0`} AS "allListings",
          GREATEST(0, COALESCE((
            SELECT setting."freeRevealsPerUser" FROM "ContactRevealSetting" setting
            WHERE setting."id" = 'singleton'
          ), 2) - COALESCE((
            SELECT COUNT(*)::int FROM "ContactReveal" reveal
            WHERE reveal."userId" = u."id" AND reveal."source" = 'free'
          ), 0)) AS "freeRevealsRemaining",
          COALESCE((
            SELECT SUM(batch."creditsRemaining")::int FROM "ContactRevealCreditBatch" batch
            WHERE batch."userId" = u."id" AND batch."expiresAt" > NOW() AND batch."creditsRemaining" > 0
          ), 0) AS "revealCreditsRemaining"
        FROM "User" u
        LEFT JOIN "City" c ON c."id" = u."cityId"
        WHERE ${Prisma.join(userConditions, ' AND ')}
      ),
      user_balances AS (
        SELECT
          user_base.*,
          "freeRevealsRemaining" + "revealCreditsRemaining" AS "contactRevealsLeft"
        FROM user_base
      ),
      filtered_users AS (
        SELECT * FROM user_balances
        ${
          filteredConditions.length > 0
            ? Prisma.sql`WHERE ${Prisma.join(filteredConditions, ' AND ')}`
            : Prisma.empty
        }
      )
    `;
    const order = USER_SORT_SQL[sort];
    const [totals, pageStats] = await Promise.all([
      this.prisma.$queryRaw<{ total: number }[]>(
        Prisma.sql`${ctes} SELECT COUNT(*)::int AS "total" FROM filtered_users`,
      ),
      this.prisma.$queryRaw<
        {
          id: string;
          liveListings: number;
          contactRevealsLeft: number;
          freeRevealsRemaining: number;
          revealCreditsRemaining: number;
        }[]
      >(
        Prisma.sql`${ctes}
          SELECT "id", "liveListings", "contactRevealsLeft", "freeRevealsRemaining", "revealCreditsRemaining"
          FROM filtered_users
          ORDER BY ${order.column} ${Prisma.raw(order.direction)} NULLS LAST, "id" ASC
          LIMIT ${limit} OFFSET ${offset}`,
      ),
    ]);
    const total = totals[0]?.total ?? 0;
    if (pageStats.length === 0) return { items: [], total };

    const userRows = await this.prisma.user.findMany({
      where: { id: { in: pageStats.map((user) => user.id) } },
      include: {
        city: true,
        ownerAlertPreference: { select: { channels: true } },
        notificationLogs: {
          where: { kind: 'welcome' },
          orderBy: { sentAt: 'desc' },
          take: 1,
        },
        _count: {
          select: { conversationsAsPoster: { where: { type: 'inquiry' } } },
        },
      },
    });
    const userById = new Map(userRows.map((user) => [user.id, user]));
    // Row highlights: who has bought before, and who holds something paid now (the same rules as the Page visits highlights).
    const pageUserIds = userRows.map((user) => user.id);
    const [purchasedIds, activePurchaseIds] = await Promise.all([
      this.usersWithPurchase(pageUserIds),
      this.usersWithActivePurchase(new Date(), pageUserIds),
    ]);

    return {
      items: pageStats.flatMap((stats) => {
        const u = userById.get(stats.id);
        if (!u) return [];
        return [
          {
            id: u.id,
            name: u.name,
            phone: u.phone,
            email: u.email,
            role: u.role,
            sellerType: u.sellerType,
            agencyName: u.agencyName,
            cityName: u.city?.name ?? null,
            liveListings: stats.liveListings,
            contactRevealsLeft: stats.contactRevealsLeft,
            freeRevealsRemaining: stats.freeRevealsRemaining,
            revealCreditsRemaining: stats.revealCreditsRemaining,
            enquiries: u._count.conversationsAsPoster,
            createdAt: u.createdAt.toISOString(),
            welcomed: u.notificationLogs.length > 0,
            welcomedChannel: u.notificationLogs[0]?.channel ?? null,
            welcomedAt: u.notificationLogs[0]?.sentAt.toISOString() ?? null,
            alertChannels: u.ownerAlertPreference ? normalizeOwnerAlertOrder(u.ownerAlertPreference.channels) : null,
            purchased: purchasedIds.has(u.id),
            activePurchase: activePurchaseIds.has(u.id),
          },
        ];
      }),
      total,
    };
  }

  /** Admin-triggered, deliberate (re)send of the welcome notification to one or many users at
   * once — the in-product counterpart to the one-off backfill script this session ran from the
   * terminal to fix the same gap this discovered (see
   * docs/plans/whatsapp-welcome-mobile-signups.md). No gate on `welcomedAt` or an existing
   * `UserNotificationLog` row: the admin is explicitly choosing to send, same trust-the-admin
   * posture as `setListingStatus`'s manual override above. Sequential, not `Promise.all` — this
   * hits an external API (SMTP / MSG91) per user and shouldn't fire them all concurrently. */
  async sendWelcome(userIds: string[], channel: WelcomeChannel): Promise<SendWelcomeResponseDto> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds }, deletedAt: null },
      select: { id: true, name: true, email: true, phone: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));

    const results: SendWelcomeResultDto[] = [];
    for (const userId of userIds) {
      const user = byId.get(userId);
      if (!user) {
        results.push({ userId, success: false, error: 'User not found' });
        continue;
      }

      let sentChannel: WelcomeChannel | null = null;
      if (channel === 'email') {
        if (!user.email) {
          results.push({ userId, success: false, error: 'No email on file' });
          continue;
        }
        sentChannel = await this.notificationsService.sendWelcomeEmail({ name: user.name, email: user.email });
      } else {
        if (!user.phone) {
          results.push({ userId, success: false, error: 'No phone on file' });
          continue;
        }
        sentChannel = await this.notificationsService.sendWelcomeWhatsapp({ name: user.name, phone: user.phone });
      }

      if (!sentChannel) {
        results.push({ userId, success: false, error: 'Send failed' });
        continue;
      }

      await this.prisma.userNotificationLog.create({ data: { userId, kind: 'welcome', channel: sentChannel } });
      results.push({ userId, success: true });
    }

    return {
      sent: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
      results,
    };
  }

  /** Free Agent Pro for the founding-broker programme (docs/plans/broker-paid-bundles.md,
   * Phase 1). Extends an active Pro rather than replacing it, keeps any stacked units, and writes
   * a payment-less UserSubscription row as the audit trail. Uses the same "Pro is active" message
   * and monthly boost credit a paid activation gets. */
  async grantAgentPro(userId: string, months: number, reason: AgentProGrantReason): Promise<{ agentProUntil: string }> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, email: true, phone: true, agentProUntil: true, agentProUnits: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const now = Date.now();
    const activeUntil = user.agentProUntil && user.agentProUntil.getTime() > now ? user.agentProUntil.getTime() : null;
    const endsAt = new Date((activeUntil ?? now) + months * 30 * 24 * 60 * 60 * 1000);
    const units = activeUntil ? user.agentProUnits : 1;

    await this.prisma.userSubscription.create({
      data: { userId, tier: 'agentPro', endsAt, grantReason: reason },
    });
    await this.prisma.user.update({ where: { id: userId }, data: { agentProUntil: endsAt, agentProUnits: units } });
    const monthKey = utcMonthKey();
    await this.prisma.proBoostCredit.upsert({
      where: { userId_monthKey: { userId, monthKey } },
      create: { userId, monthKey },
      update: {},
    });

    const settings = await this.subscriptionPlanSettingsService.getSettings();
    void this.notificationsService
      .notifyAgentProActivated(user, endsAt, units * settings.proListingSlotsPerUnit)
      .catch((err: unknown) => this.logger.warn(`Agent Pro grant message failed for ${userId}: ${String(err)}`));

    return { agentProUntil: endsAt.toISOString() };
  }

  /** Marks the user's RERA number as checked against the state register (or un-marks it). */
  async setReraVerified(userId: string, verified: boolean): Promise<{ reraVerifiedAt: string | null }> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { sellerType: true, reraNumber: true },
    });
    if (!user) throw new NotFoundException('User not found');
    if (verified && (user.sellerType !== 'agent' || !user.reraNumber)) {
      throw new BadRequestException('Only an agent with a RERA number on file can be verified');
    }
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { reraVerifiedAt: verified ? new Date() : null },
      select: { reraVerifiedAt: true },
    });
    return { reraVerifiedAt: updated.reraVerifiedAt?.toISOString() ?? null };
  }

  /** Grants or revokes admin from the admin app's user page — see
   * docs/plans/admin-grant-revoke-admin-role.md. Takes effect for the target on their next
   * admin request (AdminGuard re-reads the role), or their next login for a grant. */
  async setUserRole(userId: string, role: UserRole, adminId: string): Promise<{ role: UserRole }> {
    if (userId === adminId) {
      throw new BadRequestException('You cannot change your own admin access');
    }
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null, mergedIntoUserId: null },
      select: { role: true, phone: true, email: true },
    });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === role) return { role };

    if (
      role === 'user' &&
      isOnAdminAllowlist(user, {
        adminPhones: this.config?.get<string>('ADMIN_PHONES'),
        adminEmails: this.config?.get<string>('ADMIN_EMAILS'),
      })
    ) {
      throw new BadRequestException(
        'This account is on the ADMIN_EMAILS / ADMIN_PHONES list in the server settings, so it would become admin again at its next login. Remove it from that list first.',
      );
    }

    await this.prisma.user.update({ where: { id: userId }, data: { role } });
    this.logger.log(JSON.stringify({ event: 'admin_role_changed', userId, role, by: adminId }));
    return { role };
  }

  /** Admin-triggered (re)send of the "your ad is live" acknowledgement (see
   * docs/plans/post-ad-acknowledgement.md and NotificationsService.notifyListingPosted) for one
   * or many listings at once — the resend path that plan explicitly left out of scope, for
   * listings whose one-shot, fire-and-forget send at creation time never landed (an email/
   * WhatsApp failure, or an owner who had neither on file yet). Unlike sendWelcome above, this
   * DOES gate on an existing ListingNotificationLog('posted') row: the point is "send it for the
   * ones that slipped through", not a deliberate unconditional resend, so an admin can select a
   * mixed batch (some already sent, some not) without double-sending the ones that already went
   * out. Sequential, not `Promise.all` — hits an external API (SMTP / MSG91) per listing. */
  async sendPostedNotification(listingIds: string[]): Promise<SendPostedNotificationResponseDto> {
    const listings = await this.prisma.listing.findMany({
      where: { id: { in: listingIds } },
      include: {
        owner: { select: { name: true, email: true, phone: true } },
        city: true,
        area: true,
        notificationLogs: { where: { kind: 'posted' }, take: 1 },
      },
    });
    const byId = new Map(listings.map((l) => [l.id, l]));

    const results: SendPostedNotificationResultDto[] = [];
    for (const listingId of listingIds) {
      const listing = byId.get(listingId);
      if (!listing) {
        results.push({ listingId, success: false, error: 'Listing not found' });
        continue;
      }
      if (listing.notificationLogs.length > 0) {
        results.push({ listingId, success: false, error: 'Already sent' });
        continue;
      }
      if (listing.owner.phone === BULK_IMPORT_OWNER_PHONE) {
        results.push({ listingId, success: false, error: 'Bulk-import placeholder owner — no real recipient' });
        continue;
      }

      const sent = await this.notificationsService.notifyListingPosted(
        listing.owner,
        {
          id: listing.id,
          slug: listing.slug,
          category: listing.category,
          transactionType: listing.transactionType,
          cityName: listing.city.name,
          area: listing.area.name,
          title: listing.title,
        },
        listing.ownerId,
      );

      if (!sent) {
        results.push({ listingId, success: false, error: 'Owner has no email or phone on file' });
        continue;
      }

      await this.prisma.listingNotificationLog.create({
        data: { listingId, kind: 'posted', channel: sent.channel, providerMessageId: sent.messageId ?? null },
      });
      results.push({ listingId, success: true });
    }

    return {
      sent: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
      results,
    };
  }

  /**
   * Admin-triggered promotion of Boost and Instant Alerts to the owners of selected live ads —
   * the "Send boost promo" action on the listings dashboard.
   *
   * Unlike `sendPostedNotification` above, this is marketing, so the guard rails are different:
   * that one is a one-shot resend of something owed to the owner, this one is a pitch, and a
   * pitch that arrives twice is worse than one that never arrives.
   *
   *  - **A cooldown, not a once-ever gate.** `PROMO_COOLDOWN_DAYS` since the last promo for the
   *    same listing. A second nudge weeks later is fair; two in a week is spam.
   *  - **Only live ads.** Nothing to boost on an inactive, sold or expired listing, and asking
   *    someone to pay to promote one would be indefensible.
   *  - **Nothing to sell, nothing sent.** An ad already boosted *and* already on Instant Alerts
   *    is skipped — everything the message offers, the owner has bought.
   *  - **No placeholder owners**, same as the posted resend: a bulk-import row has no real
   *    recipient behind it.
   *
   * Prices come from the live admin-editable settings, not the copy, so the figure in the email
   * is the figure at checkout. The 7-day boost is quoted as the entry price; the dialog the link
   * opens offers both durations.
   *
   * Sequential rather than `Promise.all`: one external send (SMTP / WhatsApp) per listing.
   */
  async sendBoostPromotion(
    listingIds: string[],
    opts: { channel?: 'outbound' | 'in_app'; adminId?: string; skipCooldown?: boolean } = {},
  ): Promise<SendPostedNotificationResponseDto> {
    // The message offers something to buy, and reaches people in the apps: refused where they cannot buy.
    assertBothAppsSell();
    const inApp = opts.channel === 'in_app';
    if (inApp && !opts.adminId) throw new BadRequestException('An in-app message needs a sending admin');
    const cooldownStart = new Date(Date.now() - PROMO_COOLDOWN_DAYS * 24 * 60 * 60 * 1000);
    const [listings, boostPrices, alertsPrices, promo] = await Promise.all([
      this.prisma.listing.findMany({
        where: { id: { in: listingIds } },
        include: {
          owner: { select: { name: true, email: true, phone: true } },
          city: true,
          area: true,
          notificationLogs: {
            // Each surface has its own cooldown: an email/WhatsApp promotion two days ago should not
            // block the in-app message (a different, free surface the owner may actually see), and
            // the other way round. Within a surface it is still "anything recently", not "how many".
            where: {
              kind: BOOST_PROMO_NOTIFICATION_KIND,
              sentAt: { gte: cooldownStart },
              channel: inApp ? IN_APP_CHANNEL : { not: IN_APP_CHANNEL },
            },
            take: 1,
          },
        },
      }),
      this.boostPricingSettingsService.getSettings(),
      this.instantAlertsPricingSettingsService.getSettings(),
      // The app auto-applies this code at checkout (ACTIVE_PROMO_CODE), so the message has to
      // quote the price that code produces or it would undersell — or worse, overstate. Read from
      // the row, never assumed: no row, inactive or expired means the plain, no-offer wording.
      // Redemption caps are deliberately *not* checked here: maxRedemptionsPerUser is per seller
      // and one shared query cannot answer it for a batch, so the offer is quoted and the checkout
      // is the authority — a seller who has already used it sees full price there, which is the
      // same thing that happens today on the post-ad screen.
      this.prisma.discountCode.findUnique({ where: { code: ACTIVE_PROMO_CODE } }),
    ]);
    const byId = new Map(listings.map((l) => [l.id, l]));
    const now = Date.now();
    const offerPercent =
      promo && promo.active && (promo.expiresAt === null || promo.expiresAt.getTime() > now)
        ? promo.discountPercent
        : undefined;
    const promoDays = promoBoostDays(boostPrices);

    const results: SendPostedNotificationResultDto[] = [];
    for (const listingId of listingIds) {
      const listing = byId.get(listingId);
      if (!listing) {
        results.push({ listingId, success: false, error: 'Listing not found' });
        continue;
      }
      if (listing.status !== 'active' || listing.expiresAt.getTime() <= now) {
        results.push({ listingId, success: false, error: 'Not a live listing — nothing to promote' });
        continue;
      }
      if (listing.owner.phone === BULK_IMPORT_OWNER_PHONE) {
        results.push({ listingId, success: false, error: 'Bulk-import placeholder owner — no real recipient' });
        continue;
      }
      // Instant Alerts is part of every boost, so a boosted ad has already bought everything the
      // message offers.
      if (isListingBoosted(listing, now)) {
        results.push({ listingId, success: false, error: 'Already boosted' });
        continue;
      }
      // The staged follow-ups (4 hours, 1 day, 3 days after posting) are meant to follow one another inside the cooldown;
      // they keep their own once-per-stage rule and minimum gap (BoostFollowupJob).
      if (!opts.skipCooldown && listing.notificationLogs.length > 0) {
        results.push({
          listingId,
          success: false,
          error: `Promoted in the last ${PROMO_COOLDOWN_DAYS} days`,
        });
        continue;
      }

      const boostBasePrice = boostPriceFor(listing.category, promoDays, boostPrices);
      const bundleBasePrice = boostBasePrice + alertsPrices.instantAlertsPrice;
      const promoOffer = offerPercent
        ? {
            discountPercent: offerPercent,
            boostBasePrice,
            bundleBasePrice,
            endsOn: formatOfferEnd(promo!.expiresAt),
          }
        : undefined;

      if (inApp) {
        const site = process.env.PUBLIC_SITE_URL ?? 'https://www.bhavano.com';
        const boostLink = `${site}${boostMessagePath(listing.id)}`;
        try {
          const longBase = boostPriceFor(listing.category, 30, boostPrices);
          const quoteLonger = promoDays !== 30 && enabledBoostDurations(boostPrices).includes(30);
          await this.sendInAppBoostMessage(opts.adminId!, listing, {
            title: listing.title,
            location: `${listing.area.name}, ${listing.city.name}`,
            boostPrice: offerPercent ? promoPriceFor(boostBasePrice, offerPercent) : boostBasePrice,
            boostDays: promoDays,
            ...(quoteLonger
              ? { longer: { days: 30, price: offerPercent ? promoPriceFor(longBase, offerPercent) : longBase } }
              : {}),
            offer: promoOffer,
            boostLink,
          });
          results.push({ listingId, success: true });
        } catch (error) {
          this.logger.warn(
            `In-app boost message failed for listing ${listingId}: ${error instanceof Error ? error.message : String(error)}`,
          );
          results.push({ listingId, success: false, error: 'In-app message failed' });
        }
        continue;
      }

      const channels = await this.notificationsService.notifyBoostPromotion(
        await this.notificationsService.withChannelSwitches(listing.ownerId, listing.owner),
        {
          id: listing.id,
          title: listing.title,
          cityName: listing.city.name,
          area: listing.area.name,
        },
        {
          // `promoPriceFor` rounds the way PaymentsService.previewBoostPricing does, so the figure
          // in the message is the figure on the screen the buttons open.
          boostPrice: offerPercent ? promoPriceFor(boostBasePrice, offerPercent) : boostBasePrice,
          bundlePrice: offerPercent ? promoPriceFor(bundleBasePrice, offerPercent) : bundleBasePrice,
          boostDays: promoDays,
          alertsPrice: alertsPrices.instantAlertsPrice,
          ...(offerPercent
            ? {
                offer: {
                  discountPercent: offerPercent,
                  boostBasePrice,
                  bundleBasePrice,
                  endsOn: formatOfferEnd(promo!.expiresAt),
                },
              }
            : {}),
        },
      );

      if (channels.length === 0) {
        results.push({
          listingId,
          success: false,
          // The three causes need three different actions from an admin: chase an email address,
          // fix the WhatsApp template config, or accept there is no way to reach this owner.
          error: listing.owner.email
            ? 'Send failed'
            : listing.owner.phone
              ? 'Owner has no email, and the WhatsApp promo send failed or is unconfigured (MSG91_WHATSAPP_BOOST_PROMO_TEMPLATE_NAME/_NAMESPACE)'
              : 'Owner has no email or phone on file',
        });
        continue;
      }

      // One row per channel — an owner with both gets two, which is what the cooldown query then
      // reads ("has anything gone out recently", not "how many"). A single row with a combined
      // channel string would be a new value for every reader of `channel` to learn.
      await this.prisma.listingNotificationLog.createMany({
        data: channels.map(({ channel, messageId }) => ({
          listingId,
          kind: BOOST_PROMO_NOTIFICATION_KIND,
          channel,
          // Null for email, MSG91's request_id for WhatsApp — the key its delivery/read webhook
          // correlates back by, exactly as the posted-notification row stores it.
          providerMessageId: messageId ?? null,
        })),
      });
      results.push({ listingId, success: true });
    }

    return {
      sent: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
      results,
    };
  }

  /** Delivers one Boost message into the owner's inbox as a "Bhavano" announcement thread: the
   * message, the realtime unread update for any open client, and the mobile push — the same three
   * things `MessagingController.sendMessage` does for a chat message, because this is one. The
   * push and the unread update are best-effort side effects of a message that already exists, so
   * their failure never fails the send. The log row is written last and carries the message id so a
   * row can always be traced back to the exact message. */
  private async sendInAppBoostMessage(
    adminId: string,
    listing: { id: string; title: string; category: ListingCategory },
    input: BoostMessageInput,
  ): Promise<void> {
    const imageUrl = await this.messagingService.getListingPushImageUrl(listing.id).catch(() => undefined);
    const { conversationId, message, recipientId, listingTitle } = await this.messagingService.sendAnnouncement(
      listing.id,
      adminId,
      buildBoostMessageBody(input),
      buildBoostMessageCard(input, { id: listing.id, category: listing.category, imageUrl: imageUrl ?? null }),
    );
    this.deliverStaffMessage({ conversationId, message, recipientId, listingId: listing.id, listingTitle, imageUrl });
    await this.prisma.listingNotificationLog.create({
      data: {
        listingId: listing.id,
        kind: BOOST_PROMO_NOTIFICATION_KIND,
        channel: IN_APP_CHANNEL,
        providerMessageId: message.id,
      },
    });
  }

  /** The "your Featured ad is ending" message (docs/plans/featured-expiry-reminder.md): the in-app announcement with a Renew button
   * (same push and unread update as the Boost message), and an email copy when the owner has an address. Returns false when the ad is
   * gone or not worth messaging. The caller (FeaturedExpiryReminderJob) owns the once-per-period rule; this writes the log rows. */
  async sendFeaturedExpiryReminder(listingId: string, daysLeft: number, adminId: string): Promise<boolean> {
    if (!bothAppsSell(MARKET)) return false;
    const context = await this.featuredReminderContext(listingId);
    if (!context) return false;
    const { listing, base, boostedUntil } = context;
    const input = { ...base, daysLeft, endsOn: formatOfferEnd(boostedUntil) };
    const inApp = { ...input, renewLink: context.link(expiryReminderPath(listing.id)) };
    await this.deliverFeaturedReminder({
      listing,
      adminId,
      kind: `featured_expiry_${daysLeft}d`,
      body: buildExpiryReminderBody(inApp),
      card: (imageUrl) => buildExpiryReminderCard(inApp, { id: listing.id, category: listing.category, imageUrl }),
      email: buildExpiryReminderEmail({ ...input, renewLink: context.link(expiryReminderPath(listing.id, 'featured_expiry_email')) }),
    });
    return true;
  }

  /** The follow-up the day after a Featured period ends, in-app and by email. Same contract as `sendFeaturedExpiryReminder`. */
  async sendFeaturedEndedMessage(listingId: string, adminId: string): Promise<boolean> {
    if (!bothAppsSell(MARKET)) return false;
    const context = await this.featuredReminderContext(listingId);
    if (!context) return false;
    const { listing, base, boostedUntil } = context;
    const input = { ...base, endedOn: formatOfferEnd(boostedUntil) };
    const inApp = { ...input, renewLink: context.link(expiryReminderPath(listing.id)) };
    await this.deliverFeaturedReminder({
      listing,
      adminId,
      kind: FEATURED_ENDED_KIND,
      body: buildFeaturedEndedBody(inApp),
      card: (imageUrl) => buildFeaturedEndedCard(inApp, { id: listing.id, category: listing.category, imageUrl }),
      email: buildFeaturedEndedEmail({ ...input, renewLink: context.link(expiryReminderPath(listing.id, 'featured_expiry_email')) }),
    });
    return true;
  }

  /** What both Featured messages need: the ad, the renewal price and what the ad got while Featured. Null when there is nothing to send. */
  private async featuredReminderContext(listingId: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: {
        city: true,
        area: true,
        owner: { select: { phone: true, email: true, name: true } },
        listingBoosts: { orderBy: { boostedFrom: 'desc' }, take: 1, select: { boostedFrom: true } },
      },
    });
    if (!listing || !listing.boostedUntil || listing.owner.phone === BULK_IMPORT_OWNER_PHONE) return null;
    const boostPrices = await this.boostPricingSettingsService.getSettings();
    const renewDays = promoBoostDays(boostPrices);
    const since = listing.listingBoosts?.[0]?.boostedFrom;
    const site = process.env.PUBLIC_SITE_URL ?? 'https://www.bhavano.com';
    return {
      listing,
      boostedUntil: listing.boostedUntil,
      link: (path: string) => `${site}${path}`,
      base: {
        title: listing.title,
        location: `${listing.area.name}, ${listing.city.name}`,
        renewDays,
        renewPrice: boostPriceFor(listing.category, renewDays, boostPrices),
        results: since ? await this.featuredResults(listing.id, listing.ownerId, since, listing.boostedUntil) : undefined,
      },
    };
  }

  /** Distinct people other than the owner within the period. A failed count drops the figures, never the message. */
  private async featuredResults(listingId: string, ownerId: string, from: Date, to: Date): Promise<FeaturedResults | undefined> {
    const createdAt = { gte: from, lte: to };
    try {
      const [viewers, interests, reveals] = await Promise.all([
        this.prisma.listingView.groupBy({ by: ['viewerKey'], where: { listingId, createdAt, viewerKey: { not: `user:${ownerId}` } } }),
        this.prisma.listingInterest.count({ where: { listingId, createdAt, userId: { not: ownerId } } }),
        this.prisma.contactReveal.count({ where: { listingId, createdAt, userId: { not: ownerId } } }),
      ]);
      return { views: viewers.length, interests, reveals };
    } catch (error) {
      this.logger.warn(`Featured results unavailable for listing ${listingId}: ${error instanceof Error ? error.message : String(error)}`);
      return undefined;
    }
  }

  /** The in-app announcement first (it is what the job's once-per-period rule reads), then the email, best-effort. */
  private async deliverFeaturedReminder(params: {
    listing: { id: string; owner: { email: string | null; name: string | null; phone: string | null } };
    adminId: string;
    kind: string;
    body: string;
    card: (imageUrl: string | null) => BoostOfferMessageCardDto;
    email: FeaturedReminderEmail;
  }): Promise<void> {
    const { listing, adminId, kind, body, card, email } = params;
    const imageUrl = await this.messagingService.getListingPushImageUrl(listing.id).catch(() => undefined);
    const { conversationId, message, recipientId, listingTitle } = await this.messagingService.sendAnnouncement(
      listing.id,
      adminId,
      body,
      card(imageUrl ?? null),
    );
    this.deliverStaffMessage({ conversationId, message, recipientId, listingId: listing.id, listingTitle, imageUrl });
    await this.prisma.listingNotificationLog.create({
      data: { listingId: listing.id, kind, channel: IN_APP_CHANNEL, providerMessageId: message.id },
    });
    try {
      const owner = await this.notificationsService.withChannelSwitches(recipientId, listing.owner);
      if (await this.notificationsService.sendFeaturedReminderEmail(owner, email)) {
        await this.prisma.listingNotificationLog.create({ data: { listingId: listing.id, kind, channel: 'email' } });
      }
    } catch (error) {
      this.logger.warn(`Featured reminder email failed for listing ${listing.id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /** "How was posting this ad?" (docs/plans/post-ad-experience-feedback.md): the same announcement thread, push and unread update as
   * the Boost message, with a Share feedback button that opens the feedback page. Returns false when the ad is gone or its owner is
   * a placeholder account. The caller (PostFeedbackRequestJob) owns the once-per-ad rule; this writes the log row it reads. */
  async sendPostFeedbackRequest(listingId: string, adminId: string): Promise<boolean> {
    const listing = await this.prisma.listing.findUnique({
      where: { id: listingId },
      include: { city: true, area: true, owner: { select: { phone: true } } },
    });
    if (!listing || listing.owner.phone === BULK_IMPORT_OWNER_PHONE) return false;
    const input = {
      title: listing.title,
      location: `${listing.area.name}, ${listing.city.name}`,
      link: `${process.env.PUBLIC_SITE_URL ?? 'https://www.bhavano.com'}${postFeedbackRequestPath(listing.id)}`,
    };
    const imageUrl = await this.messagingService.getListingPushImageUrl(listing.id).catch(() => undefined);
    const { conversationId, message, recipientId, listingTitle } = await this.messagingService.sendAnnouncement(
      listing.id,
      adminId,
      buildPostFeedbackBody(input),
      buildPostFeedbackCard(input, { id: listing.id, imageUrl: imageUrl ?? null }),
    );
    this.deliverStaffMessage({ conversationId, message, recipientId, listingId: listing.id, listingTitle, imageUrl });
    await this.prisma.listingNotificationLog.create({
      data: {
        listingId: listing.id,
        kind: POST_FEEDBACK_REQUEST_KIND,
        channel: IN_APP_CHANNEL,
        providerMessageId: message.id,
      },
    });
    return true;
  }

  /** Merges several tables that each already carry a userId-ish field + timestamp (logins,
   * owned listings, sent messages, favourites, viewed listings) into one sorted timeline,
   * rather than duplicating that data into a new unified log table. */
  async getUserActivity(userId: string): Promise<UserActivityDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { city: true, ownerAlertPreference: { select: { channels: true, offChannels: true } } },
    });
    if (!user) throw new NotFoundException(`User ${userId} not found`);

    const [logins, listings, ownedListings, listingEdits, messages, favourites, views, visits] =
      await Promise.all([
        this.prisma.loginEvent.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: ACTIVITY_LIMIT_PER_SOURCE,
        }),
        this.prisma.listing.findMany({
          where: { ownerId: userId },
          orderBy: { createdAt: 'desc' },
          take: ACTIVITY_LIMIT_PER_SOURCE,
          select: { id: true, title: true, createdAt: true },
        }),
        // This is a full inventory for the admin table, separate from the capped activity timeline.
        this.prisma.listing.findMany({
          where: { ownerId: userId },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            category: true,
            transactionType: true,
            status: true,
            publishState: true,
            moderationState: true,
            city: { select: { name: true } },
            area: { select: { name: true } },
            price: true,
            createdAt: true,
            expiresAt: true,
            viewCount: true,
          },
        }),
        // A real content edit, not "the row got touched" — view/like counters and boost
        // rotation all call prisma.listing.update() too, which bumps updatedAt via Prisma's own
        // @updatedAt regardless of which field actually changed. Comparing updatedAt to
        // createdAt used to flag literally every listing as "updated" the moment it got its
        // first view (routinely the owner's own view, right after posting) — ListingEditLog
        // exists specifically so this can be a precise "did the content actually change" signal.
        this.prisma.listingEditLog.findMany({
          where: { actorId: userId, actorType: 'owner', action: 'updated' },
          orderBy: { createdAt: 'desc' },
          take: ACTIVITY_LIMIT_PER_SOURCE,
          include: { listing: { select: { title: true } } },
        }),
        this.prisma.message.findMany({
          where: { senderId: userId },
          orderBy: { createdAt: 'desc' },
          take: ACTIVITY_LIMIT_PER_SOURCE,
          select: { id: true, body: true, createdAt: true },
        }),
        this.prisma.favourite.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: ACTIVITY_LIMIT_PER_SOURCE,
          include: { listing: { select: { title: true } } },
        }),
        this.prisma.listingView.findMany({
          where: { viewerKey: `user:${userId}` },
          orderBy: { createdAt: 'desc' },
          take: ACTIVITY_LIMIT_PER_SOURCE,
          include: { listing: { select: { title: true } } },
        }),
        this.prisma.visit.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: ACTIVITY_LIMIT_PER_SOURCE,
        }),
      ]);

    const visitPageViewCounts = visits.length
      ? await this.prisma.pageView.groupBy({
          by: ['sessionId'],
          where: { sessionId: { in: visits.map((v) => v.sessionId) } },
          _count: { _all: true },
        })
      : [];
    const visitPageViewCountBySessionId = new Map(visitPageViewCounts.map((c) => [c.sessionId, c._count._all]));

    const events: ActivityEventDto[] = [
      ...logins.map((l) => ({
        type: 'login' as const,
        timestamp: l.createdAt.toISOString(),
        summary: `Logged in via ${l.method}`,
        refId: l.id,
      })),
      ...listings.map((l) => ({
        type: 'listing_posted' as const,
        timestamp: l.createdAt.toISOString(),
        summary: `Posted listing "${l.title}"`,
        refId: l.id,
      })),
      ...listingEdits.map((e) => ({
        type: 'listing_updated' as const,
        timestamp: e.createdAt.toISOString(),
        summary: `Updated listing "${e.listing.title}"`,
        refId: e.listingId,
      })),
      ...messages.map((m) => ({
        type: 'message_sent' as const,
        timestamp: m.createdAt.toISOString(),
        summary: `Sent a message: "${m.body.slice(0, 60)}"`,
        refId: m.id,
      })),
      ...favourites.map((f) => ({
        type: 'favourite_added' as const,
        timestamp: f.createdAt.toISOString(),
        summary: `Favourited "${f.listing.title}"`,
        refId: f.listingId,
      })),
      ...views.map((v) => ({
        type: 'listing_viewed' as const,
        timestamp: v.createdAt.toISOString(),
        summary: `Viewed "${v.listing.title}"`,
        refId: v.listingId,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, ACTIVITY_TIMELINE_CAP);

    return {
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        cityName: user.city?.name ?? null,
        role: user.role,
        sellerType: user.sellerType,
        agencyName: user.agencyName,
        reraNumber: user.reraNumber,
        reraVerifiedAt: user.reraVerifiedAt?.toISOString() ?? null,
        agentProUntil: user.agentProUntil?.toISOString() ?? null,
        createdAt: user.createdAt.toISOString(),
        acquisitionSource: user.acquisitionSource,
        acquisitionMedium: user.acquisitionMedium,
        acquisitionCampaign: user.acquisitionCampaign,
        alertChannels: user.ownerAlertPreference ? normalizeOwnerAlertOrder(user.ownerAlertPreference.channels) : null,
        offChannels: normalizeOffChannels(user.ownerAlertPreference?.offChannels),
      },
      ownedListings: ownedListings.map((listing) => ({
        id: listing.id,
        title: listing.title,
        category: listing.category,
        transactionType: listing.transactionType,
        status: listing.status,
        publishState: listing.publishState,
        moderationState: listing.moderationState,
        cityName: listing.city.name,
        area: listing.area.name,
        price: listing.price,
        createdAt: listing.createdAt.toISOString(),
        expiresAt: listing.expiresAt.toISOString(),
        viewCount: listing.viewCount,
      })),
      events,
      visits: visits.map((v) => ({
        id: v.id,
        sessionId: v.sessionId,
        source: v.source,
        medium: v.medium,
        campaign: v.campaign,
        landingPath: v.landingPath,
        ipCity: v.ipCity,
        ipRegion: v.ipRegion,
        ipCountry: v.ipCountry,
        deviceType: v.deviceType as DeviceType | null,
        createdAt: v.createdAt.toISOString(),
        pageViewCount: visitPageViewCountBySessionId.get(v.sessionId) ?? 0,
      })),
    };
  }

  getRateLimitSettings(): Promise<RateLimitSettingsDto> {
    return this.rateLimitService.getSettings();
  }

  updateRateLimitSettings(dto: UpdateRateLimitsDto): Promise<RateLimitSettingsDto> {
    return this.rateLimitService.updateSettings(dto);
  }

  getContactRevealSettings(): Promise<ContactRevealSettingsDto> {
    return this.contactRevealService.getSettings();
  }

  updateContactRevealSettings(dto: UpdateContactRevealSettingsDto): Promise<ContactRevealSettingsDto> {
    return this.contactRevealService.updateSettings(dto);
  }

  getBoostPricingSettings() {
    return this.boostPricingSettingsService.getSettings();
  }

  updateBoostPricingSettings(dto: UpdateBoostPricingDto) {
    return this.boostPricingSettingsService.updateSettings(dto);
  }

  getSubscriptionPlanSettings() {
    return this.subscriptionPlanSettingsService.getSettings();
  }

  updateSubscriptionPlanSettings(dto: UpdateSubscriptionPlanDto) {
    return this.subscriptionPlanSettingsService.updateSettings(dto);
  }

  getInstantAlertsPricingSettings() {
    return this.instantAlertsPricingSettingsService.getSettings();
  }

  updateInstantAlertsPricingSettings(dto: UpdateInstantAlertsPricingDto) {
    return this.instantAlertsPricingSettingsService.updateSettings(dto);
  }

  getPlatformFeeSettings() {
    return this.platformFeeSettingsService.getSettings();
  }

  updatePlatformFeeSettings(dto: UpdatePlatformFeeDto) {
    return this.platformFeeSettingsService.updateSettings(dto);
  }

  /** Admin-managed discount codes — see docs/plans/contact-reveal-credits.md. `redemptionCount`
   * is derived from DiscountCodeRedemption (only created once a payment is actually `paid`), not
   * a denormalized counter, same "derive from the log" convention as everything else admin-
   * facing in this file. */
  async listDiscountCodes(query: ListDiscountCodesDto): Promise<AdminDiscountCodesPage> {
    const { offset, limit } = query;

    const [rows, total] = await Promise.all([
      this.prisma.discountCode.findMany({
        include: { _count: { select: { redemptions: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: offset ?? 0,
        take: limit,
      }),
      this.prisma.discountCode.count(),
    ]);

    return {
      items: rows.map((row) => this.toDiscountCodeDto(row)),
      total,
    };
  }

  async createDiscountCode(dto: CreateDiscountCodeDto): Promise<DiscountCodeDto> {
    const row = await this.prisma.discountCode.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        discountPercent: dto.discountPercent,
        maxRedemptions: dto.maxRedemptions,
        maxRedemptionsPerUser: dto.maxRedemptionsPerUser ?? 1,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
      include: { _count: { select: { redemptions: true } } },
    });
    return this.toDiscountCodeDto(row);
  }

  async setDiscountCodeActive(id: string, active: boolean): Promise<DiscountCodeDto> {
    const row = await this.prisma.discountCode.update({
      where: { id },
      data: { active },
      include: { _count: { select: { redemptions: true } } },
    });
    return this.toDiscountCodeDto(row);
  }

  private toDiscountCodeDto(row: {
    id: string;
    code: string;
    discountPercent: number;
    maxRedemptions: number | null;
    maxRedemptionsPerUser: number;
    expiresAt: Date | null;
    active: boolean;
    createdAt: Date;
    _count: { redemptions: number };
  }): DiscountCodeDto {
    return {
      id: row.id,
      code: row.code,
      discountPercent: row.discountPercent,
      maxRedemptions: row.maxRedemptions,
      maxRedemptionsPerUser: row.maxRedemptionsPerUser,
      redemptionCount: row._count.redemptions,
      expiresAt: row.expiresAt?.toISOString() ?? null,
      active: row.active,
      createdAt: row.createdAt.toISOString(),
    };
  }

  /** Manual override for support cases (e.g. a payment that should still get the boost, or a
   * refund) — just clears the denormalized fields the browse query actually reads; the
   * ListingBoost/Payment audit rows are left untouched. Surfaced from the Subscriptions screen's
   * per-row action now — the boosts-only listing this used to pair with was folded into that
   * unified feed (`listPayments` below already covers every purchased boost). */
  async revokeBoost(listingId: string): Promise<void> {
    await this.prisma.listing.update({ where: { id: listingId }, data: { boostedUntil: null, boostRank: null } });
  }

  /** Every purchase in one feed, whatever its purpose — the boosts-only screen above only ever
   * covers `listing_boost`; this is where support looks up a Bhavano Plus/Agent Pro/seller slot
   * pack/contact-reveal-credits/instant-alerts purchase instead of hunting through five separate
   * screens. `expiresAt` isn't a Payment column — it's read off whichever of the four
   * purpose-specific audit-trail rows this payment actually created (see AdminPaymentDto's own
   * doc comment), so it's resolved here per-row rather than in the query itself. */
  async listPayments(query: ListPaymentsDto): Promise<AdminPaymentsPage> {
    const { offset, from, to, userId, listingId, purpose, status, provider, listingTitle, source, sort, limit } = query;

    const where: Prisma.PaymentWhereInput = {
      ...(from || to
        ? { createdAt: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) } }
        : {}),
      ...(userId ? { userId } : {}),
      ...(listingId ? { listingId } : {}),
      ...(purpose ? { purpose } : {}),
      ...(status ? { status } : {}),
      ...(provider ? { provider } : {}),
      ...(source ? { source } : {}),
    };
    const listingTitleClause = parseTextFilter(listingTitle);
    // parseTextFilter is typed for Visit's nullable string columns (StringNullableFilter);
    // Listing.title is required, so its own filter type (StringFilter) has no `| null` on
    // `equals` — parseTextFilter never actually produces one (see its own doc comment), so this
    // is a safe narrowing, not a real type mismatch.
    if (listingTitleClause) where.listing = { title: listingTitleClause as Prisma.StringFilter };

    const [rows, total, sales] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        include: {
          user: { select: { name: true, phone: true, email: true } },
          listing: { select: { title: true } },
          discountCode: { select: { code: true } },
          listingBoost: { select: { boostedUntil: true } },
          listingInstantAlert: { select: { activeUntil: true } },
          subscription: { select: { endsAt: true } },
          contactRevealCreditBatch: { select: { expiresAt: true } },
        },
        orderBy: ADMIN_PAYMENT_ORDER_BY[sort ?? 'createdAt_desc'],
        skip: offset ?? 0,
        take: limit,
      }),
      this.prisma.payment.count({ where }),
      // ANDed with the filters rather than spread over them, so a "Failed" status filter totals
      // nothing instead of being overridden.
      this.prisma.payment.groupBy({
        by: ['currency'],
        where: { AND: [where, { status: 'paid', amount: { gt: 0 } }] },
        _count: { _all: true },
        _sum: { amount: true },
      }),
    ]);

    return {
      items: rows.map((p) => {
        const expiresAt =
          p.listingBoost?.boostedUntil ??
          p.listingInstantAlert?.activeUntil ??
          p.subscription?.endsAt ??
          p.contactRevealCreditBatch?.expiresAt ??
          null;

        return {
          id: p.id,
          purpose: p.purpose,
          amount: p.amount,
          currency: p.currency,
          status: p.status,
          provider: p.provider,
          createdAt: p.createdAt.toISOString(),
          paidAt: p.paidAt?.toISOString() ?? null,
          expiresAt: expiresAt?.toISOString() ?? null,
          userId: p.userId,
          userName: p.user.name,
          userPhone: p.user.phone,
          userEmail: p.user.email,
          ...(p.listingId ? { listingId: p.listingId, listingTitle: p.listing?.title } : {}),
          ...(p.boostDays ? { boostDays: p.boostDays } : {}),
          ...(p.boostIncludesInstantAlerts ? { boostIncludesInstantAlerts: true } : {}),
          ...(p.subscriptionMonths ? { subscriptionMonths: p.subscriptionMonths } : {}),
          ...(p.agentProUnits ? { agentProUnits: p.agentProUnits } : {}),
          ...(p.creditPackSize ? { creditPackSize: p.creditPackSize } : {}),
          ...(p.discountCode ? { discountCode: p.discountCode.code } : {}),
          ...(p.source ? { source: p.source } : {}),
        };
      }),
      total,
      sales: sales.map((s) => ({ currency: s.currency, count: s._count._all, amount: s._sum.amount ?? 0 })),
    };
  }

  /** The unmet-demand queue — Phase 0 of docs/plans/property-requirements-demand-side.md.
   *
   * This screen *is* the matching engine for now. At 1-3 captures a day a person reads each one,
   * searches the catalogue by hand, calls the seeker, or points outreach at owners in that exact
   * area — which is also how the inventory those areas lack gets recruited. `openTotal` is
   * deliberately unfiltered: it answers "is anyone actually working this?", which a filtered
   * count cannot. */
  async listRequirements(query: ListRequirementsDto): Promise<AdminRequirementsPage> {
    const { status, offset, limit } = query;
    const where: Prisma.RequirementWhereInput = status ? { status } : {};

    const [rows, total, openTotal] = await Promise.all([
      this.prisma.requirement.findMany({
        where,
        include: {
          city: true,
          area: true,
          seeker: { select: { name: true, phone: true, email: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: offset ?? 0,
        take: limit,
      }),
      this.prisma.requirement.count({ where }),
      this.prisma.requirement.count({ where: { status: 'open' } }),
    ]);

    const areaNames = await areaNamesFor(this.prisma, rows);
    return {
      items: rows.map((row) => ({
        ...toRequirementDto(row, areaNames),
        seekerId: row.seekerId,
        seekerName: row.seeker.name,
        seekerPhone: row.seeker.phone,
        seekerEmail: row.seeker.email,
        adminNote: row.adminNote ?? undefined,
        updatedAt: row.updatedAt.toISOString(),
      })),
      total,
      openTotal,
    };
  }

  async updateRequirement(id: string, dto: UpdateRequirementDto): Promise<void> {
    const existing = await this.prisma.requirement.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException('Requirement not found');
    await this.prisma.requirement.update({ where: { id }, data: dto });
  }

  getPostedConfirmationSettings(): Promise<PostedConfirmationSettingsDto> {
    return getPostedTimingSettings(this.prisma);
  }

  updatePostedConfirmationSettings(dto: UpdatePostedConfirmationSettingsDto): Promise<PostedConfirmationSettingsDto> {
    return setPostedTimingSettings(this.prisma, dto);
  }

  getReminderSettings(): Promise<ReminderSettingsDto> {
    return getReminderSettings(this.prisma);
  }

  updateReminderSettings(dto: UpdateReminderSettingsDto): Promise<ReminderSettingsDto> {
    return setReminderSettings(this.prisma, dto);
  }

  /** Email-only accounts that own a live ad and have not yet had the "add your mobile number" message: the in-app route needs an ad to hang the thread on. */
  private async moveToMobileTargets(): Promise<{ emailOnly: number; targets: { ownerId: string; listingId: string }[]; alreadyMessaged: number }> {
    const owners = await this.prisma.user.findMany({
      where: { role: 'user', phone: null, deletedAt: null },
      select: {
        id: true,
        listings: {
          where: { status: 'active', publishState: 'live' },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true },
        },
      },
    });
    const withAd = owners.filter((o) => o.listings.length > 0);
    const messaged = await this.prisma.listingNotificationLog.findMany({
      where: { kind: MOVE_TO_MOBILE_KIND, listing: { ownerId: { in: withAd.map((o) => o.id) } } },
      select: { listing: { select: { ownerId: true } } },
    });
    const done = new Set(messaged.map((m) => m.listing.ownerId));
    return {
      emailOnly: owners.length,
      alreadyMessaged: done.size,
      targets: withAd.filter((o) => !done.has(o.id)).map((o) => ({ ownerId: o.id, listingId: o.listings[0].id })),
    };
  }

  async getMoveToMobileAudience(): Promise<MoveToMobileAudienceDto> {
    const { emailOnly, targets, alreadyMessaged } = await this.moveToMobileTargets();
    return { emailOnly, ownersWithAds: targets.length + alreadyMessaged, alreadyMessaged };
  }

  /** Sends each not-yet-messaged email-only owner a plain in-app message from "Bhavano Admin" (with a push if they have the app) asking them to add and
   * verify a mobile number. One per person, ever: the log row it writes is what stops a second send. Sequential, so a failure for one owner never stops the rest. */
  async sendMoveToMobileMessages(adminId: string, deadline?: string): Promise<MoveToMobileSendResultDto> {
    const { targets } = await this.moveToMobileTargets();
    const by = deadline?.trim() ? ` by ${deadline.trim()}` : ' soon';
    const body =
      `Bhavano is moving to mobile-number sign-in, and Google sign-in will end${by}. ` +
      'Please add and verify your mobile number so you keep your account and your ads: open your profile and choose Add phone number. It takes under a minute.';
    let sent = 0;
    let skipped = 0;
    for (const target of targets) {
      try {
        const { conversationId, message, recipientId, listingTitle } = await this.messagingService.sendAnnouncement(target.listingId, adminId, body);
        this.deliverStaffMessage({ conversationId, message, recipientId, listingId: target.listingId, listingTitle });
        await this.prisma.listingNotificationLog.create({
          data: { listingId: target.listingId, kind: MOVE_TO_MOBILE_KIND, channel: IN_APP_CHANNEL, providerMessageId: message.id },
        });
        sent += 1;
      } catch (error) {
        skipped += 1;
        this.logger.warn(`Move-to-mobile message failed for listing ${target.listingId}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return { sent, skipped };
  }

  getSeekerContactSettings(): Promise<SeekerContactSettingsDto> {
    return getSeekerContactSettings(this.prisma);
  }

  updateSeekerContactSettings(dto: UpdateSeekerContactSettingsDto): Promise<SeekerContactSettingsDto> {
    return setSeekerContactSettings(this.prisma, dto);
  }

  getFeaturedUpsellSettings(): Promise<FeaturedUpsellSettingsDto> {
    return getFeaturedUpsellSettings(this.prisma);
  }

  updateFeaturedUpsellSettings(dto: UpdateFeaturedUpsellSettingsDto): Promise<FeaturedUpsellSettingsDto> {
    return setFeaturedUpsellSettings(this.prisma, dto);
  }

  getOwnerAlertSettings(): Promise<OwnerAlertSettingsDto> {
    return getOwnerAlertSettings(this.prisma);
  }

  updateOwnerAlertSettings(dto: UpdateOwnerAlertSettingsDto): Promise<OwnerAlertSettingsDto> {
    return setOwnerAlertSettings(this.prisma, dto);
  }

  getLoginSettings(): Promise<LoginSettingsDto> {
    return getLoginSettings(this.prisma);
  }

  async updateLoginSettings(dto: UpdateLoginSettingsDto): Promise<LoginSettingsDto> {
    const current = await getLoginSettings(this.prisma);
    const next: LoginSettingsDto = {
      emailLogin: dto.emailLogin,
      phoneRequirement: dto.phoneRequirement,
      google: dto.google ?? current.google,
      apple: dto.apple ?? current.apple,
      whatsappCode: dto.whatsappCode ?? current.whatsappCode,
      smsCode: dto.smsCode ?? current.smsCode,
    };
    const problem = loginSettingsProblem(next, MARKET.otpChannels);
    if (problem) throw new BadRequestException(problem);
    return setLoginSettings(this.prisma, next);
  }

  getSavedSearchSettings(): Promise<SavedSearchSettingsDto> {
    return this.savedSearchesService.getSettings();
  }

  updateSavedSearchSettings(dto: UpdateSavedSearchSettingsDto): Promise<SavedSearchSettingsDto> {
    return this.savedSearchesService.updateSettings(dto.freeAlertsPerUser);
  }

  getUserSavedSearches(userId: string): Promise<AdminSavedSearchDto[]> {
    return this.savedSearchesService.listForAdmin(userId);
  }

  updateUserSavedSearch(
    userId: string,
    searchId: string,
    dto: UpdateSavedSearchDto,
  ): Promise<AdminSavedSearchDto> {
    return this.savedSearchesService.updateForAdmin(userId, searchId, dto);
  }

  deleteUserSavedSearch(userId: string, searchId: string): Promise<void> {
    return this.savedSearchesService.removeForAdmin(userId, searchId);
  }

  /**
   * What people search for, aggregated — and specifically what they search for and don't find.
   *
   * An aggregate rather than a list of individual searches, because the actionable question is
   * "which area and category do people keep asking for that we have nothing in", not "what did
   * session X do". `emptySearches` is the inventory gap, and it is the column to sort by: a
   * city/area/category combination that people ask for repeatedly and that returns nothing is a
   * recruitment target for the outreach module.
   *
   * Grouped in SQL rather than in JS because the interesting windows are weeks wide: pulling
   * every row back to count them would move tens of thousands of rows to save writing one query.
   * `unnest` on `areaIds` means a search across three areas counts once per area, which is the
   * right reading — someone asking about three localities is expressing demand in all three.
   */
  async searchDemand(days: number, limit: number): Promise<SearchDemandPage> {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const rows = await this.prisma.$queryRaw<
      {
        cityName: string | null;
        areaName: string | null;
        category: string | null;
        transactionType: string | null;
        searches: number;
        emptySearches: number;
        avgResults: number;
        lastSearchedAt: Date;
      }[]
    >`
      SELECT c."name" AS "cityName",
             a."name" AS "areaName",
             se."category"::text AS "category",
             se."transactionType"::text AS "transactionType",
             COUNT(*)::int AS "searches",
             COUNT(*) FILTER (WHERE se."resultCount" = 0)::int AS "emptySearches",
             ROUND(AVG(se."resultCount")::numeric, 1)::float8 AS "avgResults",
             MAX(se."createdAt") AS "lastSearchedAt"
      FROM "SearchEvent" se
      LEFT JOIN "City" c ON c."id" = se."cityId"
      -- One row per (search, area) so a three-area search counts as demand in all three; a
      -- search with no area narrowing contributes a single row with a null area.
      LEFT JOIN LATERAL unnest(CASE WHEN cardinality(se."areaIds") = 0 THEN ARRAY[NULL]::text[] ELSE se."areaIds" END) AS area_id ON TRUE
      LEFT JOIN "Area" a ON a."id" = area_id
      WHERE se."createdAt" >= ${since}
      GROUP BY 1, 2, 3, 4
      ORDER BY "emptySearches" DESC, "searches" DESC
      LIMIT ${limit}`;

    const [totals] = await this.prisma.$queryRaw<{ totalSearches: number; totalEmptySearches: number }[]>`
      SELECT COUNT(*)::int AS "totalSearches",
             COUNT(*) FILTER (WHERE "resultCount" = 0)::int AS "totalEmptySearches"
      FROM "SearchEvent" WHERE "createdAt" >= ${since}`;

    const topQueries = await this.prisma.$queryRaw<{ q: string; searches: number; emptySearches: number }[]>`
      SELECT "q", COUNT(*)::int AS "searches", COUNT(*) FILTER (WHERE "resultCount" = 0)::int AS "emptySearches"
      FROM "SearchEvent"
      WHERE "createdAt" >= ${since} AND "q" IS NOT NULL AND "q" <> ''
      GROUP BY 1 ORDER BY 2 DESC LIMIT 20`;

    return {
      rows: rows.map((row) => ({
        cityName: row.cityName,
        areaName: row.areaName,
        category: (row.category ?? undefined) as SearchDemandRowDto['category'],
        transactionType: (row.transactionType ?? undefined) as SearchDemandRowDto['transactionType'],
        searches: row.searches,
        emptySearches: row.emptySearches,
        avgResults: row.avgResults,
        lastSearchedAt: row.lastSearchedAt.toISOString(),
      })),
      totalSearches: totals?.totalSearches ?? 0,
      totalEmptySearches: totals?.totalEmptySearches ?? 0,
      topQueries,
    };
  }
}
