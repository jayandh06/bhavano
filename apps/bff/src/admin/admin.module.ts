import { CallbackRequestsModule } from '../callback-requests/callback-requests.module';
import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { BoostNudgeJob } from './boost-nudge.job';
import { BoostFollowupJob } from './boost-followup.job';
import { FeaturedExpiryReminderJob } from './featured-expiry-reminder.job';
import { PostFeedbackRequestJob } from './post-feedback-request.job';
import { ListingsModule } from '../listings/listings.module';
import { MessagingModule } from '../messaging/messaging.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RateLimitModule } from '../rate-limit/rate-limit.module';
import { OutreachModule } from '../outreach/outreach.module';
import { ContactRevealModule } from '../contact-reveal/contact-reveal.module';
import { UsersModule } from '../users/users.module';
import { SavedSearchesModule } from '../saved-searches/saved-searches.module';
import { PlansModule } from '../plans/plans.module';
import { PushModule } from '../push/push.module';
import { ReferralsModule } from '../referrals/referrals.module';
import { PaymentsModule } from '../payments/payments.module';
import { SellerJobsModule } from '../seller-jobs/seller-jobs.module';

@Module({
  imports: [
    ListingsModule,
    MessagingModule,
    NotificationsModule,
    RateLimitModule,
    OutreachModule,
    ContactRevealModule,
    UsersModule,
    PlansModule,
    SavedSearchesModule,
    PushModule,
    ReferralsModule,
    PaymentsModule,
    SellerJobsModule,
    CallbackRequestsModule,
  ],
  controllers: [AdminController],
  providers: [AdminService, BoostNudgeJob, BoostFollowupJob, FeaturedExpiryReminderJob, PostFeedbackRequestJob],
})
export class AdminModule {}
