import { Body, Controller, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { ConfirmGuestEnquiryDto, CreateGuestEnquiryDto } from './dto';
import { GuestEnquiriesService } from './guest-enquiries.service';

/** Open to logged-out visitors. The web server makes the calls, so these limits are shared by everyone; the per-address and
 * per-code limits are in the service. */
@Controller('guest-enquiries')
@UseGuards(ThrottlerGuard)
export class GuestEnquiriesController {
  constructor(private readonly enquiries: GuestEnquiriesService) {}

  @Post()
  @HttpCode(201)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async create(@Body() dto: CreateGuestEnquiryDto): Promise<{ id: string }> {
    if (dto.fax) return { id: 'discarded' };
    return this.enquiries.create(dto);
  }

  @Post(':id/confirm')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  confirm(@Param('id') id: string, @Body() dto: ConfirmGuestEnquiryDto): Promise<{ delivered: true }> {
    return this.enquiries.confirm(id, dto.code);
  }
}
