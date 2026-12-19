import { Module } from '@nestjs/common';
import { AdsModule } from '../ads/ads.module';
import { CampaignAnalyticsController } from './campaign-analytics.controller';
import { CampaignAnalyticsService } from './campaign-analytics.service';

@Module({
  imports: [AdsModule],
  controllers: [CampaignAnalyticsController],
  providers: [CampaignAnalyticsService],
})
export class CampaignAnalyticsModule {}
