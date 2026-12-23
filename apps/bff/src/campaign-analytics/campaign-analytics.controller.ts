import { Controller, Get, Query, StreamableFile, UseGuards } from '@nestjs/common';
import type { CampaignAnalyticsDto } from '@bhavano/types/campaignAnalytics';
import type { ChannelsDto } from '@bhavano/types/channels';
import type { AdsAndSalesDto } from '@bhavano/types/adsAndSales';
import { AdminGuard } from '../auth/guards/auth.guard';
import { AdsAndSalesQueryDto } from './ads-and-sales.dto';
import { AdsAndSalesService } from './ads-and-sales.service';
import { CampaignAnalyticsQueryDto } from './campaign-analytics.dto';
import { ChannelsService } from './channels.service';
import { CampaignAnalyticsService } from './campaign-analytics.service';

/** Admin only: visits by campaign / ad group / ad / source / landing page, and what they did next. */
@Controller('admin/analytics')
@UseGuards(AdminGuard)
export class CampaignAnalyticsController {
  constructor(
    private readonly analytics: CampaignAnalyticsService,
    private readonly adsAndSales: AdsAndSalesService,
    private readonly channelsReport: ChannelsService,
  ) {}

  @Get('campaigns')
  campaigns(@Query() query: CampaignAnalyticsQueryDto): Promise<CampaignAnalyticsDto> {
    return this.analytics.report(query);
  }

  /** Visits, sign-ups, listings, payments and sales by channel (Google Ads, search, app, ...) over time. */
  @Get('channels')
  channels(@Query() query: AdsAndSalesQueryDto): Promise<ChannelsDto> {
    return this.channelsReport.report(query);
  }

  /** Google Ads spend and sales over time: by day, week or month, by weekday, by campaign and for the year. */
  @Get('ads-and-sales')
  spendAndSales(@Query() query: AdsAndSalesQueryDto): Promise<AdsAndSalesDto> {
    return this.adsAndSales.report(query);
  }

  /** The same figures as a CSV: one row per day and campaign. No personal details. */
  @Get('ads-and-sales/export')
  async exportSpendAndSales(@Query() query: AdsAndSalesQueryDto): Promise<StreamableFile> {
    const { filename, content } = await this.adsAndSales.csv(query);
    return new StreamableFile(Buffer.from(content, 'utf8'), { type: 'text/csv; charset=utf-8', disposition: `attachment; filename="${filename}"` });
  }
}
