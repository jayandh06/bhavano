import {
  Controller,
  ForbiddenException,
  HttpCode,
  Logger,
  Post,
  Req,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request } from 'express';
import { EmailBounceJob } from './email-bounce.job';
import { parseSesNotification } from './ses-bounces';
import { isSignedBySns, isSnsUrl, parseSnsMessage } from './sns-message';

const FETCH_TIMEOUT_MS = 10_000;

/** SNS posts JSON labelled `text/plain`, which Nest does not parse. Only requests carrying SNS's own header are read as
 * text, so no other route's body changes. SNS messages are at most 256 KB. */
export function useSnsBodyParser(app: NestExpressApplication): void {
  app.useBodyParser('text', {
    type: (req) => 'x-amz-sns-message-type' in req.headers,
    limit: '300kb',
  });
}

/**
 * Bounce and complaint reports from Amazon SES, through an SNS topic (docs/plans/transactional-email-provider.md).
 * Recorded the same way as the mailbox scan's, so EmailProvider stops writing to those addresses.
 *
 * Public, but every message must be signed by SNS and come from a topic listed in SES_SNS_TOPIC_ARNS (comma-separated;
 * unset rejects everything). The signature alone is not enough: anyone with an AWS account can have SNS sign theirs.
 * Subscribing this URL to a listed topic confirms itself.
 */
@Controller('webhooks')
export class SesWebhookController {
  private readonly logger = new Logger(SesWebhookController.name);
  private readonly certs = new Map<string, string>();

  constructor(
    private readonly config: ConfigService,
    private readonly bounces: EmailBounceJob,
  ) {}

  @Post('ses')
  @HttpCode(200)
  async handle(
    @Req() req: Request,
  ): Promise<{ received: true }> {
    const message = parseSnsMessage(req.body);
    const topics = (this.config.get<string>('SES_SNS_TOPIC_ARNS') ?? '')
      .split(',')
      .map((arn) => arn.trim())
      .filter(Boolean);
    if (
      !message ||
      !topics.includes(message.TopicArn) ||
      !(await isSignedBySns(message, (url) => this.loadCert(url)))
    )
      throw new ForbiddenException();

    if (message.Type === 'SubscriptionConfirmation') {
      if (!isSnsUrl(message.SubscribeURL)) throw new ForbiddenException();
      await this.fetchText(message.SubscribeURL);
      this.logger.log(`Confirmed the SNS subscription to ${message.TopicArn}`);
    } else if (message.Type === 'Notification') {
      const found = parseSesNotification(message.Message);
      const changed = await this.bounces.record(found);
      this.logger.log(
        `SES report ${message.MessageId}: ${found.length} failed recipient(s), ${changed} row(s) changed`,
      );
    }
    return { received: true };
  }

  private async loadCert(url: string): Promise<string> {
    const known = this.certs.get(url);
    if (known) return known;
    const pem = await this.fetchText(url);
    // Amazon changes the certificate about once a year; starting over keeps this from growing.
    if (this.certs.size >= 10) this.certs.clear();
    this.certs.set(url, pem);
    return pem;
  }

  private async fetchText(url: string): Promise<string> {
    const res = await fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`SNS answered ${res.status}`);
    return res.text();
  }
}
