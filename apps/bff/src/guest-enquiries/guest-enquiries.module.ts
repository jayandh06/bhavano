import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { GuestEnquiriesController } from './guest-enquiries.controller';
import { GuestEnquiriesService } from './guest-enquiries.service';

@Module({
  imports: [NotificationsModule],
  controllers: [GuestEnquiriesController],
  providers: [GuestEnquiriesService],
})
export class GuestEnquiriesModule {}
