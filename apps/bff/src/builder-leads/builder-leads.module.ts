import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminBuilderLeadsController, BuilderLeadsController } from './builder-leads.controller';
import { BuilderLeadsService } from './builder-leads.service';

@Module({
  imports: [NotificationsModule],
  controllers: [BuilderLeadsController, AdminBuilderLeadsController],
  providers: [BuilderLeadsService],
})
export class BuilderLeadsModule {}
