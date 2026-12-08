import {
  Body,
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type {
  ContactRevealBalanceDto,
  LinkIdentifierResult,
  ListingCardDto,
  ListingDetailDto,
  PaymentHistoryPage,
  ProfileNudgeDto,
  SellerAttentionDto,
  UserProfileDto,
} from '@bhavano/types';
import { AuthGuard } from '../auth/guards/auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { RequestUser } from '../auth/guards/auth.guard';
import { ListingsService } from '../listings/listings.service';
import { UserCityFromIpService } from './user-city-from-ip.service';
import type { City } from '@bhavano/types';
import { CATEGORY_FIELD_CONFIG } from '@bhavano/types/categoryFields';
import type { LastListingDetailsDto } from '@bhavano/types/listingReuse';
import { ContactRevealService } from '../contact-reveal/contact-reveal.service';
import { PaymentsService } from '../payments/payments.service';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateAlertPreferenceDto } from './dto/alert-preference.dto';
import { UpdateContactShareDto } from './dto/contact-share.dto';
import type { ContactSharePreferenceDto } from '@bhavano/types/seekerContact';
import { OwnerAlertsService } from '../owner-alerts/owner-alerts.service';
import type { OwnerAlertPreferenceDto } from '@bhavano/types/ownerAlerts';
import { RequestEmailCodeDto, VerifyEmailDto } from './dto/verify-email.dto';
import { ConfirmMergeDto } from './dto/confirm-merge.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { EmailVerificationService } from './email-verification.service';
import { AccountMergeService } from './account-merge.service';
import { AccountDeletionService } from './account-deletion.service';
import { AuthService } from '../auth/auth.service';

@Controller('users/me')
@UseGuards(AuthGuard)
export class UsersController {
  constructor(
    private readonly listingsService: ListingsService,
    private readonly usersService: UsersService,
    private readonly emailVerification: EmailVerificationService,
    private readonly accountMerge: AccountMergeService,
    private readonly authService: AuthService,
    private readonly accountDeletion: AccountDeletionService,
    private readonly contactRevealService: ContactRevealService,
    private readonly paymentsService: PaymentsService,
    private readonly userCityFromIp: UserCityFromIpService,
    private readonly ownerAlerts: OwnerAlertsService,
  ) {}

  @Get()
  getProfile(@CurrentUser() user: RequestUser): Promise<UserProfileDto> {
    return this.usersService.getProfile(user.id);
  }

  @Patch()
  updateProfile(
    @CurrentUser() user: RequestUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserProfileDto> {
    return this.usersService.updateProfile(user.id, dto);
  }

  /** How this advertiser wants to be alerted when a seeker contacts them — see docs/plans/owner-notification-channel-preferences.md. `confirmed` is false until
   * they choose (the default order applies), which is what the one-time question after posting keys off. */
  @Get('alert-preferences')
  getAlertPreferences(@CurrentUser() user: RequestUser): Promise<OwnerAlertPreferenceDto> {
    return this.ownerAlerts.getPreference(user.id);
  }

  @Put('alert-preferences')
  setAlertPreferences(
    @CurrentUser() user: RequestUser,
    @Body() dto: UpdateAlertPreferenceDto,
  ): Promise<OwnerAlertPreferenceDto> {
    return this.ownerAlerts.setPreference(user.id, dto.channels, dto.offChannels);
  }

  /** The profile toggle: may owners of Featured ads I show interest in see my number. */
  @Get('contact-share')
  getContactShare(@CurrentUser() user: RequestUser): Promise<ContactSharePreferenceDto> {
    return this.usersService.getContactSharePreference(user.id);
  }

  @Put('contact-share')
  setContactShare(@CurrentUser() user: RequestUser, @Body() dto: UpdateContactShareDto): Promise<ContactSharePreferenceDto> {
    return this.usersService.setContactShare(user.id, dto.sharing);
  }

  /** The city to pre-select in the "where are you?" step, guessed from this person's visit IPs.
   * Only a suggestion: nothing is saved until they confirm. Null when there is no usable guess. */
  @Get('suggested-city')
  suggestedCity(@CurrentUser() user: RequestUser): Promise<{ city: City | null }> {
    return this.userCityFromIp.suggestFor(user.id).then((city) => ({ city }));
  }

  /** Whether the deferred profile-completion dialog should show + what to ask for — see
   * docs/plans/profile-completion-dialog.md. */
  @Get('profile-nudge')
  profileNudge(@CurrentUser() user: RequestUser): Promise<ProfileNudgeDto> {
    return this.usersService.getProfileNudge(user.id);
  }

  @Get('seller-attention')
  sellerAttention(@CurrentUser() user: RequestUser): Promise<SellerAttentionDto> {
    return this.listingsService.getSellerAttention(user.id);
  }

  @Post('profile-nudge/snooze')
  @HttpCode(200)
  async snoozeProfileNudge(@CurrentUser() user: RequestUser): Promise<{ success: true }> {
    await this.usersService.snoozeProfileNudge(user.id);
    return { success: true };
  }

  /** Sending a code costs an email and reveals whether an address is taken, so it gets the same
   * budget as OTP send rather than the default. */
  @Post('email/request-code')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async requestEmailCode(
    @CurrentUser() user: RequestUser,
    @Body() dto: RequestEmailCodeDto,
  ): Promise<{ success: true }> {
    await this.emailVerification.requestCode(user.id, dto.email);
    return { success: true };
  }

  @Post('email/verify')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  verifyEmail(
    @CurrentUser() user: RequestUser,
    @Body() dto: VerifyEmailDto,
  ): Promise<LinkIdentifierResult> {
    return this.emailVerification.verifyCode(user.id, dto.email, dto.code);
  }

  /** Executes a merge the user was asked to approve, for the case where both accounts hold
   * something. The identifier was already proven in the request that returned `confirm`; this
   * re-proves ownership of the other account by requiring the same identifier again, so a stale
   * or forged call cannot merge accounts the caller does not control. */
  @Post('merge/confirm')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async confirmMerge(
    @CurrentUser() user: RequestUser,
    @Body() dto: ConfirmMergeDto,
  ): Promise<{ success: true }> {
    await this.accountMerge.confirmByIdentifier(
      user.id,
      { phone: dto.phone, email: dto.email, code: dto.code },
      {
        // Injected rather than imported so the merge service stays free of a dependency on the
        // auth module, which already depends on it.
        phone: (phone, code) => this.authService.assertOtpValid(phone, code),
        email: (uid, mail, code) =>
          this.emailVerification.assertCodeValid(uid, mail, code),
      },
    );
    return { success: true };
  }

  /** Deletes the caller's own account. Required by App Store guideline 5.1.1(v), which does not
   * accept "contact support", and by the DPDP Act's erasure right.
   *
   * Verifies a freshly-issued code for an identifier the account actually holds, so neither a
   * stale session nor a guessed identifier is enough. */
  @Delete()
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async deleteAccount(
    @CurrentUser() user: RequestUser,
    @Body() dto: DeleteAccountDto,
  ): Promise<{ success: true }> {
    if (!dto.phone === !dto.email) {
      throw new BadRequestException('Provide exactly one of phone or email');
    }

    const owner = await this.usersService.getProfile(user.id);
    // The identifier must be one this account actually holds — otherwise a caller could verify
    // some address they control and delete an account that never had it.
    if (dto.phone && owner.phone !== dto.phone) {
      throw new BadRequestException('That phone number is not on this account');
    }
    if (dto.email && owner.email !== dto.email) {
      throw new BadRequestException('That email is not on this account');
    }

    if (dto.phone) await this.authService.assertOtpValid(dto.phone, dto.code);
    else if (dto.email)
      await this.emailVerification.assertCodeValid(
        user.id,
        dto.email,
        dto.code,
      );

    await this.accountDeletion.deleteOwnAccount(user.id);
    return { success: true };
  }

  @Get('favourites')
  favourites(@CurrentUser() user: RequestUser): Promise<ListingCardDto[]> {
    return this.listingsService.listFavourites(user.id);
  }

  @Get('listings')
  myListings(@CurrentUser() user: RequestUser): Promise<ListingDetailDto[]> {
    return this.listingsService.listMine(user.id);
  }

  /** The owner's latest ad in a category, for "Use details from your last ad" on the posting form. A literal
   * segment, declared before `listings/:id` so it is not read as an id. */
  @Get('listings/last-details')
  async lastListingDetails(
    @Query('category') category: string | undefined,
    @CurrentUser() user: RequestUser,
  ): Promise<LastListingDetailsDto | null> {
    if (!category || !Object.prototype.hasOwnProperty.call(CATEGORY_FIELD_CONFIG, category)) {
      throw new BadRequestException('category is required');
    }
    return this.listingsService.lastDetailsFor(user.id, category as keyof typeof CATEGORY_FIELD_CONFIG);
  }

  @Get('listings/:id')
  myListing(
    @Param('id') id: string,
    @CurrentUser() user: RequestUser,
  ): Promise<ListingDetailDto> {
    return this.listingsService.getMine(user.id, id);
  }

  @Get('contact-reveal-credits')
  contactRevealBalance(@CurrentUser() user: RequestUser): Promise<ContactRevealBalanceDto> {
    return this.contactRevealService.getBalanceForUser(user.id);
  }

  @Get('payments')
  payments(
    @CurrentUser() user: RequestUser,
    @Query('cursor') cursor?: string,
  ): Promise<PaymentHistoryPage> {
    return this.paymentsService.listForUser(user.id, cursor);
  }
}
