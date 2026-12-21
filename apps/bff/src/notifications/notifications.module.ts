import { Module } from '@nestjs/common';
import { PushModule } from '../push/push.module';
import { NotificationsService } from './notifications.service';
import { EmailProvider } from './providers/email.provider';
import { EmailBounceJob } from './email-bounce.job';
import { Msg91Provider } from './providers/msg91.provider';
import { WhatsappProvider } from './providers/whatsapp.provider';
import { FacebookProvider } from './providers/facebook.provider';
import { SesWebhookController } from './ses-webhook.controller';
import { WhatsappWebhookController } from './whatsapp-webhook.controller';

@Module({
  imports: [PushModule],
  controllers: [WhatsappWebhookController, SesWebhookController],
  providers: [
    NotificationsService,
    EmailProvider,
    EmailBounceJob,
    Msg91Provider,
    WhatsappProvider,
    FacebookProvider,
  ],
  exports: [
    NotificationsService,
    Msg91Provider,
    EmailProvider,
    WhatsappProvider,
    FacebookProvider,
  ],
})
export class NotificationsModule {}
