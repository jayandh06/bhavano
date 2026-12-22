import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import type { CampaignAnalyticsDto } from '@bhavano/types/campaignAnalytics';
import type { AdsAndSalesDto } from '@bhavano/types/adsAndSales';
import { AdminGuard } from '../auth/guards/auth.guard';
import { AdsAndSalesQueryDto } from './ads-and-sales.dto';
import { AdsAndSalesService } from './ads-and-sales.service';
import { CampaignAnalyticsQueryDto } from './campaign-analytics.dto';
import { CampaignAnalyticsService } from './campaign-analytics.service';

/** Admin only: visits by campaign / ad group / ad / source / landing page, and what they did next. */
@Controller('admin/analytics')
@UseGuards(AdminGuard)
export class CampaignAnalyticsController {
  constructor(
    private readonly analytics: CampaignAnalyticsService,
    private readonly adsAndSales: AdsAndSalesService,
  ) {}

  @Get('campaigns')
  campaigns(@Query() query: CampaignAnalyticsQueryDto): Promise<CampaignAnalyticsDto> {
    return this.analytics.report(query);
  }

  /** Google Ads spend and sales over time: by day, week or month, by weekday, by campaign and for the year. */
  @Get('ads-and-sales')
  spendAndSales(@Query() query: AdsAndSalesQueryDto): Promise<AdsAndSalesDto> {
    return this.adsAndSales.report(query);
  }
}
