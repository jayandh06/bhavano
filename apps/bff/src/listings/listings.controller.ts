import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { UnlockLeadContactResponseDto } from '@bhavano/types/seekerContact';
import type { ContactRevealSettingsDto, PublicLoginNudgeDto, ListingClaimPreviewDto, ListingDetailDto, ListingInterestPage, ListingMetaDto, ListingSitemapEntry, ListingsPage, NearbyListingsDto, PopularSearchDto, RecordListingInterestResponseDto, RevealContactResponseDto } from '@bhavano/types';
import { VIDEO_LIMITS } from '@bhavano/types/videoLimits';
import { AuthGuard, OptionalAuthGuard } from '../auth/guards/auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { RequestUser } from '../auth/guards/auth.guard';
import { RateLimitGuard } from '../rate-limit/rate-limit.guard';
import { RateLimitAction } from '../rate-limit/rate-limit-kind.decorator';
import { videoMulterOptions } from '../uploads/video-multer.config';
import { imageFileInterceptorOptions } from '../uploads/photo-upload.config';
import { ListingPhotoPipe } from '../uploads/listing-photo.pipe';
import { assertDiskSpaceAvailable, videoTmpDir, withVideoUploadSlot } from '../uploads/video-upload.guard-rails';
import { ingestUploadedVideo } from '../uploads/video-ingest';
import { R2StorageService } from '../storage/r2-storage.service';
import { ContactRevealService } from '../contact-reveal/contact-reveal.service';
import { ListingsService } from './listings.service';
import { ListingPhotosService } from './listing-photos.service';
import { LoginNudgeService } from './login-nudge.service';
import { PostFormService, type PostFormSettingsDto } from './post-form.service';
import { parseTrackingAuthorized } from '../ads/tracking-authorized';
import { MARKET } from '../market/market-config';
import { ListListingsDto } from './dto/list-listings.dto';
import { CreateListingDto } from './dto/create-listing.dto';
import { UpdateListingDto } from './dto/update-listing.dto';
import { RecordViewDto } from './dto/record-view.dto';
import { RotatePhotoDto } from './dto/rotate-photo.dto';
import { ImportFavouritesDto, SetFavouriteDto } from './dto/favourite.dto';

@Controller('listings')
export class ListingsController {
  constructor(
    private readonly listingsService: ListingsService,
    private readonly storage: R2StorageService,
    private readonly listingPhotos: ListingPhotosService,
    private readonly contactRevealService: ContactRevealService,
    private readonly loginNudge: LoginNudgeService,
    private readonly postForm: PostFormService,
  ) {}

  @Get()
  @UseGuards(OptionalAuthGuard)
  list(@Query() query: ListListingsDto, @CurrentUser() user?: RequestUser): Promise<ListingsPage> {
    return this.listingsService.list(query, user?.id);
  }

  // Registered before ":id" so it isn't swallowed by that param route.
  @Get('sitemap')
  sitemap(): Promise<ListingSitemapEntry[]> {
    return this.listingsService.findAllForSitemap();
  }

  // Before ":id", like "sitemap". Listings around an area, for area pages with few of their own.
  @Get('nearby')
  @UseGuards(OptionalAuthGuard)
  nearby(@Query('areaId') areaId: string, @CurrentUser() user?: RequestUser): Promise<NearbyListingsDto> {
    if (!areaId) throw new BadRequestException('areaId query param is required');
    return this.listingsService.findNearby(areaId, user?.id);
  }

  // Also registered before ":id" — see the comment on "sitemap" above.
  @Get('popular-searches')
  popularSearches(@Query('cityId') cityId?: string): Promise<PopularSearchDto[]> {
    return this.listingsService.getPopularSearches(undefined, cityId);
  }

  // Also registered before ":id" — see the comment on "sitemap" above. Public/no-auth: the
  // Plans page (apps/web/src/components/home/PremiumPlansView.tsx) needs the current pack
  // size/price to describe contact-reveal credits without a listing in context — the
  // per-listing reveal flow already gets this inlined on ListingCardDto/ListingDetailDto
  // instead of calling this, so this route exists purely for that context-free case.
  @Get('contact-reveal-settings')
  contactRevealSettings(): Promise<ContactRevealSettingsDto> {
    return this.contactRevealService.getSettings();
  }

  // Also registered before ":id". Public: web and app read it to decide when to show the
  // dismissible login ask on listing detail.
  @Get('login-nudge-settings')
  loginNudgeSettings(): Promise<PublicLoginNudgeDto> {
    return this.loginNudge.getPublic();
  }

  // Public, before ":id": the post page reads the share of visitors who get the redesigned Details form.
  @Get('post-form-settings')
  postFormSettings(): Promise<PostFormSettingsDto> {
    return this.postForm.getSettings();
  }

  @Get(':id')
  @UseGuards(OptionalAuthGuard)
  findOne(@Param('id') id: string, @CurrentUser() user?: RequestUser): Promise<ListingDetailDto> {
    return this.listingsService.findOne(id, user);
  }

  /** No guard — nothing here is viewer-dependent. See ListingMetaDto's doc comment. */
  @Get(':id/meta')
  findMeta(@Param('id') id: string): Promise<ListingMetaDto> {
    return this.listingsService.findMetaById(id);
  }

  @Post()
  @UseGuards(AuthGuard)
  async create(
    @Body() dto: CreateListingDto,
    @CurrentUser() user: RequestUser,
    @Headers('x-tracking-authorized') trackingAuthorizedHeader?: string,
  ): Promise<ListingDetailDto> {
    await this.listingsService.assertOwnerPhoneVerified(user.id);
    return this.listingsService.create(dto, user.id, parseTrackingAuthorized(trackingAuthorizedHeader));
  }

  /** Saves the ad when its seller reaches the Preview step: hidden until they post it (and pay, if anything is due).
   * A separate route, so a server that predates it answers 404 instead of publishing. */
  @Post('preview')
  @UseGuards(AuthGuard)
  async savePreview(
    @Body() dto: CreateListingDto,
    @CurrentUser() user: RequestUser,
    @Headers('x-tracking-authorized') trackingAuthorizedHeader?: string,
  ): Promise<ListingDetailDto> {
    if (!MARKET.paymentsEnabled) throw new BadRequestException('Ads are not saved at Preview here');
    await this.listingsService.assertOwnerPhoneVerified(user.id);
    return this.listingsService.create(dto, user.id, parseTrackingAuthorized(trackingAuthorizedHeader), undefined, undefined, true);
  }

  /** Saves an ad whose seller has no photos ready: hidden until they add enough, with a link sent to do it. Unlike `preview`, it does
   * not depend on payments: the seller asked for the save. docs/plans/save-ad-add-photos-later.md. */
  @Post('photos-later')
  @UseGuards(AuthGuard)
  async savePhotosLater(
    @Body() dto: CreateListingDto,
    @CurrentUser() user: RequestUser,
    @Headers('x-tracking-authorized') trackingAuthorizedHeader?: string,
  ): Promise<ListingDetailDto> {
    await this.listingsService.assertOwnerPhoneVerified(user.id);
    return this.listingsService.saveForPhotosLater(dto, user.id, parseTrackingAuthorized(trackingAuthorizedHeader));
  }

  @Patch(':id')
  @UseGuards(AuthGuard)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateListingDto,
    @CurrentUser() user: RequestUser,
  ): Promise<ListingDetailDto> {
    return this.listingsService.update(id, user.id, dto);
  }

  @Patch(':id/renew')
  @UseGuards(AuthGuard)
  renew(@Param('id') id: string, @CurrentUser() user: RequestUser): Promise<ListingDetailDto> {
    return this.listingsService.renew(id, user.id);
  }

  /** Not an ownership check like the routes around it — this is how a listing GETS an owner
   * other than the Bulk Import account. See ListingsService.claimListing. `via` (email/whatsapp)
   * comes from the claim link the outreach message sent — see OutreachService.sendClaimVerification
   * — and is what lets the admin panel show a claim-rate-by-channel breakdown. Any other value
   * (or none) is dropped rather than persisted, since it isn't a real ClaimSource. */
  @Post(':id/claim')
  @UseGuards(AuthGuard)
  claim(
    @Param('id') id: string,
    @CurrentUser() user: RequestUser,
    @Query('via') via?: string,
  ): Promise<ListingDetailDto> {
    const source = via === 'email' || via === 'whatsapp' || via === 'assisted' ? via : undefined;
    return this.listingsService.claimListing(id, user.id, source);
  }

  /** Public: the claim page's preview before sign-in. See ListingsService.getClaimPreview. */
  @Get(':id/claim-preview')
  claimPreview(@Param('id') id: string): Promise<ListingClaimPreviewDto> {
    return this.listingsService.getClaimPreview(id);
  }

  @Post(':id/view')
  @UseGuards(OptionalAuthGuard, RateLimitGuard)
  @RateLimitAction('view')
  recordView(
    @Param('id') id: string,
    @Body() dto: RecordViewDto,
    @CurrentUser() user?: RequestUser,
  ): Promise<{ viewCount: number }> {
    // Staff open listings to moderate, fix and message owners; counting those visits inflated the
    // number owners and buyers see. Only recognisable while logged in — an admin browsing logged
    // out is an anonymous visitor like anyone else.
    if (user?.role === 'admin') return this.listingsService.getViewCount(id);
    // An owner checking their own listing is not an organic view either.
    // Logged-in viewers dedupe by their real user id (consistent across devices);
    // anonymous viewers dedupe by the client-persisted key they send.
    return this.listingsService.recordView(
      id,
      user ? `user:${user.id}` : `anon:${dto.viewerKey}`,
      user?.id,
    );
  }

  /** Identified interest — Option B soft gate. See docs/plans/login-gated-listing-interest-owner-notify.md. */
  @Post(':id/interest')
  @UseGuards(AuthGuard)
  recordInterest(
    @Param('id') id: string,
    @CurrentUser() user: RequestUser,
  ): Promise<RecordListingInterestResponseDto> {
    return this.listingsService.recordInterest(id, user.id, 'view');
  }

  /** Owner-only: who's interested in this listing. */
  @Get(':id/interests')
  @UseGuards(AuthGuard)
  listInterests(
    @Param('id') id: string,
    @CurrentUser() user: RequestUser,
    @Query('offset') offset?: string,
    @Query('limit') limit?: string,
  ): Promise<ListingInterestPage> {
    return this.listingsService.listInterests(
      id,
      user.id,
      offset ? Number(offset) : 0,
      limit ? Math.min(Number(limit), 100) : 50,
    );
  }

  /** Owner opens one lead's phone number: free on a Featured ad, otherwise spends a credit (402 when there is none). See docs/plans/featured-seeker-contact-for-owners.md. */
  @Post(':id/interests/:userId/reveal-contact')
  @UseGuards(AuthGuard)
  unlockLeadContact(
    @Param('id') id: string,
    @Param('userId') seekerId: string,
    @CurrentUser() user: RequestUser,
  ): Promise<UnlockLeadContactResponseDto> {
    return this.listingsService.unlockLeadContact(id, user.id, seekerId);
  }

  /** Owner opens (or reuses) an inquiry thread with an interested buyer. */
  @Post(':id/interests/:userId/conversation')
  @UseGuards(AuthGuard)
  openInterestConversation(
    @Param('id') id: string,
    @Param('userId') interestedUserId: string,
    @CurrentUser() user: RequestUser,
  ): Promise<{ conversationId: string }> {
    return this.listingsService.openInterestConversation(id, user.id, interestedUserId);
  }

  @Post(':id/favourite')
  @UseGuards(AuthGuard)
  toggleFavourite(
    @Param('id') id: string,
    @CurrentUser() user: RequestUser,
    @Body() dto: SetFavouriteDto,
  ): Promise<{ favourited: boolean; likeCount: number }> {
    return this.listingsService.toggleFavourite(id, user.id, dto?.favourite);
  }

  /** Listings saved on the device before login; see docs/plans/more-login-conversion.md. */
  @Post('favourites/import')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  importFavourites(
    @Body() dto: ImportFavouritesDto,
    @CurrentUser() user: RequestUser,
  ): Promise<{ saved: number }> {
    return this.listingsService.importFavourites(user.id, dto.listingIds);
  }

  /** Spends a free reveal or a credit (whichever applies) and permanently unlocks this listing's
   * owner contact for this user — see docs/plans/contact-reveal-credits.md. Idempotent: a repeat
   * call for an already-unlocked listing just returns the same contact again, no double charge.
   * Throws InsufficientContactRevealCreditsException (402) when neither a free reveal nor a
   * credit is available — the frontend uses that status to open the purchase sheet. */
  @Post(':id/reveal-contact')
  @UseGuards(AuthGuard)
  revealContact(
    @Param('id') id: string,
    @CurrentUser() user: RequestUser,
    @Headers('x-tracking-authorized') trackingAuthorizedHeader?: string,
  ): Promise<RevealContactResponseDto> {
    return this.contactRevealService.revealContact(user.id, id, parseTrackingAuthorized(trackingAuthorizedHeader));
  }

  /** Adds a video to an already-existing listing — a single multipart request, unlike the
   * pre-creation wizard's upload-then-attach two-step for photos (see
   * docs/plans/listing-video-uploads.md for why: that split only pays for itself while the
   * listing doesn't exist yet). addPhoto below is a single-request post-creation add too, for the
   * same reason — the two-step split simply doesn't apply once a listing already exists. The
   * tier-specific duration/count check happens in ListingsService.addVideo() once the real
   * listing (and, for an individual seller, its boost status) is known — ffprobe here only
   * enforces the absolute ceiling, not the caller's actual entitlement. */
  @Post(':id/videos')
  @UseGuards(AuthGuard)
  @UseInterceptors(FileInterceptor('file', videoMulterOptions()))
  addVideo(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: RequestUser,
  ): Promise<ListingDetailDto> {
    if (!file) throw new BadRequestException('No file uploaded');

    return withVideoUploadSlot(async () => {
      assertDiskSpaceAvailable(videoTmpDir());
      const ingested = await ingestUploadedVideo(this.storage, file, id, VIDEO_LIMITS.elevated.maxDurationSec);
      return this.listingsService.addVideo(id, user.id, ingested);
    });
  }

  @Delete(':id/videos/:videoId')
  @UseGuards(AuthGuard)
  deleteVideo(
    @Param('id') id: string,
    @Param('videoId') videoId: string,
    @CurrentUser() user: RequestUser,
  ): Promise<ListingDetailDto> {
    return this.listingsService.deleteVideo(id, user.id, videoId);
  }

  /** Photos' counterpart to addVideo above — no request DTO needed, unlike the pre-creation
   * /uploads endpoint: listingId comes from the URL and photoNo is server-computed
   * (Listing.photoNoCounter), so there's nothing client-supplied left to validate. */
  @Post(':id/photos')
  @UseGuards(AuthGuard)
  @UseInterceptors(FileInterceptor('file', imageFileInterceptorOptions()))
  addPhoto(
    @Param('id') id: string,
    @UploadedFile(ListingPhotoPipe) file: Express.Multer.File | undefined,
    @CurrentUser() user: RequestUser,
  ): Promise<ListingDetailDto> {
    if (!file) throw new BadRequestException('No file uploaded');
    return this.listingsService.addPhoto(id, user.id, file);
  }

  @Delete(':id/photos/:photoNo')
  @UseGuards(AuthGuard)
  deletePhoto(
    @Param('id') id: string,
    @Param('photoNo') photoNo: string,
    @CurrentUser() user: RequestUser,
  ): Promise<ListingDetailDto> {
    return this.listingsService.deletePhoto(id, user.id, Number(photoNo));
  }

  // The owner-facing counterparts to the admin moderation page's rotate/set-cover controls — see
  // docs/plans/listing-photo-cover-and-owner-controls.md. ListingPhotosService enforces ownership
  // itself (rotateAsOwner/setCoverAsOwner), the same pattern as deleteVideo above.
  @Post(':id/photos/:photoNo/rotate')
  @UseGuards(AuthGuard)
  rotatePhoto(
    @Param('id') id: string,
    @Param('photoNo') photoNo: string,
    @Body() dto: RotatePhotoDto,
    @CurrentUser() user: RequestUser,
  ): Promise<{ rotation: number }> {
    return this.listingPhotos.rotateAsOwner(id, Number(photoNo), dto.turns, user.id);
  }

  @Post(':id/photos/:photoNo/set-cover')
  @UseGuards(AuthGuard)
  setCoverPhoto(
    @Param('id') id: string,
    @Param('photoNo') photoNo: string,
    @CurrentUser() user: RequestUser,
  ): Promise<{ displayOrder: number }> {
    return this.listingPhotos.setCoverAsOwner(id, Number(photoNo), user.id);
  }
}
