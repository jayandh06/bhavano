import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { ListingExpiryReminderJob } from './listing-expiry-reminder.job';
import { ListingPostedReminderJob } from './listing-posted-reminder.job';
import { DailyActivityDigestJob } from './daily-activity-digest.job';
import { PendingCheckoutReminderJob } from './pending-checkout-reminder.job';
import { UnpaidAdAutoReleaseJob } from './unpaid-ad-auto-release.job';
import { UnpaidAdReleaseSettingsService } from './unpaid-ad-release-settings.service';
import { ListingsModule } from '../listings/listings.module';

@Module({
  imports: [NotificationsModule, ListingsModule],
  providers: [
    ListingExpiryReminderJob,
    ListingPostedReminderJob,
    DailyActivityDigestJob,
    PendingCheckoutReminderJob,
    UnpaidAdAutoReleaseJob,
    UnpaidAdReleaseSettingsService,
  ],
  // Staff can send the next reminder by hand from admin Listings.
  exports: [PendingCheckoutReminderJob, UnpaidAdReleaseSettingsService],
})
export class SellerJobsModule {}
