import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ProfileNudgeDto, UserProfileDto } from '@bhavano/types';
import { getPhoneRequirementMode } from '../auth/login-settings';
import type { User, City } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeContactShareChoice, seekerIsShareable, type ContactSharePreferenceDto } from '@bhavano/types/seekerContact';
import { getSeekerContactSettings } from '../seeker-contact/seeker-contact-settings';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ListingSlotsService } from '../listing-slots/listing-slots.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly listingSlotsService: ListingSlotsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async getProfile(userId: string): Promise<UserProfileDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { city: true },
    });
    if (!user) throw new NotFoundException('User not found');
    // A JWT outlives the account it names — tokens are stateless with a 1h TTL and AuthGuard is
    // deliberately DB-free, so a session issued before deletion still authenticates. Rejecting
    // here logs the holder out everywhere, since apps/web maps a 401 to requiresLogin and
    // ProfileCompletionBanner refetches this on every navigation.
    if (user.deletedAt)
      throw new UnauthorizedException('This account was deleted');
    const { activeCount, allowance } =
      await this.listingSlotsService.getSummary(userId);
    return toProfileDto(user, activeCount, allowance);
  }

  /** Lifetime cap on how many times the profile-completion dialog may appear before it gives up
   * and leaves only the (dismissible) banner. */
  private static readonly PROFILE_NUDGE_CAP = 3;
  private static readonly PROFILE_NUDGE_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

  /** See docs/plans/profile-completion-dialog.md. Does NOT consider first-vs-return login — the
   * web client gates that on `session.isNewUser`. */
  async getProfileNudge(userId: string): Promise<ProfileNudgeDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, phone: true, profileNudgeCount: true, profileNudgeSnoozedUntil: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const missing: ('email' | 'phone')[] = [];
    if (!user.email) missing.push('email');
    if (!user.phone) missing.push('phone');

    const snoozed = user.profileNudgeSnoozedUntil != null && user.profileNudgeSnoozedUntil.getTime() > Date.now();

    // Moving email-only accounts to mobile sign-in (Admin -> Settings -> Login methods): while an admin has it on, an account with no phone is asked
    // for one far more persistently than the ordinary profile nudge (a day's snooze, no lifetime cap), and under "required" cannot dismiss it at all.
    const phoneRequirement = user.phone ? 'off' : await getPhoneRequirementMode(this.prisma);
    if (phoneRequirement === 'required') return { show: true, missing, blocking: true };
    if (phoneRequirement === 'ask') {
      const askSnoozed = user.profileNudgeSnoozedUntil != null && user.profileNudgeSnoozedUntil.getTime() > Date.now();
      return { show: !askSnoozed, missing };
    }

    const show =
      missing.length > 0 && user.profileNudgeCount < UsersService.PROFILE_NUDGE_CAP && !snoozed;

    return { show, missing };
  }

  /** "Not now" (or an ignored, navigated-away-from dialog) — push it a week out and count it
   * toward the cap. */
  async snoozeProfileNudge(userId: string): Promise<void> {
    // While moving accounts to mobile, "not now" only silences the prompt for a day (and does not use up the ordinary nudge's lifetime cap).
    const moving = (await getPhoneRequirementMode(this.prisma)) !== 'off';
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        profileNudgeSnoozedUntil: new Date(Date.now() + (moving ? 24 * 60 * 60 * 1000 : UsersService.PROFILE_NUDGE_SNOOZE_MS)),
        ...(moving ? {} : { profileNudgeCount: { increment: 1 } }),
      },
    });
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<UserProfileDto> {
    if (dto.cityId) {
      const city = await this.prisma.city.findUnique({
        where: { id: dto.cityId },
      });
      if (!city) throw new BadRequestException('Unknown cityId');
    }

    // Agency details belong to agents only — switching to "owner" clears them rather than leaving
    // a stale agency name that would reappear if they ever switched back.
    const clean = (v: string | undefined) => (v === undefined ? undefined : v.trim() || null);
    const agencyName = dto.sellerType === 'owner' ? null : clean(dto.agencyName);
    const reraNumber = dto.sellerType === 'owner' ? null : clean(dto.reraNumber);
    // One read covers both the RERA-changed check below and the deferred-welcome check after the
    // update — see this method's own doc comment on why AuthService.welcomeIfFirstLogin didn't
    // already send a WhatsApp welcome for this user at login.
    const before = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { reraNumber: true, name: true, phone: true, email: true, welcomedAt: true },
    });
    // An admin verified one specific number — a different one (or none) needs checking again.
    const reraChanged = reraNumber !== undefined && reraNumber !== before?.reraNumber;

    // No try/catch for P2002 any more: the only unique field this endpoint could collide on was
    // `email`, and an address now reaches the profile solely through the verified flow, which
    // does its own conflict handling.
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        // Choosing a city (or clearing it) is the user's own answer, so it is no longer an IP guess.
        ...(dto.cityId !== undefined ? { cityId: dto.cityId, cityFromIp: false } : {}),
        ...(dto.sellerType !== undefined ? { sellerType: dto.sellerType } : {}),
        ...(agencyName !== undefined ? { agencyName } : {}),
        ...(reraNumber !== undefined ? { reraNumber } : {}),
        ...(reraChanged ? { reraVerifiedAt: null } : {}),
      },
      include: { city: true },
    });

    // The welcome WhatsApp for a phone-only (no email) signup was deliberately skipped at login,
    // not just sent with a null name — AuthService.welcomeIfFirstLogin never marked `welcomedAt`
    // for exactly this case, so this is that signup's actual first welcome, now that there's a
    // real name for the template to use instead of "there". Fires at most once per user: gated on
    // `before.welcomedAt` being null, same idempotency guard welcomeIfFirstLogin itself uses, and
    // only when this call is the one that just supplied the previously-missing name — not on
    // every later profile edit. See docs/plans/whatsapp-welcome-mobile-signups.md's 2026-10-09
    // update.
    if (before && !before.welcomedAt && !before.name?.trim() && dto.name?.trim() && before.phone && !before.email) {
      await this.prisma.user.update({ where: { id: userId }, data: { welcomedAt: new Date() } });
      void this.notificationsService.sendWelcomeWhatsapp({ name: dto.name, phone: before.phone }).then((channel) => {
        if (!channel) return;
        return this.prisma.userNotificationLog.create({ data: { userId, kind: 'welcome', channel } });
      });
    }

    const { activeCount, allowance } =
      await this.listingSlotsService.getSummary(userId);
    return toProfileDto(user, activeCount, allowance);
  }

  /** Whether owners of Featured ads this person shows interest in may see their number: the toggle on their profile. See docs/plans/featured-seeker-contact-for-owners.md. */
  async getContactSharePreference(userId: string): Promise<ContactSharePreferenceDto> {
    const [settings, user] = await Promise.all([
      getSeekerContactSettings(this.prisma),
      this.prisma.user.findUnique({ where: { id: userId }, select: { contactShareChoice: true, phone: true, phoneVerifiedAt: true } }),
    ]);
    const choice = normalizeContactShareChoice(user?.contactShareChoice);
    return {
      enabled: settings.enabled,
      mode: settings.consentMode,
      choice,
      sharing: seekerIsShareable(settings.consentMode, choice),
      phoneVerified: !!user?.phone && !!user.phoneVerifiedAt,
    };
  }

  async setContactShare(userId: string, sharing: boolean): Promise<ContactSharePreferenceDto> {
    await this.prisma.user.update({ where: { id: userId }, data: { contactShareChoice: sharing ? 'yes' : 'no' } });
    return this.getContactSharePreference(userId);
  }
}

function toProfileDto(
  user: User & { city: City | null },
  activeListingCount: number,
  listingSlotAllowanceValue: number,
): UserProfileDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: !!user.emailVerifiedAt,
    phone: user.phone,
    cityId: user.cityId,
    cityName: user.city?.name ?? null,
    state: user.city?.state ?? null,
    premiumUntil: user.premiumUntil?.toISOString() ?? null,
    agentProUntil: user.agentProUntil?.toISOString() ?? null,
    sellerSlotPackUntil: user.sellerSlotPackUntil?.toISOString() ?? null,
    agentProUnits: user.agentProUnits,
    activeListingCount,
    listingSlotAllowance: listingSlotAllowanceValue,
    sellerType: user.sellerType,
    agencyName: user.agencyName,
    reraNumber: user.reraNumber,
    reraVerified: user.reraVerifiedAt !== null,
  };
}
