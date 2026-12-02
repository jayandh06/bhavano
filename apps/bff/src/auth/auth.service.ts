import type { OtpChannel } from './dto/send-otp.dto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  appleSignInOpen,
  DEFAULT_LOGIN_METHOD_SWITCHES,
  EMAIL_LOGIN_DISABLED_CODE,
  EMAIL_LOGIN_DISABLED_MESSAGE,
  enabledCodeChannels,
  googleSignInOpen,
  LOGIN_METHOD_DISABLED_MESSAGE,
  PHONE_CODE_DISABLED_CODE,
  PHONE_CODE_DISABLED_MESSAGE,
  type EmailLoginMode,
  type LoginMethodSwitches,
  type LoginSettingsDto,
} from '@bhavano/types/loginSettings';
import { getLoginSettings } from './login-settings';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import type {
  AuthSession,
  AuthUser,
  LinkIdentifierResult,
} from '@bhavano/types';
import { PrismaService } from '../prisma/prisma.service';
import { hashIdentifier } from '../common/identifier-hash';
import type { User } from '@prisma/client';
import { OtpService } from './otp.service';
import { Msg91Provider } from '../notifications/providers/msg91.provider';
import { MARKET } from '../market/market-config';
import { AccountMergeService } from '../users/account-merge.service';
import { GoogleProvider } from './providers/google.provider';
import { AppleProvider } from './providers/apple.provider';
import { NotificationsService } from '../notifications/notifications.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { ListingsService } from '../listings/listings.service';
import { ReferralsService } from '../referrals/referrals.service';
import { isMetaTraffic, sendMetaConversion } from '../ads/meta-capi';
import {
  GoogleAdsConversionProvider,
  NEW_REGISTRATION_CONVERSION_ACTION_ID,
} from '../ads/google-ads-conversion.provider';

/** What a person is told when a market that sends sign-in codes only on WhatsApp cannot get one to them. */
export const WHATSAPP_CODE_NOT_SENT =
  "We couldn't send the code on WhatsApp. The number needs WhatsApp; if it doesn't have it, sign in another way.";

/** Users stay logged in while they keep coming back: clients renew through `refresh` once a token
 * is a day old, so only 30 idle days end a session. See docs/plans/more-login-conversion.md.
 *
 * Admin was deliberately kept at 24h there, specifically because the guards trust the token's
 * `role` claim without a DB read — there is no server-side revocation check, so a long-lived
 * admin token stays valid for its whole life even if the admin's access is pulled or the token
 * leaks. Raised to 90d on explicit instruction (2026-10-01); that tradeoff is now accepted, not
 * unnoticed — if admin access ever needs to be revocable mid-token-life, that requires the guard
 * to actually read the user's current role from the DB, not a shorter TTL band-aid. */
const USER_TOKEN_TTL = '30d';
const ADMIN_TOKEN_TTL = '90d';

/** Visit context passed up from the web app at signup — see AuthService.verifyOtp /
 * loginWithGoogle. All fields optional since anonymous/API callers (e.g. dev-login) never send
 * this and pre-existing users never had it captured. */
export interface VisitContext {
  source?: string;
  medium?: string;
  campaign?: string;
  /** Google Ads click-identifying params, from the account's Final URL suffix — captured
   * independently of source/medium/campaign above (see the matching Visit/User schema comments). */
  gclid?: string;
  /** Facebook / Instagram click id and the Pixel's `_fbp` browser id (Meta Conversions API). */
  fbclid?: string;
  fbp?: string;
  campaignId?: string;
  adGroupId?: string;
  adId?: string;
  /** The visitor's per-session id (web's `bhavano_sid` cookie) — used to link the anonymous
   * Visit row logged for this session to the now-known user, not persisted onto User itself. */
  sessionId?: string;
  /** The visitor's client-persisted device key (`bhavano.viewerKey` — localStorage on web,
   * AsyncStorage on mobile) — used to link their pre-signup anonymous ListingView rows to the
   * now-known user, same purpose as sessionId above but for listing views rather than page
   * visits. Not persisted onto User itself. */
  viewerKey?: string;
  /** The referrer's user id, carried by a shared referral link (`?ref=<userId>` on web, the
   * mobile deep link's equivalent) — see ReferralsService.attributeSignupIfReferred and
   * docs/plans/bhavano-referral-program-implementation.md. Only meaningful on a brand-new signup;
   * ignored for a returning login the same way acquisition* fields are. */
  referralCode?: string;
  /** iOS only, from the app's ATT prompt (see AuthController's `x-tracking-authorized` header —
   * web has no such concept and never sends this, so it stays undefined there, which
   * reportSignupConversion treats the same as `true`). `false` is the only value that changes
   * behavior: an explicit ATT denial, which must block the conversion upload below regardless of
   * how much contact info is on file, or the prompt is compliance theatre. */
  trackingAuthorized?: boolean;
}

/** Only include acquisition columns in a Prisma `create` payload when a source was actually
 * captured — keeps the upsert's `update` branch untouched (it never mentions these fields), so a
 * returning user's original attribution is never overwritten. */
function acquisitionCreateFields(visit?: VisitContext) {
  if (!visit?.source) return {};
  return {
    acquisitionSource: visit.source,
    acquisitionMedium: visit.medium,
    acquisitionCampaign: visit.campaign,
    acquisitionGclid: visit.gclid,
    acquisitionFbclid: visit.fbclid,
    acquisitionFbp: visit.fbp,
    acquisitionCampaignId: visit.campaignId,
    acquisitionAdGroupId: visit.adGroupId,
    acquisitionAdId: visit.adId,
  };
}

function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    phone: user.phone ?? undefined,
    email: user.email ?? undefined,
    name: user.name ?? undefined,
    role: user.role,
  };
}

/** Comma-separated allowlist env vars — there's no admin invite/signup flow, so matching
 * one of these on login is how the first (and any subsequent) admin accounts get created. */
function parseAllowlist(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly otpService: OtpService,
    private readonly msg91: Msg91Provider,
    private readonly accountMerge: AccountMergeService,
    private readonly googleProvider: GoogleProvider,
    private readonly appleProvider: AppleProvider,
    private readonly notificationsService: NotificationsService,
    private readonly analyticsService: AnalyticsService,
    private readonly listingsService: ListingsService,
    private readonly referralsService: ReferralsService,
    private readonly googleAdsConversionProvider: GoogleAdsConversionProvider,
    @InjectPinoLogger(AuthService.name) private readonly logger: PinoLogger,
  ) {}

  /** TestFlight/App-Review test account exception: TEST_OTP_PHONE + TEST_OTP_CODE, both unset by
   * default, so this is a no-op everywhere until an operator deliberately sets both. When the
   * requested phone matches, the challenge is created with that fixed code instead of a random
   * one (see OtpService.createChallenge's own doc comment) and no real SMS is sent for it —
   * sending one would either cost a real MSG91 credit for a code the tester already knows, or
   * actually deliver a fresh code to whatever number is configured, defeating the point of it
   * being fixed and known in advance. verifyOtp itself needs no change at all: OtpService.
   * verifyChallenge compares against whatever was actually stored, exactly the same way
   * regardless of how that challenge was created.
   *
   * See docs/plans/ios-app-store-release.md's "Demo account for App Review" section for why
   * this exists alongside Sign in with Apple rather than instead of it — Apple's own review
   * team is a different audience from external TestFlight testers, and only this path actually
   * exercises the real phone-OTP flow real users go through; Sign in with Apple alone never
   * would. */
  /** The channels this market has that an admin has left switched on. */
  private allowedCodeChannels(switches: Pick<LoginMethodSwitches, 'whatsappCode' | 'smsCode'>): OtpChannel[] {
    const on = enabledCodeChannels(switches);
    return MARKET.otpChannels.filter((channel) => on.includes(channel));
  }

  /** The ways a sign-in code can be sent right now, for the login screens (`GET /auth/login-methods`): the switched-on channels of the market. Outside India
   * a way also counts only once the server can really send by it (the US: WhatsApp once Meta's keys are set; no SMS service yet). */
  phoneCodeChannels(switches: Pick<LoginMethodSwitches, 'whatsappCode' | 'smsCode'> = DEFAULT_LOGIN_METHOD_SWITCHES): OtpChannel[] {
    const allowed = this.allowedCodeChannels(switches);
    if (MARKET.id === 'in') return allowed;
    return allowed.filter((channel) => channel === 'whatsapp' && this.msg91.directWhatsappOtpReady);
  }

  /** The channels a code may be sent by now, refusing when both are switched off. */
  private async openCodeChannels(): Promise<OtpChannel[]> {
    const channels = this.allowedCodeChannels(await getLoginSettings(this.prisma));
    if (channels.length === 0) {
      throw new ForbiddenException({ message: PHONE_CODE_DISABLED_MESSAGE, code: PHONE_CODE_DISABLED_CODE });
    }
    return channels;
  }

  /** A ceiling on sign-in codes that were asked for and never used in the last 24 hours (`OTP_UNVERIFIED_DAILY_CAP`; unset means no ceiling, as in India).
   * Each code costs a WhatsApp message on a number whose daily allowance of new recipients is shared by every message Bhavano sends, so someone who asks for
   * codes for numbers they do not own must not be able to use it up. A used code is deleted, so only the unused ones count. */
  private async assertUnverifiedCodeCap(): Promise<void> {
    const cap = Number(this.config.get<string>('OTP_UNVERIFIED_DAILY_CAP'));
    if (!Number.isFinite(cap) || cap <= 0) return;
    const unused = await this.prisma.otpChallenge.count({
      where: { createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    });
    if (unused >= cap) {
      throw new ServiceUnavailableException('Too many sign-in codes were requested today. Please try again later, or sign in another way.');
    }
  }

  async sendOtp(phone: string, requested?: OtpChannel): Promise<OtpChannel> {
    const testPhone = this.config.get<string>('TEST_OTP_PHONE');
    const testCode = this.config.get<string>('TEST_OTP_CODE');
    const isTestPhone = Boolean(testPhone && testCode && phone === testPhone);

    const channels = await this.openCodeChannels();
    if (requested && !channels.includes(requested)) {
      throw new BadRequestException(`Sign-in codes by ${requested === 'sms' ? 'SMS' : 'WhatsApp'} are not available here.`);
    }

    // WhatsApp first, SMS as the fallback. `OTP_DEFAULT_CHANNEL=sms` is the kill switch: it
    // turns the WhatsApp attempt off for everyone who did not explicitly ask for it. An explicit
    // `sms` request (the login screens' "send by SMS instead") always goes straight to SMS.
    // With one channel only (the market has one, or the other is switched off) there is nothing to choose.
    const preferred: OtpChannel =
      channels.length === 1
        ? channels[0]
        : (requested ?? (this.config.get<string>('OTP_DEFAULT_CHANNEL') === 'sms' ? 'sms' : 'whatsapp'));

    if (!isTestPhone) await this.assertUnverifiedCodeCap();
    const code = await this.otpService.createChallenge(phone, isTestPhone ? testCode : undefined);
    if (isTestPhone) return preferred;

    if (preferred === 'whatsapp' && (await this.msg91.sendWhatsappOtp(phone, code))) {
      return 'whatsapp';
    }
    if (!channels.includes('sms')) throw new ServiceUnavailableException(WHATSAPP_CODE_NOT_SENT);
    // The same code goes out by SMS: it is the live challenge, and sendWhatsappOtp has already
    // logged why WhatsApp did not take it. Returned so the client words the screen to match.
    await this.msg91.sendOtp(phone, code);
    return 'sms';
  }

  async verifyOtp(
    phone: string,
    code: string,
    visit?: VisitContext,
  ): Promise<AuthSession> {
    await this.openCodeChannels();
    await this.otpService.verifyChallenge(phone, code);

    const user = await this.prisma.user.upsert({
      where: { phone },
      update: { phoneVerifiedAt: new Date() },
      create: {
        phone,
        phoneVerifiedAt: new Date(),
        ...acquisitionCreateFields(visit),
        // Referral program BR-3 (Phase 4) — set once, at creation, never updated; see
        // User.firstSeenViewerKey's own doc comment.
        firstSeenViewerKey: visit?.viewerKey,
      },
    });

    const isNewUser = !user.welcomedAt;
    const promoted = await this.promoteToAdminIfAllowlisted(user);
    await this.welcomeIfFirstLogin(promoted);
    if (isNewUser) await this.reportSignupConversion(promoted, visit);
    await this.recordLogin(promoted.id, 'otp', visit?.sessionId);
    this.linkVisitToUser(visit?.sessionId, promoted.id);
    this.linkListingViewsToUser(visit?.viewerKey, promoted.id);
    this.attributeReferralIfNew(isNewUser, visit?.referralCode, visit?.sessionId, visit?.viewerKey, promoted.id);
    this.flagIfMatchesDeletedAccount(isNewUser, promoted);
    return this.issueSession(promoted, isNewUser);
  }

  /** Links a verified phone number to the currently logged-in user — e.g. a Google-login
   * user completing their profile. Distinct from verifyOtp() (login/signup by phone), which
   * would otherwise upsert-by-phone and risk operating on a different user's account. */
  /** Validates an OTP without consuming it — used by the merge-confirm path, which needs the
   * same proof a second time after the user approves. */
  async assertOtpValid(phone: string, code: string): Promise<void> {
    await this.otpService.verifyChallenge(phone, code, { consume: false });
  }

  async linkPhone(
    userId: string,
    phone: string,
    code: string,
  ): Promise<LinkIdentifierResult> {
    // The OTP proves this number is theirs and the session proves the current account is theirs,
    // so when another account holds the number, one person owns both. This used to throw at
    // exactly this point, discarding the proof it had just obtained.
    // Not consumed yet: if this turns out to need the user's approval, the same code has to
    // still be valid when they confirm, rather than sending them a second one.
    await this.otpService.verifyChallenge(phone, code, { consume: false });

    const existing = await this.prisma.user.findUnique({ where: { phone } });

    if (existing && existing.id !== userId) {
      const summary = await this.accountMerge.summarize(existing.id);
      if (!this.accountMerge.isEmpty(summary))
        return { status: 'confirm', summary };

      await this.otpService.verifyChallenge(phone, code);
      const { winnerId, loserId } = await this.accountMerge.pickWinner(
        userId,
        existing.id,
      );
      await this.accountMerge.merge(winnerId, loserId);
      return { status: 'merged', reauthRequired: loserId === userId };
    }

    await this.otpService.verifyChallenge(phone, code);
    await this.prisma.user.update({
      where: { id: userId },
      data: { phone, phoneVerifiedAt: new Date() },
    });
    return { status: 'linked' };
  }

  async loginWithGoogle(
    idToken: string,
    visit?: VisitContext,
  ): Promise<AuthSession> {
    const profile = await this.googleProvider.verifyIdToken(idToken);
    const loginSettings = await getLoginSettings(this.prisma);
    const emailLoginMode = loginSettings.emailLogin;

    // Adopt an existing account that already holds this address rather than creating a second
    // one — the phone-first-then-Google case, which otherwise leaves one person with two
    // accounts and their listings split between them.
    //
    // Gated on emailVerifiedAt, never on `email` alone: an address typed into the profile form
    // is an unproven claim, so adopting on it would let anyone take over the account of someone
    // who had not yet signed in with Google. See docs/plans/account-linking-phone-and-email.md.
    let user = await this.prisma.user.findUnique({
      where: { googleId: profile.googleId },
    });

    this.assertProviderOpen(loginSettings, 'google', user?.role === 'admin' || this.isStaffEmail(profile.email));
    this.assertEmailLoginOpen(emailLoginMode, user?.role === 'admin' || this.isStaffEmail(profile.email), !!user, !!user?.phone);

    if (user) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          email: profile.email,
          name: profile.name,
          emailVerifiedAt: new Date(),
        },
      });
    } else {
      const byEmail = profile.email
        ? await this.prisma.user.findUnique({ where: { email: profile.email } })
        : null;
      // Taking over an existing account whose address is proven is not a new account, so "existing accounts only" lets it through.
      this.assertEmailLoginOpen(
        emailLoginMode,
        byEmail?.role === 'admin' || this.isStaffEmail(profile.email),
        !!byEmail?.emailVerifiedAt,
        !!byEmail?.phone,
      );

      user = byEmail?.emailVerifiedAt
        ? await this.prisma.user.update({
            where: { id: byEmail.id },
            // Their own name wins over Google's — someone who set it meant it.
            data: {
              googleId: profile.googleId,
              name: byEmail.name ?? profile.name,
            },
          })
        : await this.prisma.user.create({
            data: {
              googleId: profile.googleId,
              email: profile.email,
              name: profile.name,
              // Google asserts the address, so it is proven from the moment of creation.
              emailVerifiedAt: new Date(),
              ...acquisitionCreateFields(visit),
              // Referral program BR-3 (Phase 4) — set once, at creation, never updated; see
              // User.firstSeenViewerKey's own doc comment.
              firstSeenViewerKey: visit?.viewerKey,
            },
          });
    }

    const isNewUser = !user.welcomedAt;
    const promoted = await this.promoteToAdminIfAllowlisted(user);
    await this.welcomeIfFirstLogin(promoted);
    if (isNewUser) await this.reportSignupConversion(promoted, visit);
    await this.recordLogin(promoted.id, 'google', visit?.sessionId);
    this.linkVisitToUser(visit?.sessionId, promoted.id);
    this.linkListingViewsToUser(visit?.viewerKey, promoted.id);
    this.attributeReferralIfNew(isNewUser, visit?.referralCode, visit?.sessionId, visit?.viewerKey, promoted.id);
    this.flagIfMatchesDeletedAccount(isNewUser, promoted);
    return this.issueSession(promoted, isNewUser);
  }

  /** Mirrors loginWithGoogle, with two real differences Apple forces on every caller (see
   * ios-app-store-release.md's own notes on both):
   *
   * - `email` may be absent even for a returning user (the token only carries it when the email
   *   scope was granted, which the client always requests, but this stays defensive rather than
   *   assuming) — so, unlike Google, an existing appleId match never has its email overwritten
   *   with nothing.
   * - `fullName` is never in the token itself and is only ever handed to the client once, on the
   *   very first authorization ever for this user+app. Every later login calls this with
   *   `fullName: undefined` — so an existing user's name is only ever set here if it isn't
   *   already, never blanked or overwritten by a later, name-less login.
   */
  async loginWithApple(
    identityToken: string,
    fullName?: string,
    visit?: VisitContext,
  ): Promise<AuthSession> {
    const profile = await this.appleProvider.verifyIdentityToken(identityToken);
    const loginSettings = await getLoginSettings(this.prisma);
    const emailLoginMode = loginSettings.emailLogin;

    let user = await this.prisma.user.findUnique({
      where: { appleId: profile.appleId },
    });
    this.assertProviderOpen(loginSettings, 'apple', user?.role === 'admin' || this.isStaffEmail(profile.email));
    this.assertEmailLoginOpen(emailLoginMode, user?.role === 'admin' || this.isStaffEmail(profile.email), !!user, !!user?.phone);

    if (user) {
      const data: { email?: string; emailVerifiedAt?: Date; name?: string } = {};
      if (profile.email) {
        data.email = profile.email;
        data.emailVerifiedAt = new Date();
      }
      if (fullName && !user.name) data.name = fullName;
      if (Object.keys(data).length > 0) {
        user = await this.prisma.user.update({ where: { id: user.id }, data });
      }
    } else {
      // Same adoption rule as loginWithGoogle: only onto an account whose email is actually
      // proven, never onto one where it's just a typed, unverified claim.
      const byEmail = profile.email
        ? await this.prisma.user.findUnique({ where: { email: profile.email } })
        : null;
      this.assertEmailLoginOpen(
        emailLoginMode,
        byEmail?.role === 'admin' || this.isStaffEmail(profile.email),
        !!byEmail?.emailVerifiedAt,
        !!byEmail?.phone,
      );

      user = byEmail?.emailVerifiedAt
        ? await this.prisma.user.update({
            where: { id: byEmail.id },
            data: {
              appleId: profile.appleId,
              name: byEmail.name ?? fullName,
            },
          })
        : await this.prisma.user.create({
            data: {
              appleId: profile.appleId,
              email: profile.email,
              name: fullName,
              emailVerifiedAt: profile.email ? new Date() : undefined,
              ...acquisitionCreateFields(visit),
              // Referral program BR-3 (Phase 4) — set once, at creation, never updated; see
              // User.firstSeenViewerKey's own doc comment.
              firstSeenViewerKey: visit?.viewerKey,
            },
          });
    }

    const isNewUser = !user.welcomedAt;
    const promoted = await this.promoteToAdminIfAllowlisted(user);
    await this.welcomeIfFirstLogin(promoted);
    if (isNewUser) await this.reportSignupConversion(promoted, visit);
    await this.recordLogin(promoted.id, 'apple', visit?.sessionId);
    this.linkVisitToUser(visit?.sessionId, promoted.id);
    this.linkListingViewsToUser(visit?.viewerKey, promoted.id);
    this.attributeReferralIfNew(isNewUser, visit?.referralCode, visit?.sessionId, visit?.viewerKey, promoted.id);
    this.flagIfMatchesDeletedAccount(isNewUser, promoted);
    return this.issueSession(promoted, isNewUser);
  }

  /** Test-only login used by the web app's Playwright smoke suite to bypass real OTP/Google
   * login (which can't be automated locally — MSG91 throws without real credentials, and
   * Google's OAuth flow has no dev bypass). The controller gates this behind NODE_ENV and
   * ALLOW_DEV_LOGIN before it ever reaches here; this just reuses issueSession() as-is rather
   * than duplicating its jwt.sign(...) logic. Looks up an existing (seeded) user only — never
   * creates one, so a typo'd phone fails loudly instead of silently minting a throwaway account. */
  async devLogin(phone: string): Promise<AuthSession> {
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user) throw new NotFoundException(`No user found for phone ${phone}`);
    return this.issueSession(user);
  }

  /** Fires the first-login welcome exactly once per user — `welcomedAt` is marked immediately
   * (before the send even starts) so a concurrent duplicate login request can't double-send, and
   * the dispatch itself is fire-and-forget (not awaited) so external network calls never add
   * latency to the login response. Best-effort, matching the rest of NotificationsService: a
   * failed send is logged, not retried.
   *
   * Routes on whether the user has a phone but no email — a phone-only signup (OTP login, on
   * either web or mobile) gets the WhatsApp-via-MSG91 welcome; anyone with an email (Google
   * sign-in, on either platform) gets the default email/Meta-WhatsApp path. This used to key off
   * a `client: 'web' | 'mobile'` flag the caller sent instead, but that flag can only ever change
   * for a user once their app is rebuilt and reinstalled — unlike a web deploy, there's no way to
   * ship a mobile JS change to an already-installed app in this repo (no expo-updates/OTA channel
   * configured), so it silently kept routing every already-installed mobile client's phone
   * signups into the (unconfigured, silently-no-op) default path. Keying on the user's own
   * email/phone fields instead is unaffected by which app build the request came from. See
   * docs/plans/whatsapp-welcome-mobile-signups.md. */
  private async welcomeIfFirstLogin(user: User): Promise<void> {
    if (user.welcomedAt) return;
    // A phone-only (no email) signup has no name yet either at this exact point — ProfileBasics
    // collects it as a mandatory step moments after this login, not before. Sending now would be
    // a WhatsApp "Hi there" nobody can get a real one to replace, since this template only ever
    // goes out once. Left entirely unmarked/unsent here; UsersService.updateProfile fires it
    // itself, with the real name, the moment that step actually supplies one. Every other signup
    // (an email on file, or a name already known from Google/Apple) is unaffected. See
    // docs/plans/whatsapp-welcome-mobile-signups.md's 2026-10-09 update.
    if (user.phone && !user.email && !user.name?.trim()) return;
    await this.prisma.user.update({
      where: { id: user.id },
      data: { welcomedAt: new Date() },
    });
    const send =
      user.phone && !user.email
        ? this.notificationsService.sendWelcomeWhatsapp({
            name: user.name,
            phone: user.phone,
          })
        : this.notificationsService.notifyWelcome(user);
    void send.then((channel) => {
      if (!channel) return;
      return this.prisma.userNotificationLog.create({
        data: { userId: user.id, kind: 'welcome', channel },
      });
    });
  }

  /** Reports the "New registration" conversion to Google Ads directly from the backend, using
   * the gclid captured server-side at landing (see apps/web/src/middleware.ts) when there is one
   * — catches a signup a blocked/restrictive browser would otherwise hide from Google Ads
   * entirely (the existing client-side GTM tag for this conversion action was paused in favour
   * of this; see docs/plans/server-side-google-ads-conversion-upload.md). Same idempotency-guard
   * shape as welcomeIfFirstLogin: adsConversionUploadedAt is marked *before* the fire-and-forget
   * upload call, so a concurrent duplicate login can't double-fire it. Proceeds on email/phone
   * alone with no gclid too — Google's own guidance for this account was to send every event
   * with user-provided data rather than only ones that also have a click id (see
   * GoogleAdsConversionProvider.uploadClickConversion's doc comment) — so this is only a no-op
   * when the user has neither a gclid nor any contact info, or was already reported. */
  /** Tells Meta a person who arrived from a Meta ad just signed up. Independent of the Google report below (a Facebook visitor has no gclid), once per user, and
   * a no-op until the Meta Conversions API is configured. */
  private async reportMetaSignup(user: User, visit?: VisitContext): Promise<void> {
    if (user.metaConversionSentAt || visit?.trackingAuthorized === false) return;
    if (!isMetaTraffic({ source: visit?.source, medium: visit?.medium, fbclid: visit?.fbclid })) return;
    await this.prisma.user.update({ where: { id: user.id }, data: { metaConversionSentAt: new Date() } });
    void sendMetaConversion({
      eventName: 'CompleteRegistration',
      eventId: `signup-${user.id}`,
      eventTime: user.createdAt,
      email: user.email,
      phone: user.phone,
      userId: user.id,
      fbclid: visit?.fbclid,
      fbp: visit?.fbp,
    }).catch(() => undefined);
  }

  private async reportSignupConversion(user: User, visit?: VisitContext): Promise<void> {
    await this.reportMetaSignup(user, visit).catch(() => undefined);
    if (
      user.adsConversionUploadedAt ||
      visit?.trackingAuthorized === false ||
      (!visit?.gclid && !user.email && !user.phone)
    )
      return;
    await this.prisma.user.update({
      where: { id: user.id },
      data: { adsConversionUploadedAt: new Date() },
    });
    void this.googleAdsConversionProvider
      .uploadClickConversion({
        gclid: visit?.gclid,
        conversionActionId: NEW_REGISTRATION_CONVERSION_ACTION_ID,
        transactionId: `signup-${user.id}`,
        eventTimestamp: user.createdAt,
        email: user.email,
        phone: user.phone,
      })
      .catch(() => undefined);
  }

  /** Best-effort, fire-and-forget: attaches the now-known user to the anonymous Visit row logged
   * for this browser session, if any. Not awaited — a failed/slow link should never add latency
   * to the login response, and a missing sessionId (cookies blocked, very old client) just means
   * no attribution, not an error. */
  private linkVisitToUser(sessionId: string | undefined, userId: string): void {
    if (!sessionId) return;
    void this.analyticsService
      .linkVisitToUser(sessionId, userId)
      .catch((err: unknown) =>
        this.logger.warn(
          { err, sessionId, userId },
          'Failed to link visit to user',
        ),
      );
  }

  /** Best-effort, fire-and-forget: re-keys the now-known user's pre-signup anonymous
   * ListingView rows (see ListingsService.linkListingViewsToUser) onto their account. Not
   * awaited — same reasoning as linkVisitToUser above — and a missing viewerKey (storage
   * cleared, very old client) is just no history to recover, not an error. */
  private linkListingViewsToUser(viewerKey: string | undefined, userId: string): void {
    if (!viewerKey) return;
    void this.listingsService
      .linkListingViewsToUser(viewerKey, userId)
      .catch((err: unknown) =>
        this.logger.warn(
          { err, viewerKey, userId },
          'Failed to link listing views to user',
        ),
      );
  }

  /** Best-effort, fire-and-forget: attributes a brand-new signup to whoever shared the referral
   * link, if any — see ReferralsService.attributeSignupIfReferred. Not awaited, same reasoning as
   * linkVisitToUser/linkListingViewsToUser above, and only called for a new user (a returning
   * login's referralCode, if a stale link param somehow still carried one, is ignored). */
  private attributeReferralIfNew(
    isNewUser: boolean,
    referralCode: string | undefined,
    sessionId: string | undefined,
    viewerKey: string | undefined,
    userId: string,
  ): void {
    if (!isNewUser || !referralCode) return;
    void this.referralsService
      .attributeSignupIfReferred(userId, referralCode, sessionId, viewerKey)
      .catch((err: unknown) =>
        this.logger.warn(
          { err, referralCode, userId },
          'Failed to attribute referral signup',
        ),
      );
  }

  /** Best-effort, fire-and-forget: flags (never blocks) a brand-new signup whose phone/email
   * matches User.deletedPhoneHash/deletedEmailHash on some other, already-deleted account — a
   * free-listing-slot abuser deleting and re-registering looks identical to a real new user
   * everywhere else, since AccountDeletionService erases the identifiers themselves. Only a log
   * line today (shipped to Loki/Grafana like every other PinoLogger call here) — no admin UI or
   * auto-block yet; a human still has to go look. Not awaited, same reasoning as
   * linkVisitToUser/linkListingViewsToUser above. */
  private flagIfMatchesDeletedAccount(isNewUser: boolean, user: User): void {
    if (!isNewUser || (!user.phone && !user.email)) return;
    const phoneHash = user.phone ? hashIdentifier(user.phone, this.config) : undefined;
    const emailHash = user.email ? hashIdentifier(user.email, this.config) : undefined;
    void this.prisma.user
      .findFirst({
        where: {
          id: { not: user.id },
          deletedAt: { not: null },
          OR: [
            ...(phoneHash ? [{ deletedPhoneHash: phoneHash }] : []),
            ...(emailHash ? [{ deletedEmailHash: emailHash }] : []),
          ],
        },
        select: { id: true },
      })
      .then((match) => {
        if (match) {
          this.logger.warn(
            { userId: user.id, matchedDeletedUserId: match.id },
            'New signup matches a phone/email that previously belonged to a deleted account',
          );
        }
      })
      .catch((err: unknown) =>
        this.logger.warn({ err, userId: user.id }, 'Failed to check deleted-account fingerprint'),
      );
  }

  /** `sessionId` is the analytics session this login happened in (web's `bhavano_sid`, or the
   * mobile app's in-process id from SoftNavAppPageViews). Undefined when the client didn't send
   * one (cookies blocked, very old client). Recorded per login rather than only on the Visit row,
   * because a Visit holds one userId and a session can see several logins — see
   * LoginEvent.sessionId's own schema comment. */
  private recordLogin(
    userId: string,
    method: 'otp' | 'google' | 'apple',
    sessionId?: string,
  ): Promise<unknown> {
    // Alongside the DB row (used by the admin logins page), also emit a structured log line so
    // login shows up in the same Loki stream as everything else — bounding a user's session
    // together with the `logout` event below (see docs/plans/bff-loki-grafana-logging.md).
    this.logger.info({ event: 'login', userId, method, sessionId }, 'User logged in');
    return this.prisma.loginEvent.create({ data: { userId, method, sessionId } });
  }

  /** No token invalidation happens here — JWTs are stateless by design, so there's nothing
   * server-side to revoke. This exists purely so the BFF has *any* visibility
   * into logout at all, since it's otherwise a frontend-only NextAuth event the BFF never sees. */
  logout(userId: string): void {
    this.logger.info({ event: 'logout', userId }, 'User logged out');
  }

  /** Staff (an existing admin, or an address on ADMIN_EMAILS) can always sign in with Google, whatever the email-login setting: the admin app signs in that way, so
   * closing it for everyone would lock the team out of the tools needed to reopen it. */
  private isStaffEmail(email: string | null | undefined): boolean {
    return !!email && parseAllowlist(this.config.get<string>('ADMIN_EMAILS')).has(email);
  }

  /** The Google / Apple switch (Admin -> Settings -> Login methods). Staff always get through: the admin site signs in with Google. */
  private assertProviderOpen(settings: LoginSettingsDto, provider: 'google' | 'apple', isStaff: boolean): void {
    // The "off" mode is handled, with its own wording, by assertEmailLoginOpen.
    if (isStaff || settings.emailLogin === 'off') return;
    const open = provider === 'google' ? googleSignInOpen(settings) : appleSignInOpen(settings);
    if (!open) throw new ForbiddenException({ message: LOGIN_METHOD_DISABLED_MESSAGE, code: EMAIL_LOGIN_DISABLED_CODE });
  }

  /** Applies Admin -> Settings -> Login. `existing` is whether this sign-in lands on an account that already exists and `hasPhone` whether that account has a mobile number (the migration mode lets only the ones without one in). Phone OTP never comes through here. */
  private assertEmailLoginOpen(mode: EmailLoginMode, isStaff: boolean, existing: boolean, hasPhone = false): void {
    if (isStaff || mode === 'all') return;
    if (existing && (mode === 'existing_only' || (mode === 'existing_no_phone' && !hasPhone))) return;
    throw new ForbiddenException({ message: EMAIL_LOGIN_DISABLED_MESSAGE, code: EMAIL_LOGIN_DISABLED_CODE });
  }

  /** No admin signup/invite flow exists — a phone/email matching ADMIN_PHONES/ADMIN_EMAILS
   * gets promoted to admin automatically the moment they log in. */
  private async promoteToAdminIfAllowlisted(user: User): Promise<User> {
    if (user.role === 'admin') return user;

    const adminPhones = parseAllowlist(this.config.get<string>('ADMIN_PHONES'));
    const adminEmails = parseAllowlist(this.config.get<string>('ADMIN_EMAILS'));
    const isAllowlisted =
      (user.phone && adminPhones.has(user.phone)) ||
      (user.email && adminEmails.has(user.email));
    if (!isAllowlisted) return user;

    return this.prisma.user.update({
      where: { id: user.id },
      data: { role: 'admin' },
    });
  }

  private issueSession(user: User, isNewUser?: boolean): AuthSession {
    const secret = this.config.get<string>('AUTH_JWT_SECRET');
    const accessToken = jwt.sign(
      { sub: user.id, role: user.role },
      secret ?? 'dev-only-change-me',
      {
        expiresIn: user.role === 'admin' ? ADMIN_TOKEN_TTL : USER_TOKEN_TTL,
      },
    );
    return { user: toAuthUser(user), accessToken, isNewUser };
  }

  /** A fresh token for a still-valid one, re-read from the DB so a deleted account can't renew
   * and a role change or account merge takes effect. */
  async refresh(userId: string): Promise<AuthSession> {
    const activeId = await this.accountMerge.resolveActiveUserId(userId);
    const user = await this.prisma.user.findUnique({ where: { id: activeId } });
    if (!user || user.deletedAt) throw new UnauthorizedException('Session ended');
    return this.issueSession(user);
  }
}
