import { Body, Controller, Get, HttpCode, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { AdminBuilderLeadPage } from '@bhavano/types/builderLead';
import { AdminGuard } from '../auth/guards/auth.guard';
import { CreateBuilderLeadDto, ListBuilderLeadsDto } from './dto';
import { BuilderLeadsService } from './builder-leads.service';

@Controller('builder-leads')
export class BuilderLeadsController {
  constructor(private readonly leads: BuilderLeadsService) {}

  /** Open to logged-out visitors, so it is throttled and has a honeypot. The web server makes the call, so the limit is
   * shared by everyone, not per visitor. */
  @Post()
  @HttpCode(201)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async create(@Body() dto: CreateBuilderLeadDto): Promise<{ ok: true }> {
    if (dto.fax) return { ok: true };
    return this.leads.create(dto);
  }
}

@Controller('admin/builder-leads')
@UseGuards(AdminGuard)
export class AdminBuilderLeadsController {
  constructor(private readonly leads: BuilderLeadsService) {}

  @Get()
  list(@Query() query: ListBuilderLeadsDto): Promise<AdminBuilderLeadPage> {
    return this.leads.list(query);
  }
}
