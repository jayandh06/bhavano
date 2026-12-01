import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import type { AiGenerateUsageDto, AiWriterAvailabilityDto, GenerateListingCopyResult } from '@bhavano/types/listingCopyAssist';
import { AuthGuard } from '../auth/guards/auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { RequestUser } from '../auth/guards/auth.guard';
import { RateLimitGuard } from '../rate-limit/rate-limit.guard';
import { RateLimitAction } from '../rate-limit/rate-limit-kind.decorator';
import { AiService } from './ai.service';
import { GenerateListingCopyDto } from './dto/generate-listing-copy.dto';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('listing-copy')
  // AuthGuard, not OptionalAuthGuard: RateLimitGuard no-ops without a request.user.id, so an
  // anonymous caller would otherwise bypass rate limiting on a route with a real per-call cost.
  @UseGuards(AuthGuard, RateLimitGuard)
  @RateLimitAction('ai_generate')
  generateListingCopy(
    @Body() dto: GenerateListingCopyDto,
    @CurrentUser() user: RequestUser,
  ): Promise<GenerateListingCopyResult> {
    return this.aiService.generate(dto, user.id);
  }

  // Public: a seller fills the form before signing in, and the writer must not be offered if it cannot run.
  @Get('listing-copy/availability')
  getAvailability(): AiWriterAvailabilityDto {
    return { available: this.aiService.isAvailable() };
  }

  // No RateLimitGuard here — a read of the counter must never itself consume from it.
  @Get('listing-copy/usage')
  @UseGuards(AuthGuard)
  getUsage(@CurrentUser() user: RequestUser): Promise<AiGenerateUsageDto> {
    return this.aiService.getUsage(user.id);
  }
}
