import {
  bounceKindFor,
  SPAM_COMPLAINT,
  type BounceKind,
  type ParsedBounce,
} from './email-bounces';

/** A failed recipient and when SES reported it: the shape EmailBounceJob.record stores. */
export interface SesBounce extends ParsedBounce {
  at: Date;
}

/** Failures that say nothing about the address. An auto-reply was delivered, and the rest are about that one message. */
const NOT_THE_RECIPIENT = [
  'AutoReply',
  'MessageTooLarge',
  'ContentRejected',
  'AttachmentRejected',
];

/**
 * Reads the bounce or complaint report SES publishes to SNS and returns the addresses to stop writing to, by the same
 * rules as the mailbox scan (email-bounces.ts). Anything else (deliveries, SES's own test message) returns nothing.
 *
 * SES has already retried a "Transient" failure and given up when it reports one, so it pauses mail like a full inbox.
 * A complaint (the person marked our mail as spam) stops mail for good: SES reviews an account at 1 in 1,000.
 */
export function parseSesNotification(
  message: string,
  ownDomain = 'bhavano.com',
): SesBounce[] {
  let body: any;
  try {
    body = JSON.parse(message);
  } catch {
    return [];
  }
  // `eventType` is the name configuration-set events use; identity notifications use `notificationType`.
  const type = body?.notificationType ?? body?.eventType;
  const report = type === 'Bounce' ? body.bounce : type === 'Complaint' ? body.complaint : null;
  if (!report) return [];
  const reported = new Date(report.timestamp);
  const at = Number.isNaN(reported.getTime()) ? new Date() : reported;

  const out: SesBounce[] = [];
  const add = (address: unknown, kind: BounceKind, code: string) => {
    if (typeof address !== 'string') return;
    // SES may give "Name <address>".
    const recipient = (/<([^<>]+)>\s*$/.exec(address)?.[1] ?? address)
      .trim()
      .toLowerCase();
    if (!recipient.includes('@') || recipient.endsWith(`@${ownDomain}`)) return;
    out.push({ recipient, kind, code, at });
  };

  if (type === 'Complaint') {
    if (report.complaintFeedbackType === 'not-spam') return [];
    for (const r of listOf(report.complainedRecipients))
      add(r?.emailAddress, 'permanent', SPAM_COMPLAINT);
    return out;
  }

  if (NOT_THE_RECIPIENT.includes(report.bounceSubType)) return [];
  for (const r of listOf(report.bouncedRecipients)) {
    const status = statusOf(r);
    const kind = bounceKindFor(report.bounceType === 'Permanent', status);
    if (kind)
      add(r?.emailAddress, kind, [status, report.bounceSubType].filter(Boolean).join(' '));
  }
  return out;
}

/** The enhanced status of a failed recipient. `status` is optional and is often a generic x.0.0 while the diagnostic text
 * names the real reason, which decides whether the failure was ours. */
function statusOf(
  r: { status?: unknown; diagnosticCode?: unknown } | null,
): string {
  const status = typeof r?.status === 'string' ? r.status : '';
  if (status && !/^[45]\.0\.0$/.test(status)) return status;
  const diagnostic =
    typeof r?.diagnosticCode === 'string' ? r.diagnosticCode : '';
  // The lookarounds keep an IP address in the text from being read as a status.
  return (
    /(?<![\d.])[45]\.\d{1,3}\.\d{1,3}(?!\.?\d)/.exec(diagnostic)?.[0] ?? status
  );
}

function listOf(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}
