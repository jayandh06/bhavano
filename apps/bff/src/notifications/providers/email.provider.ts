import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import { PrismaService } from '../../prisma/prisma.service';
import { blocksAccountEmail } from '../email-bounces';

export interface EmailAttachment {
  filename: string;
  content: Buffer;
}

export interface SendEmailOptions {
  /** Where a reply should go, when that isn't the from-address — e.g. support tickets, so
   * support can just hit Reply and reach the reporter. */
  replyTo?: string;
  attachments?: EmailAttachment[];
  /** Branded HTML alternative, built by `renderEmail`. The `text` argument stays mandatory and
   * is sent alongside it: a message with no text/plain part scores worse with spam filters and
   * is unreadable in clients that prefer text, so HTML is an addition, never a replacement. */
  html?: string;
  /** Send even to an address that has bounced. For mail the person is waiting on right now (a
   * verification code): they may have just fixed their inbox, and a skipped send would leave them
   * stuck. Everything else — alerts, reminders, notices — skips a bounced address. */
  ignoreBounces?: boolean;
}

/**
 * Outbound email over Zoho Mail's SMTP.
 *
 * SMTP rather than a transactional email API because bhavano.com's mail already lives in Zoho —
 * the MX records and the `include:zohomail.com` SPF are in place, so sending through the same
 * provider needs no DNS changes and no second vendor.
 *
 * SMTP_PASS must be a Zoho **app-specific password** (Zoho Mail → Settings → Security → App
 * Passwords), not the account password: Zoho rejects the account password for SMTP whenever 2FA
 * is on.
 *
 * SMTP_HOST is configurable because Zoho's host is data-centre specific — `smtp.zoho.com` for
 * the global DC, `smtp.zoho.in` for India, `smtp.zoho.eu` for Europe. Using the wrong one fails
 * authentication with a misleading credentials error.
 *
 * Note Zoho Mail is a mailbox product, so its SMTP carries a daily send cap in the hundreds.
 * That comfortably covers support tickets and moderation notices; if saved-search alerts ever
 * grow into bulk volume, this wants moving to a transactional service (ZeptoMail is Zoho's).
 *
 * Bounces: SMTP accepts a message and any failure comes back later as a report in the sending
 * mailbox. EmailBounceJob reads those into SuppressionEntry, and `send` skips an address whose
 * latest bounce still applies (docs/plans/email-bounce-suppression.md). Repeatedly mailing a full
 * or non-existent inbox hurts bhavano.com's sender reputation for everyone else's mail.
 */
@Injectable()
export class EmailProvider {
  private readonly logger = new Logger(EmailProvider.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor(
    private readonly config: ConfigService,
    // Optional so the many unit tests that build this provider by hand keep working; in the app
    // PrismaModule is global, so it is always there.
    @Optional() private readonly prisma?: PrismaService,
  ) {
    const host = this.config.get<string>('SMTP_HOST');
    const user = this.config.get<string>('SMTP_USER');
    const pass = this.config.get<string>('SMTP_PASS');
    const port = Number(this.config.get<string>('SMTP_PORT') ?? 465);

    this.from =
      this.config.get<string>('SMTP_FROM') ?? 'Bhavano <support@bhavano.com>';

    this.transporter =
      host && user && pass
        ? createTransport({
            host,
            port,
            // 465 is implicit TLS; 587 upgrades via STARTTLS after connecting.
            secure: port === 465,
            auth: { user, pass },
          })
        : null;
  }

  /** Best-effort — notifications are a side effect of moderation actions, not the action
   * itself, so a missing/failed send is logged rather than thrown (unlike OTP delivery,
   * where the caller genuinely can't proceed without it).
   *
   * Returns whether the send actually happened, for the callers that need to record it
   * (support tickets persist the report first and flag whether support was notified) — existing
   * callers can keep ignoring the result. */
  async send(
    to: string,
    subject: string,
    text: string,
    options?: SendEmailOptions,
  ): Promise<boolean> {
    if (!this.transporter) {
      this.logger.warn(
        `SMTP is not configured (SMTP_HOST/SMTP_USER/SMTP_PASS) — skipping email to ${to}: "${subject}"`,
      );
      return false;
    }

    if (!options?.ignoreBounces && (await this.hasBounced(to))) {
      this.logger.log(
        `Skipping email to ${to} ("${subject}"): the address has bounced recently`,
      );
      return false;
    }

    try {
      await this.transporter.sendMail({
        from: this.from,
        to,
        subject,
        text,
        ...(options?.html && { html: options.html }),
        ...(options?.replyTo && { replyTo: options.replyTo }),
        ...(options?.attachments?.length && {
          attachments: options.attachments,
        }),
      });
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to send email to ${to}: ${error instanceof Error ? error.message : error}`,
      );
      return false;
    }
  }

  /** Fails open: if the lookup errors, the mail goes out as it did before this check existed. */
  private async hasBounced(to: string): Promise<boolean> {
    if (!this.prisma) return false;
    try {
      const entry = await this.prisma.suppressionEntry.findUnique({
        where: { value: to.trim().toLowerCase() },
        select: { reason: true, createdAt: true },
      });
      return !!entry && blocksAccountEmail(entry);
    } catch (error) {
      this.logger.warn(
        `Bounce check failed for ${to}, sending anyway: ${error instanceof Error ? error.message : error}`,
      );
      return false;
    }
  }
}
