import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OwnerAlertsModule } from '../owner-alerts/owner-alerts.module';
import { PushModule } from '../push/push.module';
import { CallbackRequestsController } from './callback-requests.controller';
import { CallbackRequestsService } from './callback-requests.service';

@Module({
  imports: [AuthModule, OwnerAlertsModule, PushModule],
  controllers: [CallbackRequestsController],
  providers: [CallbackRequestsService],
  exports: [CallbackRequestsService],
})
export class CallbackRequestsModule {}
