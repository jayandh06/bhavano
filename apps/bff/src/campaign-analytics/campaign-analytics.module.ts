import { Module } from '@nestjs/common';
import { AdsModule } from '../ads/ads.module';
import { AdsAndSalesService } from './ads-and-sales.service';
import { CampaignAnalyticsController } from './campaign-analytics.controller';
import { CampaignAnalyticsService } from './campaign-analytics.service';

@Module({
  imports: [AdsModule],
  controllers: [CampaignAnalyticsController],
  providers: [CampaignAnalyticsService, AdsAndSalesService],
})
export class CampaignAnalyticsModule {}
