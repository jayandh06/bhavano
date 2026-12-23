import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { CallbackRequestCreatedDto, CallbackRequestDto, CallbackRequestSettingsDto } from '@bhavano/types/callbackRequest';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthGuard, OptionalAuthGuard, type RequestUser } from '../auth/guards/auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { getCallbackRequestSettings } from './callback-request-settings';
import { CallbackRequestsService } from './callback-requests.service';
import { ConfirmCallbackRequestDto, CreateCallbackRequestDto } from './dto';

/** Asking is open to logged-out visitors. The per-number limits are in the service. */
@Controller('callback-requests')
export class CallbackRequestsController {
  constructor(
    private readonly callbacks: CallbackRequestsService,
    private readonly prisma: PrismaService,
  ) {}

  /** Public: which kinds of ad show the button. */
  @Get('settings')
  settings(): Promise<CallbackRequestSettingsDto> {
    return getCallbackRequestSettings(this.prisma);
  }

  @Post()
  @HttpCode(201)
  @UseGuards(ThrottlerGuard, OptionalAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async create(@Body() dto: CreateCallbackRequestDto, @CurrentUser() user?: RequestUser): Promise<CallbackRequestCreatedDto> {
    if (dto.fax) return { id: 'discarded', confirmed: false };
    return this.callbacks.create(dto, user?.id);
  }

  @Post(':id/confirm')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  confirm(@Param('id') id: string, @Body() dto: ConfirmCallbackRequestDto): Promise<{ confirmed: true }> {
    return this.callbacks.confirm(id, dto.code);
  }

  /** Owner only. Reading them is what marks them opened, except while staff view the site as the owner. */
  @Get('listing/:listingId')
  @UseGuards(AuthGuard)
  list(@Param('listingId') listingId: string, @CurrentUser() user: RequestUser): Promise<CallbackRequestDto[]> {
    return this.callbacks.listForOwner(listingId, user.id, !user.impersonatedBy);
  }

  @Post(':id/contacted')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  contacted(@Param('id') id: string, @CurrentUser() user: RequestUser): Promise<void> {
    return this.callbacks.markContacted(id, user.id);
  }
}
