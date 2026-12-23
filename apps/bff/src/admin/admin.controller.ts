import { Readable } from 'node:stream';
import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { SEND_WINDOW_MESSAGE, isWithinPromotionalSendWindow } from '../outreach/send-window';
import type {
  AdminConversationRowsPage,
  AdminConversationsPage,
  AdminDiscountCodesPage,
  AdminListingsPage,
  AdminPaymentsPage,
  AdminReferralDetailDto,
  AdminReferralsPage,
  AdminRequirementsPage,
  AdminSavedSearchDto,
  AdminUsersPage,
  CampaignPreviewDto,
  ClaimSource,
  ClaimVerificationSendDto,
  CampaignSendsPage,
  ContactRevealSettingsDto,
  LoginNudgeSettingsDto,
  DiscountCodeDto,
  FetchedPairDto,
  PlacesFetchLogPage,
  ImportOutreachContactsResult,
  ImpersonationSessionDto,
  StartImpersonationResponse,
  ListingDetailDto,
  ListingEditLogPage,
  ListingEngagementPage,
  ListingOwnerDto,
  ListingPerformancePage,
  UserLoginHistoryPage,
  UserLoginSummariesPage,
  MessageDto,
  PageVisitsPage,
  PageVisitSummaryDto,
  OutreachCampaignDto,
  OutreachCampaignsPage,
  OutreachContactDto,
  OutreachContactsPage,
  RateLimitSettingsDto,
  ReferralFunnelDto,
  ReferralSettingsDto,
  SavedSearchSettingsDto,
  SearchDemandPage,
  SendPostedNotificationResponseDto,
  SendWelcomeResponseDto,
  PostedConfirmationSettingsDto,
  ReminderSettingsDto,
  SessionTrailDto,
  UserActivityDto,
} from '@bhavano/types';
import type { BoostPriceSettings } from '@bhavano/types/boostPricing';
import type { SubscriptionPlanSettings } from '@bhavano/types/subscriptionPricing';
import type { InstantAlertsPriceSettings } from '@bhavano/types/instantAlertsPricing';
import type { PlatformFeeSettings } from '@bhavano/types/platformFeePricing';
import { UpdatePlatformFeeDto } from './dto/update-platform-fee.dto';
import { UpdateUnpaidAdReleaseDto } from './dto/update-unpaid-ad-release.dto';
import { UnpaidAdReleaseSettingsService } from '../seller-jobs/unpaid-ad-release-settings.service';
import type { UnpaidAdReleaseSettings } from '@bhavano/types/unpaidAdRelease';
import { AdminGuard } from '../auth/guards/auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { RequestUser } from '../auth/guards/auth.guard';
import { AdminService } from './admin.service';
import { ImpersonationService } from '../impersonation/impersonation.service';
import { StartImpersonationDto } from '../impersonation/dto/impersonation.dto';
import { GrantBoostDto } from './dto/grant-boost.dto';
import { PaymentsService } from '../payments/payments.service';
import { ListAdminListingsDto } from './dto/list-admin-listings.dto';
import { ListListingPerformanceDto } from './dto/list-listing-performance.dto';
import { CreateAssistedListingDto } from './dto/create-assisted-listing.dto';
import { ListListingEngagementDto } from './dto/list-listing-engagement.dto';
import { ListListingEditHistoryDto } from './dto/list-listing-edit-history.dto';
import { ListListingConversationsDto } from './dto/list-listing-conversations.dto';
import { ListAdminConversationsDto } from './dto/list-admin-conversations.dto';
import { FlagListingDto } from './dto/flag-listing.dto';
import { SetReviewedDto } from './dto/set-reviewed.dto';
import { SetListingStatusDto } from './dto/set-listing-status.dto';
import { MergeUsersDto } from './dto/merge-users.dto';
import { AdminUpdateListingDto } from '../listings/dto/update-listing.dto';
import { ListLoginsDto } from './dto/list-logins.dto';
import { ListUserLoginHistoryDto } from './dto/list-user-login-history.dto';
import { ListPageVisitsDto } from './dto/list-page-visits.dto';
import { PostFunnelQueryDto } from './dto/post-funnel-query.dto';
import type { PostDetailsBlockersDto, PostFunnelDto } from '@bhavano/types/postFunnel';
import { NotificationLogQueryDto } from './dto/notification-log-query.dto';
import type {
  NotificationOverviewDto,
  NotificationLogEntryDto,
} from '@bhavano/types/notificationLog';
import { ListUsersDto } from './dto/list-users.dto';
import { SendWelcomeDto } from './dto/send-welcome.dto';
import { GrantAgentProDto } from './dto/grant-agent-pro.dto';
import { SetReraVerifiedDto } from './dto/set-rera-verified.dto';
import { SetUserRoleDto } from './dto/set-user-role.dto';
import { SendPostedNotificationDto } from './dto/notify-posted.dto';
import { BulkListingIdsDto, BulkPublishRequestDto } from './dto/bulk-publish.dto';
import type { BulkPublishCheckDto } from '@bhavano/types/bulkPublish';
import { PendingCheckoutReminderJob } from '../seller-jobs/pending-checkout-reminder.job';
import { ListPaymentsDto } from './dto/list-payments.dto';
import { UpdateRateLimitsDto } from './dto/update-rate-limits.dto';
import { UpdateContactRevealSettingsDto } from './dto/update-contact-reveal-settings.dto';
import { ListRequirementsDto } from './dto/list-requirements.dto';
import { UpdateRequirementDto } from './dto/update-requirement.dto';
import { UpdateSavedSearchDto } from './dto/update-saved-search.dto';
import { UpdateSavedSearchSettingsDto } from './dto/update-saved-search-settings.dto';
import { UpdatePostedConfirmationSettingsDto } from './dto/update-posted-confirmation-settings.dto';
import { UpdateReminderSettingsDto } from './dto/update-reminder-settings.dto';
import { UpdateLoginSettingsDto } from './dto/update-login-settings.dto';
import { UpdateOwnerAlertSettingsDto } from './dto/update-owner-alert-settings.dto';
import { UpdateFeaturedUpsellSettingsDto } from './dto/update-featured-upsell-settings.dto';
import { UpdateSeekerContactSettingsDto } from './dto/update-seeker-contact-settings.dto';
import type { SeekerContactSettingsDto } from '@bhavano/types/seekerContact';
import type { CallbackRequestAdminDto, CallbackRequestSettingsDto } from '@bhavano/types/callbackRequest';
import { CallbackRequestsService } from '../callback-requests/callback-requests.service';
import { UpdateCallbackRequestSettingsDto } from '../callback-requests/dto';
import type { PageVisitAdOptionsDto } from '@bhavano/types/pageVisitAdOptions';
import type { FeaturedUpsellSettingsDto } from '@bhavano/types/featuredUpsell';
import type { OwnerAlertSettingsDto } from '@bhavano/types/ownerAlerts';
import type { LoginSettingsDto, MoveToMobileAudienceDto, MoveToMobileSendResultDto } from '@bhavano/types/loginSettings';
import { SendMoveToMobileDto } from './dto/send-move-to-mobile.dto';
import { UpdateBoostPricingDto } from './dto/update-boost-pricing.dto';
import { UpdateInstantAlertsPricingDto } from './dto/update-instant-alerts-pricing.dto';
import { UpdateSubscriptionPlanDto } from './dto/update-subscription-plan.dto';
import { ListDiscountCodesDto } from './dto/list-discount-codes.dto';
import { CreateDiscountCodeDto } from './dto/create-discount-code.dto';
import { SetDiscountCodeActiveDto } from './dto/set-discount-code-active.dto';
import { SearchUsersDto } from './dto/search-users.dto';
import { RotatePhotoDto } from '../listings/dto/rotate-photo.dto';
import { ListingPhotosService } from '../listings/listing-photos.service';
import { LoginNudgeService } from '../listings/login-nudge.service';
import { UpdateLoginNudgeSettingsDto } from './dto/update-login-nudge-settings.dto';
import { PostFormService, type PostFormSettingsDto } from '../listings/post-form.service';
import { UpdatePostFormSettingsDto } from './dto/update-post-form-settings.dto';
import {
  ApplyDeliveryReportDto,
  CreateOutreachCampaignDto,
  CreateOutreachContactDto,
  FetchedPairsQueryDto,
  ListPlacesFetchLogDto,
  ImportOutreachContactsDto,
  ListCampaignSendsDto,
  ListOutreachCampaignsDto,
  ListOutreachContactsDto,
  ClaimReminderAudienceDto,
  OptOutDto,
  CreatePlacesFetchLogDto,
  UpdatePlacesFetchLogCountsDto,
  UpdateOutreachCampaignDto,
} from './dto/outreach.dto';
import { OutreachService, type ClaimReminderAudience } from '../outreach/outreach.service';
import { OutreachCampaignJob } from '../outreach/outreach-campaign.job';
import { ReferralsAdminService } from '../referrals/referrals-admin.service';
import {
  ListReferralsDto,
  ReferralFunnelQueryDto,
  ReferralNoteDto,
  ReferralReasonDto,
  UpdateReferralSettingsDto,
} from './dto/referrals.dto';

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly outreachService: OutreachService,
    private readonly outreachCampaignJob: OutreachCampaignJob,
    private readonly listingPhotos: ListingPhotosService,
    private readonly loginNudge: LoginNudgeService,
    private readonly postForm: PostFormService,
    private readonly referralsAdmin: ReferralsAdminService,
    private readonly payments: PaymentsService,
    private readonly impersonation: ImpersonationService,
    private readonly callbackRequests: CallbackRequestsService,
    private readonly pendingCheckoutReminder: PendingCheckoutReminderJob,
    private readonly unpaidAdReleaseSettings: UnpaidAdReleaseSettingsService,
  ) {}

  @Get('listings')
  listListings(@Query() query: ListAdminListingsDto): Promise<AdminListingsPage> {
    return this.adminService.listListings(query);
  }

  /** How many ads the same filters would list, for the counts on the Listings tabs. */
  @Get('listings/count')
  countListings(@Query() query: ListAdminListingsDto): Promise<{ total: number }> {
    return this.adminService.countListings(query);
  }

  /** The whole list for these filters as a CSV download, without the owner's name, email or phone. */
  @Get('listings/export')
  async exportListings(@Query() query: ListAdminListingsDto): Promise<StreamableFile> {
    const { filename, lines } = await this.adminService.listingsExport(query);
    return new StreamableFile(Readable.from(lines), {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="${filename}"`,
    });
  }

  /** docs/plans/admin-listing-performance-screen.md — a literal segment, not `listings/:id`, so
   * no conflict with the `listings/:id/...` detail routes below (all of which need a third
   * segment; this one has only two). */
  @Get('listings/performance')
  listListingPerformance(@Query() query: ListListingPerformanceDto): Promise<ListingPerformancePage> {
    return this.adminService.listListingPerformance(query);
  }

  /** Posting on a seller's behalf: saved hidden under the Bulk Import account until the seller
   * claims it with their own phone. See docs/plans/admin-assisted-posting.md. */
  @Post('listings/assisted')
  createAssistedListing(
    @Body() dto: CreateAssistedListingDto,
    @CurrentUser() user: RequestUser,
  ): Promise<ListingDetailDto> {
    return this.adminService.createAssistedListing(dto, user.id);
  }

  /** Admin-triggered (re)send of the "your ad is live" acknowledgement for one or many listings
   * at once — see AdminService.sendPostedNotification's own doc comment. Declared before any
   * `listings/:id/...` route it might otherwise collide with, though Nest matches this literal
   * segment ('notify-posted') ahead of the `:id` param regardless of declaration order. */
  @Post('listings/notify-posted')
  sendPostedNotification(@Body() dto: SendPostedNotificationDto): Promise<SendPostedNotificationResponseDto> {
    return this.adminService.sendPostedNotification(dto.listingIds);
  }

  /** Promotes Boost and Instant Alerts to the owners of the selected live ads — see
   * AdminService.sendBoostPromotion for the cooldown and the skip rules. Same literal-segment
   * placement as notify-posted above. */
  @Post('listings/notify-boost-promotion')
  sendBoostPromotion(@Body() dto: SendPostedNotificationDto): Promise<SendPostedNotificationResponseDto> {
    return this.adminService.sendBoostPromotion(dto.listingIds);
  }

  /** The same Boost promotion, delivered as an in-app "Bhavano" message in the owner's inbox
   * instead of email/WhatsApp — see AdminService.sendBoostPromotion. Free, and the one channel
   * that still works when no discount is running (the WhatsApp template needs an offer end date).
   * Has its own cooldown, separate from the email/WhatsApp one. */
  @Post('listings/notify-boost-message')
  sendBoostMessage(
    @Body() dto: SendPostedNotificationDto,
    @CurrentUser() user: RequestUser,
  ): Promise<SendPostedNotificationResponseDto> {
    return this.adminService.sendBoostPromotion(dto.listingIds, { channel: 'in_app', adminId: user.id });
  }

  @Patch('listings/:id/review')
  setReviewed(@Param('id') id: string, @Body() dto: SetReviewedDto): Promise<ListingDetailDto> {
    return this.adminService.setReviewed(id, dto.adminReviewed);
  }

  @Post('listings/:id/flag')
  flagListing(
    @Param('id') id: string,
    @Body() dto: FlagListingDto,
    @CurrentUser() user: RequestUser,
  ): Promise<ListingDetailDto> {
    return this.adminService.flagListing(id, user.id, dto.message);
  }

  @Post('listings/:id/approve')
  approveListing(@Param('id') id: string, @CurrentUser() user: RequestUser): Promise<ListingDetailDto> {
    return this.adminService.approveListing(id, user.id);
  }

  /** What publishing the selected unpaid ads would do, for the confirmation on admin Listings. Read-only. */
  @Post('listings/bulk-publish/check')
  checkBulkPublish(@Body() dto: BulkListingIdsDto): Promise<BulkPublishCheckDto> {
    return this.adminService.checkBulkPublish(dto.listingIds);
  }

  /** Puts the selected unpaid ads live without payment — see AdminService.bulkPublish. */
  @Post('listings/bulk-publish')
  bulkPublish(@Body() dto: BulkPublishRequestDto, @CurrentUser() user: RequestUser): Promise<SendPostedNotificationResponseDto> {
    return this.adminService.bulkPublish(dto.listingIds, dto.includePreviewOnly, user.id);
  }

  @Post('listings/bulk-review')
  bulkMarkReviewed(@Body() dto: BulkListingIdsDto): Promise<SendPostedNotificationResponseDto> {
    return this.adminService.bulkMarkReviewed(dto.listingIds);
  }

  @Post('listings/bulk-deactivate')
  bulkDeactivate(@Body() dto: BulkListingIdsDto, @CurrentUser() user: RequestUser): Promise<SendPostedNotificationResponseDto> {
    return this.adminService.bulkDeactivate(dto.listingIds, user.id);
  }

  /** Sends each selected unpaid ad its next payment reminder now — see PendingCheckoutReminderJob.sendNow. */
  @Post('listings/bulk-payment-reminder')
  sendPaymentReminders(@Body() dto: BulkListingIdsDto): Promise<SendPostedNotificationResponseDto> {
    return this.pendingCheckoutReminder.sendNow(dto.listingIds);
  }

  /** Support override: flip `pending_checkout` → `live` without a successful Razorpay payment
   * (waived fee, manual settlement, etc.). Reuses ListingsService.completePendingPublish so
   * posted notifications / conversions still run. */
  @Post('listings/:id/force-publish')
  forcePublishListing(
    @Param('id') id: string,
    @CurrentUser() user: RequestUser,
  ): Promise<ListingDetailDto> {
    return this.adminService.forcePublishListing(id, user.id);
  }

  /** Permanent hard-delete with full R2 + DB cleanup. For spam/junk/duplicates — the softer
   * "flag & message owner" is the tool for a fixable listing. */
  /** The test ads made from the /post admin test scenarios, and removing them all (admin-owned "[TEST]" ads only). Not under
   * `listings/` so it can never be read as a listing id. */
  @Get('test-ads')
  async countTestAds(): Promise<{ count: number }> {
    return { count: await this.adminService.countTestAds() };
  }

  @Delete('test-ads')
  deleteTestAds(@CurrentUser() user: RequestUser): Promise<{ deleted: number; failed: number }> {
    return this.adminService.deleteTestAds(user.id);
  }

  @Delete('listings/:id')
  @HttpCode(204)
  deleteListing(@Param('id') id: string, @CurrentUser() user: RequestUser): Promise<void> {
    return this.adminService.deleteListing(id, user.id);
  }

  /** Permanent removal of a user — deletes all their listings + media, then anonymises the
   * account (payment/conversation FKs mean the row is scrubbed, not dropped). Refuses admins. */
  @Delete('users/:id')
  @HttpCode(204)
  deleteUser(@Param('id') id: string, @CurrentUser() user: RequestUser): Promise<void> {
    return this.adminService.deleteUser(id, user.id);
  }

  /** Combines two accounts an admin has judged to belong to the same person (e.g. one Google
   * login, one phone login) — the admin-initiated counterpart to the self-service merge a user
   * can trigger themselves after re-proving ownership. See AccountMergeService.mergeAsAdmin and
   * docs/plans/account-linking-phone-and-email.md's admin-merge addendum. */
  @Post('users/merge')
  @HttpCode(204)
  mergeUsers(@Body() dto: MergeUsersDto, @CurrentUser() user: RequestUser): Promise<void> {
    return this.adminService.mergeUsers(dto, user.id);
  }

  @Patch('listings/:id/status')
  setListingStatus(
    @Param('id') id: string,
    @Body() dto: SetListingStatusDto,
    @CurrentUser() user: RequestUser,
  ): Promise<ListingDetailDto> {
    return this.adminService.setListingStatus(id, dto.status, user.id);
  }

  /** Admin override of a listing's own content — the same price/title/description/specs/
   * attributes fields the owner's own PATCH /listings/:id accepts, plus admin-only
   * category/transactionType/cityId/areaId/areaName/lat/lng (AdminUpdateListingDto), without the
   * ownership check, logged to ListingEditLog as an admin action instead of an owner one. The
   * admin-only fields are safe from the owner route because it still binds to the base
   * UpdateListingDto, which Nest's whitelisting ValidationPipe strips them down to. See
   * ListingsService.updateAsAdmin and docs/plans/admin-edit-location-and-category.md. */
  @Patch('listings/:id')
  updateListing(
    @Param('id') id: string,
    @Body() dto: AdminUpdateListingDto,
    @CurrentUser() user: RequestUser,
  ): Promise<ListingDetailDto> {
    return this.adminService.updateListing(id, dto, user.id);
  }

  @Post('listings/:id/photos/:photoNo/rotate')
  rotatePhoto(
    @Param('id') id: string,
    @Param('photoNo') photoNo: string,
    @Body() dto: RotatePhotoDto,
  ): Promise<{ rotation: number }> {
    return this.listingPhotos.rotateAsAdmin(id, Number(photoNo), dto.turns);
  }

  @Post('listings/:id/photos/:photoNo/set-cover')
  setCoverPhoto(@Param('id') id: string, @Param('photoNo') photoNo: string): Promise<{ displayOrder: number }> {
    return this.listingPhotos.setCoverAsAdmin(id, Number(photoNo));
  }

  /** Lookup only; `id` is null until a message has been sent. */
  @Get('listings/:id/thread')
  getThread(@Param('id') id: string, @CurrentUser() user: RequestUser): Promise<{ id: string | null }> {
    return this.adminService.getThread(id, user.id);
  }

  /** Creates the thread if needed, for the moment a message is sent. */
  @Post('listings/:id/thread')
  createThread(@Param('id') id: string, @CurrentUser() user: RequestUser): Promise<{ id: string }> {
    return this.adminService.createThread(id, user.id);
  }

  @Get('listings/:id/owner')
  getListingOwner(@Param('id') id: string): Promise<ListingOwnerDto | null> {
    return this.adminService.getListingOwner(id);
  }

  @Get('listings/:id/notifications')
  getListingNotificationHistory(
    @Param('id') id: string,
  ): Promise<NotificationLogEntryDto[]> {
    return this.adminService.getListingNotificationHistory(id);
  }

  @Get('listings/:id/engagement')
  getListingEngagement(
    @Param('id') id: string,
    @Query() query: ListListingEngagementDto,
  ): Promise<ListingEngagementPage> {
    return this.adminService.listListingEngagement(
      id,
      query.offset ?? 0,
      query.limit,
    );
  }

  @Get('listings/:id/edit-history')
  getListingEditHistory(
    @Param('id') id: string,
    @Query() query: ListListingEditHistoryDto,
  ): Promise<ListingEditLogPage> {
    return this.adminService.listListingEditHistory(
      id,
      query.offset ?? 0,
      query.limit,
    );
  }

  /** Every conversation, with filters: the admin Messages screen. */
  @Get('conversations')
  listConversations(@Query() query: ListAdminConversationsDto): Promise<AdminConversationRowsPage> {
    return this.adminService.listConversations(query);
  }

  @Get('conversations/:conversationId/messages')
  getConversationMessages(@Param('conversationId') conversationId: string): Promise<MessageDto[]> {
    return this.adminService.getConversationMessages(conversationId);
  }

  @Get('listings/:id/conversations')
  getListingConversations(
    @Param('id') id: string,
    @Query() query: ListListingConversationsDto,
  ): Promise<AdminConversationsPage> {
    return this.adminService.listListingConversations(
      id,
      query.offset ?? 0,
      query.limit,
    );
  }

  @Get('listings/:id/conversations/:conversationId/messages')
  getListingConversationMessages(
    @Param('id') id: string,
    @Param('conversationId') conversationId: string,
  ): Promise<MessageDto[]> {
    return this.adminService.getListingConversationMessages(id, conversationId);
  }

  @Get('logins')
  listRecentLogins(@Query() query: ListLoginsDto): Promise<UserLoginSummariesPage> {
    return this.adminService.listRecentLogins(query);
  }

  @Get('users/:userId/login-history')
  getUserLoginHistory(
    @Param('userId') userId: string,
    @Query() query: ListUserLoginHistoryDto,
  ): Promise<UserLoginHistoryPage> {
    return this.adminService.getUserLoginHistory(userId, query);
  }

  @Get('page-visits')
  listPageVisits(@Query() query: ListPageVisitsDto): Promise<PageVisitsPage> {
    return this.adminService.listPageVisits(query);
  }

  /** The rows for these filters as a CSV download (B7), without email, phone, IP or names. Before
   * `page-visits/:sessionId/trail` so "export" is never read as a session id. */
  @Get('page-visits/export')
  async exportPageVisits(@Query() query: ListPageVisitsDto): Promise<StreamableFile> {
    const { filename, lines } = await this.adminService.pageVisitExport(query);
    return new StreamableFile(Readable.from(lines), {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="${filename}"`,
    });
  }

  /** Before `page-visits/:sessionId/trail` so "summary" is never read as a session id. */
  @Get('page-visits/summary')
  pageVisitSummary(@Query() query: ListPageVisitsDto): Promise<PageVisitSummaryDto> {
    return this.adminService.pageVisitSummary(query);
  }

  @Get('page-visits/ad-options')
  getPageVisitAdOptions(): Promise<PageVisitAdOptionsDto> {
    return this.adminService.getPageVisitAdOptions();
  }

  @Get('page-visits/:sessionId/trail')
  getSessionTrail(@Param('sessionId') sessionId: string): Promise<SessionTrailDto> {
    return this.adminService.getSessionTrail(sessionId);
  }

  @Get('post-funnel/details')
  getPostDetailsBlockers(@Query() query: PostFunnelQueryDto): Promise<PostDetailsBlockersDto> {
    return this.adminService.getPostDetailsBlockers(query);
  }

  @Get('post-funnel')
  getPostFunnel(@Query() query: PostFunnelQueryDto): Promise<PostFunnelDto> {
    return this.adminService.getPostFunnel(query);
  }

  @Get('notifications/overview')
  getNotificationOverview(
    @Query() query: NotificationLogQueryDto,
  ): Promise<NotificationOverviewDto> {
    return this.adminService.getNotificationOverview(query);
  }

  @Get('notifications/daily-summary/detail')
  getNotificationDayDetail(
    @Query('date') date: string,
    @Query() query: NotificationLogQueryDto,
  ): Promise<NotificationLogEntryDto[]> {
    return this.adminService.getNotificationDayDetail(date, query);
  }

  @Get('notifications/kinds')
  getNotificationKinds(): Promise<string[]> {
    return this.adminService.getNotificationKinds();
  }

  @Get('users')
  listUsers(@Query() query: ListUsersDto): Promise<AdminUsersPage> {
    return this.adminService.listUsers(query);
  }

  @Post('users/welcome')
  sendWelcome(@Body() dto: SendWelcomeDto): Promise<SendWelcomeResponseDto> {
    return this.adminService.sendWelcome(dto.userIds, dto.channel);
  }

  @Get('users/search')
  searchUsers(@Query() query: SearchUsersDto): Promise<ListingOwnerDto[]> {
    return this.adminService.searchUsers(query.q, query.limit);
  }

  /** "View as user": a one-time code the web site or app exchanges for a read-only, 60-minute
   * session as this user. See docs/plans/admin-view-as-user.md. */
  @Post('users/:id/impersonate')
  startImpersonation(
    @Param('id') id: string,
    @Body() dto: StartImpersonationDto,
    @CurrentUser() admin: RequestUser,
  ): Promise<StartImpersonationResponse> {
    return this.impersonation.start(admin.id, id, dto.reason, dto.platform);
  }

  /** The user page's "Viewed by staff" list, newest first. */
  @Get('users/:id/impersonations')
  listImpersonations(@Param('id') id: string): Promise<ImpersonationSessionDto[]> {
    return this.impersonation.listForUser(id);
  }

  @Post('impersonations/:sessionId/end')
  @HttpCode(200)
  async endImpersonation(@Param('sessionId') sessionId: string): Promise<{ success: true }> {
    await this.impersonation.end(sessionId, 'admin');
    return { success: true };
  }

  @Get('users/:id/activity')
  getUserActivity(@Param('id') id: string): Promise<UserActivityDto> {
    return this.adminService.getUserActivity(id);
  }

  @Get('users/:id/saved-searches')
  getUserSavedSearches(@Param('id') id: string): Promise<AdminSavedSearchDto[]> {
    return this.adminService.getUserSavedSearches(id);
  }

  @Patch('users/:id/saved-searches/:searchId')
  updateUserSavedSearch(
    @Param('id') id: string,
    @Param('searchId') searchId: string,
    @Body() dto: UpdateSavedSearchDto,
  ): Promise<AdminSavedSearchDto> {
    return this.adminService.updateUserSavedSearch(id, searchId, dto);
  }

  @Delete('users/:id/saved-searches/:searchId')
  @HttpCode(204)
  async deleteUserSavedSearch(@Param('id') id: string, @Param('searchId') searchId: string): Promise<void> {
    await this.adminService.deleteUserSavedSearch(id, searchId);
  }

  @Post('users/:id/agent-pro-grant')
  grantAgentPro(@Param('id') id: string, @Body() dto: GrantAgentProDto): Promise<{ agentProUntil: string }> {
    return this.adminService.grantAgentPro(id, dto.months, dto.reason);
  }

  @Patch('users/:id/rera-verified')
  setReraVerified(@Param('id') id: string, @Body() dto: SetReraVerifiedDto): Promise<{ reraVerifiedAt: string | null }> {
    return this.adminService.setReraVerified(id, dto.verified);
  }

  /** Make admin / Revoke admin from the user page. Refuses your own account, and revoking someone
   * the ADMIN_EMAILS / ADMIN_PHONES allowlist would promote again. */
  @Patch('users/:id/role')
  setUserRole(
    @Param('id') id: string,
    @Body() dto: SetUserRoleDto,
    @CurrentUser() user: RequestUser,
  ): Promise<{ role: 'user' | 'admin' }> {
    return this.adminService.setUserRole(id, dto.role, user.id);
  }

  @Get('rate-limits')
  getRateLimitSettings(): Promise<RateLimitSettingsDto> {
    return this.adminService.getRateLimitSettings();
  }

  @Patch('rate-limits')
  updateRateLimitSettings(@Body() dto: UpdateRateLimitsDto): Promise<RateLimitSettingsDto> {
    return this.adminService.updateRateLimitSettings(dto);
  }

  /** Phase 0 of docs/plans/property-requirements-demand-side.md — the unmet-demand queue and
   * its one tunable. */
  @Get('requirements')
  listRequirements(@Query() query: ListRequirementsDto): Promise<AdminRequirementsPage> {
    return this.adminService.listRequirements(query);
  }

  @Patch('requirements/:id')
  updateRequirement(@Param('id') id: string, @Body() dto: UpdateRequirementDto): Promise<void> {
    return this.adminService.updateRequirement(id, dto);
  }

  /** What people search for, and what they search for and don't find — see
   * AdminService.searchDemand. */
  @Get('search-demand')
  searchDemand(
    @Query('days') days?: string,
    @Query('limit') limit?: string,
  ): Promise<SearchDemandPage> {
    const parsedDays = Math.min(Math.max(Number(days) || 30, 1), 365);
    const parsedLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
    return this.adminService.searchDemand(parsedDays, parsedLimit);
  }

  @Get('posted-confirmation-settings')
  getPostedConfirmationSettings(): Promise<PostedConfirmationSettingsDto> {
    return this.adminService.getPostedConfirmationSettings();
  }

  @Patch('posted-confirmation-settings')
  updatePostedConfirmationSettings(
    @Body() dto: UpdatePostedConfirmationSettingsDto,
  ): Promise<PostedConfirmationSettingsDto> {
    return this.adminService.updatePostedConfirmationSettings(dto);
  }

  @Get('reminder-settings')
  getReminderSettings(): Promise<ReminderSettingsDto> {
    return this.adminService.getReminderSettings();
  }

  @Patch('reminder-settings')
  updateReminderSettings(@Body() dto: UpdateReminderSettingsDto): Promise<ReminderSettingsDto> {
    return this.adminService.updateReminderSettings(dto);
  }

  @Get('featured-upsell-settings')
  getFeaturedUpsellSettings(): Promise<FeaturedUpsellSettingsDto> {
    return this.adminService.getFeaturedUpsellSettings();
  }

  @Patch('featured-upsell-settings')
  updateFeaturedUpsellSettings(@Body() dto: UpdateFeaturedUpsellSettingsDto): Promise<FeaturedUpsellSettingsDto> {
    return this.adminService.updateFeaturedUpsellSettings(dto);
  }

  @Get('callback-request-settings')
  getCallbackRequestSettings(): Promise<CallbackRequestAdminDto> {
    return this.callbackRequests.adminView();
  }

  @Patch('callback-request-settings')
  updateCallbackRequestSettings(@Body() dto: UpdateCallbackRequestSettingsDto): Promise<CallbackRequestSettingsDto> {
    return this.callbackRequests.setSettings(dto);
  }

  @Get('seeker-contact-settings')
  getSeekerContactSettings(): Promise<SeekerContactSettingsDto> {
    return this.adminService.getSeekerContactSettings();
  }

  @Patch('seeker-contact-settings')
  updateSeekerContactSettings(@Body() dto: UpdateSeekerContactSettingsDto): Promise<SeekerContactSettingsDto> {
    return this.adminService.updateSeekerContactSettings(dto);
  }

  @Get('owner-alert-settings')
  getOwnerAlertSettings(): Promise<OwnerAlertSettingsDto> {
    return this.adminService.getOwnerAlertSettings();
  }

  @Patch('owner-alert-settings')
  updateOwnerAlertSettings(@Body() dto: UpdateOwnerAlertSettingsDto): Promise<OwnerAlertSettingsDto> {
    return this.adminService.updateOwnerAlertSettings(dto);
  }

  @Get('login-settings')
  getLoginSettings(): Promise<LoginSettingsDto> {
    return this.adminService.getLoginSettings();
  }

  @Patch('login-settings')
  updateLoginSettings(@Body() dto: UpdateLoginSettingsDto): Promise<LoginSettingsDto> {
    return this.adminService.updateLoginSettings(dto);
  }

  @Get('move-to-mobile/audience')
  getMoveToMobileAudience(): Promise<MoveToMobileAudienceDto> {
    return this.adminService.getMoveToMobileAudience();
  }

  /** The "add your mobile number" in-app message to email-only owners; once per person. `deadline` is optional free text (e.g. "10 November"). */
  @Post('move-to-mobile/send')
  sendMoveToMobile(@Body() dto: SendMoveToMobileDto, @CurrentUser() user: RequestUser): Promise<MoveToMobileSendResultDto> {
    return this.adminService.sendMoveToMobileMessages(user.id, dto.deadline);
  }

  @Get('saved-search-settings')
  getSavedSearchSettings(): Promise<SavedSearchSettingsDto> {
    return this.adminService.getSavedSearchSettings();
  }

  @Patch('saved-search-settings')
  updateSavedSearchSettings(@Body() dto: UpdateSavedSearchSettingsDto): Promise<SavedSearchSettingsDto> {
    return this.adminService.updateSavedSearchSettings(dto);
  }

  @Get('contact-reveal-settings')
  getContactRevealSettings(): Promise<ContactRevealSettingsDto> {
    return this.adminService.getContactRevealSettings();
  }

  @Patch('contact-reveal-settings')
  updateContactRevealSettings(@Body() dto: UpdateContactRevealSettingsDto): Promise<ContactRevealSettingsDto> {
    return this.adminService.updateContactRevealSettings(dto);
  }

  @Get('referral-settings')
  getReferralSettings(): Promise<ReferralSettingsDto> {
    return this.referralsAdmin.getSettings();
  }

  @Patch('referral-settings')
  updateReferralSettings(@Body() dto: UpdateReferralSettingsDto): Promise<ReferralSettingsDto> {
    return this.referralsAdmin.updateSettings(dto);
  }

  @Get('referrals')
  listReferrals(@Query() query: ListReferralsDto): Promise<AdminReferralsPage> {
    return this.referralsAdmin.list(query);
  }

  @Get('referrals/funnel')
  getReferralFunnel(@Query() query: ReferralFunnelQueryDto): Promise<ReferralFunnelDto> {
    return this.referralsAdmin.funnel(query.sinceDays);
  }

  @Get('referrals/:id')
  getReferral(@Param('id') id: string): Promise<AdminReferralDetailDto> {
    return this.referralsAdmin.detail(id);
  }

  @Post('referrals/:id/approve')
  @HttpCode(200)
  approveReferral(
    @Param('id') id: string,
    @Body() dto: ReferralNoteDto,
    @CurrentUser() user: RequestUser,
  ): Promise<AdminReferralDetailDto> {
    return this.referralsAdmin.approve(id, user.id, dto.note);
  }

  @Post('referrals/:id/reverse')
  @HttpCode(200)
  reverseReferral(
    @Param('id') id: string,
    @Body() dto: ReferralReasonDto,
    @CurrentUser() user: RequestUser,
  ): Promise<AdminReferralDetailDto> {
    return this.referralsAdmin.reverse(id, user.id, dto.reason);
  }

  @Post('users/:id/referral-freeze')
  @HttpCode(204)
  freezeReferrals(
    @Param('id') id: string,
    @Body() dto: ReferralReasonDto,
    @CurrentUser() user: RequestUser,
  ): Promise<void> {
    return this.referralsAdmin.freeze(id, user.id, dto.reason);
  }

  @Post('users/:id/referral-unfreeze')
  @HttpCode(204)
  unfreezeReferrals(
    @Param('id') id: string,
    @Body() dto: ReferralNoteDto,
    @CurrentUser() user: RequestUser,
  ): Promise<void> {
    return this.referralsAdmin.unfreeze(id, user.id, dto.note);
  }

  @Get('login-nudge-settings')
  getLoginNudgeSettings(): Promise<LoginNudgeSettingsDto> {
    return this.loginNudge.getSettings();
  }

  @Patch('login-nudge-settings')
  updateLoginNudgeSettings(@Body() dto: UpdateLoginNudgeSettingsDto): Promise<LoginNudgeSettingsDto> {
    return this.loginNudge.updateSettings(dto);
  }

  @Get('post-form-settings')
  getPostFormSettings(): Promise<PostFormSettingsDto> {
    return this.postForm.getSettings();
  }

  @Patch('post-form-settings')
  updatePostFormSettings(@Body() dto: UpdatePostFormSettingsDto): Promise<PostFormSettingsDto> {
    return this.postForm.updateSettings(dto);
  }

  @Get('boost-pricing')
  getBoostPricingSettings(): Promise<BoostPriceSettings> {
    return this.adminService.getBoostPricingSettings();
  }

  @Patch('boost-pricing')
  updateBoostPricingSettings(@Body() dto: UpdateBoostPricingDto): Promise<BoostPriceSettings> {
    return this.adminService.updateBoostPricingSettings(dto);
  }

  @Get('subscription-plans')
  getSubscriptionPlanSettings(): Promise<SubscriptionPlanSettings> {
    return this.adminService.getSubscriptionPlanSettings();
  }

  @Patch('subscription-plans')
  updateSubscriptionPlanSettings(@Body() dto: UpdateSubscriptionPlanDto): Promise<SubscriptionPlanSettings> {
    return this.adminService.updateSubscriptionPlanSettings(dto);
  }

  @Get('instant-alerts-pricing')
  getInstantAlertsPricingSettings(): Promise<InstantAlertsPriceSettings> {
    return this.adminService.getInstantAlertsPricingSettings();
  }

  @Patch('instant-alerts-pricing')
  updateInstantAlertsPricingSettings(@Body() dto: UpdateInstantAlertsPricingDto): Promise<InstantAlertsPriceSettings> {
    return this.adminService.updateInstantAlertsPricingSettings(dto);
  }

  @Get('unpaid-ad-release')
  getUnpaidAdReleaseSettings(): Promise<UnpaidAdReleaseSettings> {
    return this.unpaidAdReleaseSettings.getSettings();
  }

  @Patch('unpaid-ad-release')
  updateUnpaidAdReleaseSettings(@Body() dto: UpdateUnpaidAdReleaseDto): Promise<UnpaidAdReleaseSettings> {
    return this.unpaidAdReleaseSettings.updateSettings(dto);
  }

  @Get('platform-fee')
  getPlatformFeeSettings(): Promise<PlatformFeeSettings> {
    return this.adminService.getPlatformFeeSettings();
  }

  @Patch('platform-fee')
  updatePlatformFeeSettings(@Body() dto: UpdatePlatformFeeDto): Promise<PlatformFeeSettings> {
    return this.adminService.updatePlatformFeeSettings(dto);
  }

  @Get('discount-codes')
  listDiscountCodes(@Query() query: ListDiscountCodesDto): Promise<AdminDiscountCodesPage> {
    return this.adminService.listDiscountCodes(query);
  }

  @Post('discount-codes')
  createDiscountCode(@Body() dto: CreateDiscountCodeDto): Promise<DiscountCodeDto> {
    return this.adminService.createDiscountCode(dto);
  }

  @Patch('discount-codes/:id')
  setDiscountCodeActive(@Param('id') id: string, @Body() dto: SetDiscountCodeActiveDto): Promise<DiscountCodeDto> {
    return this.adminService.setDiscountCodeActive(id, dto.active);
  }

  /** Free Featured days for one live ad (the PG and coworking operator pilot). See PaymentsService.grantFreeBoost. */
  @Post('listings/:id/grant-boost')
  grantBoost(
    @Param('id') id: string,
    @Body() dto: GrantBoostDto,
  ): Promise<{ paymentId: string; boostedUntil: string; listingExpiresAt: string }> {
    return this.payments.grantFreeBoost(id, dto.days, dto.reason);
  }

  @Post('listings/:id/revoke-boost')
  async revokeBoost(@Param('id') id: string): Promise<{ success: true }> {
    await this.adminService.revokeBoost(id);
    return { success: true };
  }

  @Get('payments')
  listPayments(@Query() query: ListPaymentsDto): Promise<AdminPaymentsPage> {
    return this.adminService.listPayments(query);
  }

  // --- Outreach contacts --------------------------------------------------

  @Get('outreach/contacts')
  listOutreachContacts(@Query() query: ListOutreachContactsDto): Promise<OutreachContactsPage> {
    return this.outreachService.listContacts(query);
  }

  /** Who a claim reminder (the second or third claim message) would go to, given the filters — a
   * preview that sends nothing. The admin then sends them in small batches through
   * outreach/contacts/:id/send-claim-verification. */
  @Get('outreach/contacts/claim-reminder-audience')
  claimReminderAudience(@Query() query: ClaimReminderAudienceDto): Promise<ClaimReminderAudience> {
    return this.outreachService.claimReminderAudience(query);
  }

  @Get('outreach/contacts/categories')
  listOutreachContactCategories(): Promise<string[]> {
    return this.outreachService.listBusinessCategories();
  }

  /** Paginated scrape history — the admin "Scrape history" page. */
  @Get('outreach/places-fetch-log')
  listPlacesFetchLog(@Query() query: ListPlacesFetchLogDto): Promise<PlacesFetchLogPage> {
    return this.outreachService.listPlacesFetchLog(query);
  }

  /** What get_pg_coworking_leads.py checks before running a Text Search — see
   * OutreachService.listFetchedPairs. Public within admin auth, no different from the rest of
   * this controller — the scraper already authenticates as admin to reach the import endpoint. */
  @Get('outreach/places-fetch-log/fetched-pairs')
  listFetchedPairs(@Query() query: FetchedPairsQueryDto): Promise<FetchedPairDto[]> {
    return this.outreachService.listFetchedPairs(query.citySearched, query.cityId);
  }

  /** Created before the Text Search runs, so its id can be threaded onto every contact that
   * search produces — see OutreachService.createPlacesFetchLog. */
  @Post('outreach/places-fetch-log')
  createPlacesFetchLog(@Body() dto: CreatePlacesFetchLogDto): Promise<{ id: string }> {
    return this.outreachService.createPlacesFetchLog(dto);
  }

  @Patch('outreach/places-fetch-log/:id')
  async updatePlacesFetchLogCounts(
    @Param('id') id: string,
    @Body() dto: UpdatePlacesFetchLogCountsDto,
  ): Promise<{ success: true }> {
    await this.outreachService.updatePlacesFetchLogCounts(id, dto);
    return { success: true };
  }

  @Post('outreach/contacts')
  createOutreachContact(@Body() dto: CreateOutreachContactDto): Promise<OutreachContactDto> {
    return this.outreachService.createContact(dto);
  }

  @Post('outreach/contacts/import')
  importOutreachContacts(@Body() dto: ImportOutreachContactsDto): Promise<ImportOutreachContactsResult> {
    return this.outreachService.importContacts({
      source: dto.source,
      sourceRef: dto.sourceRef,
      contacts: dto.contacts.map((c) => ({ ...c, source: c.source ?? dto.source })),
    });
  }

  @Post('outreach/contacts/:id/opt-out')
  async optOutContact(@Param('id') id: string, @Body() dto: OptOutDto): Promise<{ success: true }> {
    await this.outreachService.optOut(id, dto.reason);
    return { success: true };
  }

  /** Renamed from the earlier send-claim-whatsapp — sends both email and WhatsApp now, not just
   * WhatsApp. See OutreachService.sendClaimVerification. */
  @Post('outreach/contacts/:id/send-claim-verification')
  sendClaimVerification(@Param('id') id: string): Promise<{ sent: boolean; channels: ClaimSource[]; reason?: string }> {
    return this.outreachService.sendClaimVerification(id);
  }

  /** Skips the CSV/bulk_upload_listings.py round-trip — see OutreachService.createListingFromContact. */
  @Post('outreach/contacts/:id/create-listing')
  createListingFromContact(@Param('id') id: string): Promise<ListingDetailDto> {
    return this.outreachService.createListingFromContact(id);
  }

  @Get('outreach/contacts/:id/notification-log')
  listClaimVerificationSends(@Param('id') id: string): Promise<ClaimVerificationSendDto[]> {
    return this.outreachService.listClaimVerificationSends(id);
  }

  // --- Campaigns ----------------------------------------------------------

  @Get('outreach/campaigns')
  listCampaigns(@Query() query: ListOutreachCampaignsDto): Promise<OutreachCampaignsPage> {
    return this.outreachService.listCampaigns(query);
  }

  @Get('outreach/campaigns/:id')
  getCampaign(@Param('id') id: string): Promise<OutreachCampaignDto> {
    return this.outreachService.getCampaign(id);
  }

  @Post('outreach/campaigns')
  createCampaign(
    @Body() dto: CreateOutreachCampaignDto,
    @CurrentUser() user: RequestUser,
  ): Promise<OutreachCampaignDto> {
    return this.outreachService.createCampaign(dto, user.id);
  }

  @Patch('outreach/campaigns/:id')
  updateCampaign(
    @Param('id') id: string,
    @Body() dto: UpdateOutreachCampaignDto,
  ): Promise<OutreachCampaignDto> {
    return this.outreachService.updateCampaign(id, dto);
  }

  /** Pre-flight: what the next run would do, without doing it. */
  @Get('outreach/campaigns/:id/preview')
  previewCampaign(@Param('id') id: string): Promise<CampaignPreviewDto> {
    return this.outreachService.previewCampaign(id);
  }

  /** Fire a campaign immediately instead of waiting for the hourly tick. Still honours the
   * campaign's own dryRun flag — this is "run now", not "bypass the safety". */
  @Post('outreach/campaigns/:id/run')
  async runCampaign(@Param('id') id: string): Promise<{ sent: number; failed: number; skipped: number }> {
    const campaign = await this.outreachService.requireCampaignRow(id);
    if (!campaign.dryRun && campaign.channel === 'sms' && !isWithinPromotionalSendWindow()) {
      throw new BadRequestException(SEND_WINDOW_MESSAGE);
    }
    return this.outreachCampaignJob.runCampaign(campaign);
  }

  /** For a run whose messages were accepted by the provider but never delivered (e.g. rejected for
   * sending outside the allowed hours): frees the contacts' send slots so the campaign can be run
   * again. See OutreachService.resetCampaignRun. */
  /** Syncs an MSG91 delivery report (delivered / failed per request id) into the send history. */
  @Post('outreach/delivery-report')
  applyDeliveryReport(
    @Body() dto: ApplyDeliveryReportDto,
  ): ReturnType<OutreachService['applyDeliveryReport']> {
    return this.outreachService.applyDeliveryReport(dto.rows, dto.blockUnexplainedFailures);
  }

  @Post('outreach/campaigns/:id/reset-run')
  resetCampaignRun(@Param('id') id: string): Promise<{ reset: number }> {
    return this.outreachService.resetCampaignRun(id);
  }

  @Get('outreach/sends')
  listSends(@Query() query: ListCampaignSendsDto): Promise<CampaignSendsPage> {
    return this.outreachService.listSends(query);
  }
}
