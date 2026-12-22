import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { ImapFlow } from 'imapflow';
import { PrismaService } from '../prisma/prisma.service';
import {
  bounceKindOf,
  bounceReason,
  decodedMessageText,
  parseBounce,
  type ParsedBounce,
} from './email-bounces';

/** The first scan after a start looks back this far so earlier bounces are picked up too; later
 * scans only need the last few days (the job is hourly, so this is plenty of overlap). */
const FIRST_SCAN_DAYS = 30;
const LATER_SCAN_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/** ImapFlow's message is a bare "Command failed"; the server's own reason (e.g. Zoho's "enable IMAP
 * for your account") is in `responseText`, and a rejected login sets `authenticationFailed`. */
export function describeImapError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const e = error as Error & {
    responseText?: string;
    authenticationFailed?: boolean;
    code?: string;
  };
  return [
    e.message,
    e.authenticationFailed && 'login rejected',
    e.code,
    e.responseText,
  ]
    .filter(Boolean)
    .join(' — ');
}

interface Mailbox {
  host: string;
  port: number;
  user: string;
  pass: string;
}

export interface ScannedBounce extends ParsedBounce {
  /** When the report arrived; a temporary block runs from here. */
  at: Date;
}

/**
 * Reads bounce reports (from mailer-daemon) in the mailbox EmailProvider sends from and records the
 * failed recipients in SuppressionEntry, so EmailProvider stops writing to them —
 * docs/plans/email-bounce-suppression.md.
 *
 * Read-only: the mailbox is opened read-only, so nothing is marked read, moved or deleted. Each
 * scan is idempotent (an upsert per address), which is why it can simply re-read the last few days.
 *
 * Connects with IMAP_HOST / IMAP_USER / IMAP_PASS. While SMTP_HOST is a Zoho mailbox they default to the SMTP settings
 * with `smtp.` swapped for `imap.` — a Zoho app password works for both, as long as IMAP access is on for the
 * mailbox (Zoho Mail → Settings → Mail Accounts → IMAP). A sending service (SES) has no mailbox, so there they must be
 * set for this to keep reading the support inbox: mail sent by hand still bounces to it. The OUTREACH_SMTP_* mailbox is
 * scanned too when it is a Zoho one of its own. Off with EMAIL_BOUNCE_SCAN_ENABLED=false.
 * A failed connection is logged and the next hour tries again; sending never depends on this.
 */
@Injectable()
export class EmailBounceJob {
  private readonly logger = new Logger(EmailBounceJob.name);
  private running = false;
  private warnedUnset = false;
  /** Mailboxes read successfully since the start; the rest still need the long first look back. */
  private readonly scanned = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  @Cron('17 * * * *')
  async run(): Promise<void> {
    if (this.config.get<string>('EMAIL_BOUNCE_SCAN_ENABLED') === 'false')
      return;
    if (this.running) return;
    const mailboxes = this.mailboxes();
    if (mailboxes.length === 0) {
      if (!this.warnedUnset)
        this.logger.warn(
          'Bounce scan skipped: no mailbox to read (set IMAP_HOST, IMAP_USER and IMAP_PASS)',
        );
      this.warnedUnset = true;
      return;
    }
    this.running = true;
    try {
      for (const mailbox of mailboxes) await this.scan(mailbox);
    } finally {
      this.running = false;
    }
  }

  private async scan(settings: Mailbox): Promise<void> {
    const key = `${settings.user}@${settings.host}`;
    try {
      const days = this.scanned.has(key) ? LATER_SCAN_DAYS : FIRST_SCAN_DAYS;
      const { reports, bounces } = await this.readBounces(
        settings,
        new Date(Date.now() - days * DAY_MS),
      );
      const changed = await this.record(bounces);
      this.scanned.add(key);
      // One line per run, so a quiet scan is distinguishable from one that never ran.
      this.logger.log(
        `Bounce scan of ${settings.user} on ${settings.host} (last ${days} days): ${reports} report(s), ${bounces.length} failed recipient(s), ${changed} row(s) changed`,
      );
    } catch (error) {
      this.logger.warn(
        `Bounce scan failed (will retry next hour): ${describeImapError(error)}`,
      );
    }
  }

  private mailboxes(): Mailbox[] {
    const get = (key: string) => this.config.get<string>(key) || '';
    const zohoImapHost = (smtpHost: string) =>
      /^smtp\.zoho\./.test(smtpHost)
        ? smtpHost.replace(/^smtp\./, 'imap.')
        : '';

    // SMTP credentials only open a mailbox when the SMTP host is one.
    const own = zohoImapHost(get('SMTP_HOST'));
    const found: Mailbox[] = [
      {
        host: get('IMAP_HOST') || own,
        port: Number(get('IMAP_PORT') || 993),
        user: get('IMAP_USER') || (own && get('SMTP_USER')),
        pass: get('IMAP_PASS') || (own && get('SMTP_PASS')),
      },
      {
        host: zohoImapHost(get('OUTREACH_SMTP_HOST')),
        port: 993,
        user: get('OUTREACH_SMTP_USER'),
        pass: get('OUTREACH_SMTP_PASS'),
      },
    ].filter((m) => m.host && m.user && m.pass);
    return found.filter(
      (m, i) => found.findIndex((o) => o.user === m.user) === i,
    );
  }

  private async readBounces(
    settings: Mailbox,
    since: Date,
  ): Promise<{ reports: number; bounces: ScannedBounce[] }> {
    const client = new ImapFlow({
      host: settings.host,
      port: settings.port,
      secure: true,
      auth: { user: settings.user, pass: settings.pass },
      logger: false,
    });
    // ImapFlow also emits a dropped connection as an 'error' event, and Node ends the whole process on one nobody listens
    // for: the API went down when Zoho hung up during login (2026-12-12). The call in progress rejects too, so `run` still
    // reports the failed scan.
    client.on('error', (error: unknown) => {
      this.logger.debug(`Bounce scan connection error: ${describeImapError(error)}`);
    });
    await client.connect();
    const found: ScannedBounce[] = [];
    let reports = 0;
    try {
      const lock = await client.getMailboxLock('INBOX', { readOnly: true });
      try {
        for await (const msg of client.fetch(
          { from: 'mailer-daemon', since },
          { source: true, internalDate: true },
        )) {
          if (!msg.source) continue;
          reports++;
          const at = msg.internalDate ? new Date(msg.internalDate) : new Date();
          const text = decodedMessageText(msg.source.toString('utf8'));
          for (const bounce of parseBounce(text)) found.push({ ...bounce, at });
        }
      } finally {
        lock.release();
      }
    } finally {
      await client.logout().catch(() => undefined);
    }
    return { reports, bounces: found };
  }

  /**
   * Stores bounces, one row per address. A permanent bounce always wins. A temporary one moves the
   * row's `createdAt` forward to the latest bounce (that is where its 30 days count from), but never
   * replaces a permanent row, and never touches a row that is not a bounce (an outreach opt-out or
   * DND block stays as it is — it already stops outreach, and account mail ignores it).
   * Returns how many rows were created or changed. Exposed for tests.
   */
  async record(bounces: ScannedBounce[]): Promise<number> {
    // Collapse to the strongest, then latest, bounce per address.
    const best = new Map<string, ScannedBounce>();
    for (const b of bounces) {
      const prev = best.get(b.recipient);
      if (
        !prev ||
        (b.kind === 'permanent' && prev.kind === 'temporary') ||
        (b.kind === prev.kind && b.at > prev.at)
      ) {
        best.set(b.recipient, b);
      }
    }
    if (best.size === 0) return 0;

    const existing = new Map(
      (
        await this.prisma.suppressionEntry.findMany({
          where: { value: { in: [...best.keys()] } },
          select: { value: true, reason: true, createdAt: true },
        })
      ).map((e) => [e.value, e]),
    );

    let changed = 0;
    for (const b of best.values()) {
      const row = existing.get(b.recipient);
      const reason = bounceReason(b);
      if (!row) {
        await this.prisma.suppressionEntry.create({
          data: {
            value: b.recipient,
            channel: 'email',
            reason,
            createdAt: b.at,
          },
        });
        changed++;
        continue;
      }
      const kind = bounceKindOf(row.reason);
      if (kind === null || kind === 'permanent') continue;
      if (b.kind === 'permanent' || b.at > row.createdAt) {
        await this.prisma.suppressionEntry.update({
          where: { value: b.recipient },
          data: {
            reason,
            createdAt: b.kind === 'permanent' ? row.createdAt : b.at,
          },
        });
        changed++;
      }
    }
    return changed;
  }
}
