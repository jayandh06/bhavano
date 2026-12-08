import { Body, Controller, HttpCode, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { ImpersonationExchangeResponse } from '@bhavano/types';
import { extractUser } from '../auth/guards/auth.guard';
import { ExchangeImpersonationDto } from './dto/impersonation.dto';
import { ImpersonationService } from './impersonation.service';

/** The viewer's side of "View as user". The admin side lives on AdminController. See
 * docs/plans/admin-view-as-user.md. */
@Controller('auth/impersonation')
export class ImpersonationController {
  constructor(
    private readonly impersonation: ImpersonationService,
    private readonly config: ConfigService,
  ) {}

  /** No auth: the one-time code is the credential. Throttled so codes can't be guessed. */
  @Post('exchange')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  exchange(@Body() dto: ExchangeImpersonationDto): Promise<ImpersonationExchangeResponse> {
    return this.impersonation.exchange(dto.code);
  }

  /** "End" in the banner. The one write a viewing token may make, so it reads the token itself
   * instead of going through AuthGuard (which refuses every write from one). */
  @Post('end')
  @HttpCode(200)
  async end(@Req() request: { headers: Record<string, string | string[] | undefined> }): Promise<{ success: true }> {
    const user = extractUser(request, this.config.get<string>('AUTH_JWT_SECRET') ?? 'dev-only-change-me');
    if (!user?.impersonationSessionId) throw new UnauthorizedException('Not a view-as-user session');
    await this.impersonation.end(user.impersonationSessionId, 'viewer');
    return { success: true };
  }
}
