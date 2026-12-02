import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  NotFoundException,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { AuthSession, LinkIdentifierResult } from '@bhavano/types';
import { AuthGuard } from './guards/auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import type { RequestUser } from './guards/auth.guard';
import { AuthService } from './auth.service';
import { getLoginSettings } from './login-settings';
import { PrismaService } from '../prisma/prisma.service';
import { appleSignInOpen, googleSignInOpen, publicEmailLoginMode, type LoginMethodsDto } from '@bhavano/types/loginSettings';
import { SendOtpDto, type OtpChannel } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import { AppleLoginDto } from './dto/apple-login.dto';
import { DevLoginDto } from './dto/dev-login.dto';
import { parseTrackingAuthorized } from '../ads/tracking-authorized';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('otp/send')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async sendOtp(@Body() dto: SendOtpDto): Promise<{ success: true; channel: OtpChannel }> {
    const channel = await this.authService.sendOtp(dto.phone, dto.channel);
    return { success: true, channel };
  }

  @Post('otp/verify')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  verifyOtp(
    @Body() dto: VerifyOtpDto,
    @Headers('x-tracking-authorized') trackingAuthorizedHeader?: string,
  ): Promise<AuthSession> {
    return this.authService.verifyOtp(dto.phone, dto.code, {
      source: dto.acquisitionSource,
      medium: dto.acquisitionMedium,
      campaign: dto.acquisitionCampaign,
      gclid: dto.acquisitionGclid,
      fbclid: dto.acquisitionFbclid,
      fbp: dto.acquisitionFbp,
      campaignId: dto.acquisitionCampaignId,
      adGroupId: dto.acquisitionAdGroupId,
      adId: dto.acquisitionAdId,
      sessionId: dto.sessionId,
      viewerKey: dto.viewerKey,
      referralCode: dto.referralCode,
      trackingAuthorized: parseTrackingAuthorized(trackingAuthorizedHeader),
    });
  }

  /** What the login screens may offer right now (Admin -> Settings -> Login). Public: only which ways of signing in are open. `google` / `apple` are what is
   * really open (a switch and the mode together); `emailLogin` reads "off" once neither is, which is all that apps from before the switches look at. */
  @Get('login-methods')
  async loginMethods(): Promise<LoginMethodsDto> {
    const settings = await getLoginSettings(this.prisma);
    return {
      emailLogin: publicEmailLoginMode(settings),
      phoneRequirement: settings.phoneRequirement,
      google: googleSignInOpen(settings),
      apple: appleSignInOpen(settings),
      whatsappCode: settings.whatsappCode,
      smsCode: settings.smsCode,
      phoneCodeChannels: this.authService.phoneCodeChannels(settings),
    };
  }

  @Post('google')
  @HttpCode(200)
  loginWithGoogle(
    @Body() dto: GoogleLoginDto,
    @Headers('x-tracking-authorized') trackingAuthorizedHeader?: string,
  ): Promise<AuthSession> {
    return this.authService.loginWithGoogle(dto.idToken, {
      source: dto.acquisitionSource,
      medium: dto.acquisitionMedium,
      campaign: dto.acquisitionCampaign,
      gclid: dto.acquisitionGclid,
      fbclid: dto.acquisitionFbclid,
      fbp: dto.acquisitionFbp,
      campaignId: dto.acquisitionCampaignId,
      adGroupId: dto.acquisitionAdGroupId,
      adId: dto.acquisitionAdId,
      sessionId: dto.sessionId,
      viewerKey: dto.viewerKey,
      referralCode: dto.referralCode,
      trackingAuthorized: parseTrackingAuthorized(trackingAuthorizedHeader),
    });
  }

  @Post('apple')
  @HttpCode(200)
  loginWithApple(
    @Body() dto: AppleLoginDto,
    @Headers('x-tracking-authorized') trackingAuthorizedHeader?: string,
  ): Promise<AuthSession> {
    return this.authService.loginWithApple(dto.identityToken, dto.fullName, {
      source: dto.acquisitionSource,
      medium: dto.acquisitionMedium,
      campaign: dto.acquisitionCampaign,
      gclid: dto.acquisitionGclid,
      fbclid: dto.acquisitionFbclid,
      fbp: dto.acquisitionFbp,
      campaignId: dto.acquisitionCampaignId,
      adGroupId: dto.acquisitionAdGroupId,
      adId: dto.acquisitionAdId,
      sessionId: dto.sessionId,
      viewerKey: dto.viewerKey,
      referralCode: dto.referralCode,
      trackingAuthorized: parseTrackingAuthorized(trackingAuthorizedHeader),
    });
  }

  /** Test-only: mints a real session for an existing (seeded) user without going through OTP
   * or Google — used by the web app's Playwright smoke suite (see docs/plans/web-smoke-tests.md).
   * Double-gated so it can never be reachable outside a local/test run, even on a misconfigured
   * non-prod deploy. */
  @Post('dev-login')
  @HttpCode(200)
  devLogin(@Body() dto: DevLoginDto): Promise<AuthSession> {
    if (
      process.env.NODE_ENV === 'production' ||
      process.env.ALLOW_DEV_LOGIN !== 'true'
    ) {
      throw new NotFoundException();
    }
    return this.authService.devLogin(dto.phone);
  }

  @Post('otp/link')
  @HttpCode(200)
  @UseGuards(AuthGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  linkPhone(
    @Body() dto: VerifyOtpDto,
    @CurrentUser() user: RequestUser,
  ): Promise<LinkIdentifierResult> {
    return this.authService.linkPhone(user.id, dto.phone, dto.code);
  }

  /** Renews a still-valid session; clients call it once their token is a day old. */
  @Post('refresh')
  @HttpCode(200)
  @UseGuards(AuthGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  refresh(@CurrentUser() user: RequestUser): Promise<AuthSession> {
    return this.authService.refresh(user.id);
  }

  /** No server-side session to end (JWTs are stateless/short-lived) — this exists purely to give
   * the BFF a logout signal to log, since apps/web|admin's own signOutAction otherwise clears the
   * NextAuth cookie without ever calling the BFF. See docs/plans/bff-loki-grafana-logging.md. */
  @Post('logout')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  logout(@CurrentUser() user: RequestUser): { success: true } {
    this.authService.logout(user.id);
    return { success: true };
  }
}
