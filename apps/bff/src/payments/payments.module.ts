import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { BoostRotationService } from './boost-rotation.service';
import { AppStoreConnectClient } from './apple/app-store-connect.client';
import { ApplePricesController } from './apple/apple-prices.controller';
import { ApplePricesService } from './apple/apple-prices.service';
import { AppleIapService } from './apple/apple-iap.service';
import { GooglePlayReportingService } from './google-play/google-play-reporting.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdsModule } from '../ads/ads.module';
import { ListingsModule } from '../listings/listings.module';
import { PlansModule } from '../plans/plans.module';
import { ReferralsModule } from '../referrals/referrals.module';

@Module({
  imports: [NotificationsModule, AdsModule, ListingsModule, ReferralsModule, PlansModule],
  controllers: [PaymentsController, ApplePricesController],
  providers: [PaymentsService, BoostRotationService, AppleIapService, GooglePlayReportingService, AppStoreConnectClient, ApplePricesService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
