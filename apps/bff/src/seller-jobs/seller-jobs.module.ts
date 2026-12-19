import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { ListingExpiryReminderJob } from './listing-expiry-reminder.job';
import { ListingPostedReminderJob } from './listing-posted-reminder.job';
import { DailyActivityDigestJob } from './daily-activity-digest.job';
import { PendingCheckoutReminderJob } from './pending-checkout-reminder.job';

@Module({
  imports: [NotificationsModule],
  providers: [
    ListingExpiryReminderJob,
    ListingPostedReminderJob,
    DailyActivityDigestJob,
    PendingCheckoutReminderJob,
  ],
  // Staff can send the next reminder by hand from admin Listings.
  exports: [PendingCheckoutReminderJob],
})
export class SellerJobsModule {}
