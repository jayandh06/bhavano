import { Body, Controller, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { CreateProjectEnquiryDto, SponsorEventDto } from './dto';
import { ProjectsService } from './projects.service';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  /** Open to logged-out visitors, so it is throttled and has a honeypot. The web server makes the call, so the limit is
   * shared by everyone, not per visitor. */
  @Post(':slug/enquiries')
  @HttpCode(201)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async enquire(@Param('slug') slug: string, @Body() dto: CreateProjectEnquiryDto): Promise<{ ok: true }> {
    if (dto.website) return { ok: true };
    return this.projects.enquire(slug, { name: dto.name, phone: dto.phone });
  }

  @Post(':slug/events')
  @HttpCode(204)
  async record(@Param('slug') slug: string, @Body() dto: SponsorEventDto): Promise<void> {
    await this.projects.record(slug, dto.placement, dto.type);
  }
}
