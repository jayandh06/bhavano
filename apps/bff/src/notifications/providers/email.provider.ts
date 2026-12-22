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
  /** Mail to someone who never gave us their address (the claim-your-listing email to a scraped business). It goes through
   * the OUTREACH_SMTP_* account and is not sent without one: the providers account mail depends on forbid it, and a block
   * there stops verification codes and alerts for everyone. */
  outreach?: boolean;
}

/**
 * Outbound email over SMTP. The provider is whatever SMTP_* points at, so switching between Zoho Mail and Amazon SES is an
 * environment change (docs/plans/transactional-email-provider.md has the values, cut-over and rollback).
 *
 * - Zoho Mail (`smtp.zoho.com`, `.in` or `.eu` by data centre; the wrong one fails with a misleading credentials error).
 *   SMTP_PASS is an app-specific password, not the account's. It is a mailbox product whose policy excludes automated
 *   mail, and it blocked our address on 2026-12-21.
 * - Amazon SES (`email-smtp.<region>.amazonaws.com`). SMTP_USER/SMTP_PASS are SES SMTP credentials for that region.
 *
 * Replies go to the from-address (support@bhavano.com, whose inbox stays at Zoho whoever sends), or to SMTP_REPLY_TO if
 * set, unless the caller gives its own `replyTo`.
 *
 * Bounces: SMTP accepts a message and any failure is reported later, to the sending mailbox (read by EmailBounceJob) or,
 * for SES, to SesWebhookController. Both write SuppressionEntry, and `send` skips an address whose
 * latest bounce still applies (docs/plans/email-bounce-suppression.md). Repeatedly mailing a full
 * or non-existent inbox hurts bhavano.com's sender reputation for everyone else's mail.
 */
@Injectable()
export class EmailProvider {
  private readonly logger = new Logger(EmailProvider.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;
  private readonly replyTo: string | undefined;
  private readonly outreachTransporter: Transporter | null;
  private readonly outreachFrom: string | undefined;

  constructor(
    private readonly config: ConfigService,
    // Optional so the many unit tests that build this provider by hand keep working; in the app
    // PrismaModule is global, so it is always there.
    @Optional() private readonly prisma?: PrismaService,
  ) {
    // `||`, not `??`: docker compose passes an unset variable as an empty string.
    this.from =
      this.config.get<string>('SMTP_FROM') || 'Bhavano <support@bhavano.com>';
    this.replyTo = this.config.get<string>('SMTP_REPLY_TO') || undefined;
    this.transporter = this.transportFor('SMTP');
    this.outreachFrom =
      this.config.get<string>('OUTREACH_SMTP_FROM') || undefined;
    this.outreachTransporter = this.transportFor('OUTREACH_SMTP');
  }

  /** Whether mail sent with `outreach: true` has an account to go through. */
  get outreachConfigured(): boolean {
    return !!this.outreachTransporter && !!this.outreachFrom;
  }

  private transportFor(prefix: 'SMTP' | 'OUTREACH_SMTP'): Transporter | null {
    const host = this.config.get<string>(`${prefix}_HOST`);
    const user = this.config.get<string>(`${prefix}_USER`);
    const pass = this.config.get<string>(`${prefix}_PASS`);
    const port = Number(this.config.get<string>(`${prefix}_PORT`) || 465);
    if (!host || !user || !pass) return null;
    // 465 is TLS from the start; any other port upgrades with STARTTLS, and never sends the password without it.
    const secure = port === 465;
    return createTransport({
      host,
      port,
      secure,
      requireTLS: !secure,
      auth: { user, pass },
    });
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
    const outreach = options?.outreach === true;
    const transporter = outreach ? this.outreachTransporter : this.transporter;
    const from = outreach ? this.outreachFrom : this.from;
    if (!transporter || !from) {
      this.logger.warn(
        `${outreach ? 'Outreach SMTP is not configured (OUTREACH_SMTP_HOST/USER/PASS/FROM)' : 'SMTP is not configured (SMTP_HOST/SMTP_USER/SMTP_PASS)'} — skipping email to ${to}: "${subject}"`,
      );
      return false;
    }

    if (!options?.ignoreBounces && (await this.hasBounced(to))) {
      this.logger.log(
        `Skipping email to ${to} ("${subject}"): the address has bounced recently`,
      );
      return false;
    }

    const replyTo = options?.replyTo ?? (outreach ? undefined : this.replyTo);
    try {
      await transporter.sendMail({
        from,
        to,
        subject,
        text,
        ...(options?.html && { html: options.html }),
        ...(replyTo && { replyTo }),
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
