/**
 * Email bounce handling — see docs/plans/email-bounce-suppression.md.
 *
 * Mail sent from a mailbox (Zoho SMTP) has no delivery webhook: a bounce comes back later as a
 * delivery status notification (DSN) from mailer-daemon in that mailbox. The bounce scan job reads
 * those and `parseBounce` turns each into recipients. Amazon SES posts its reports to us instead
 * (ses-webhook.controller.ts), judged by the same `bounceKindFor`. Either way the result is kept in
 * the existing `SuppressionEntry` table so EmailProvider stops writing to an address that cannot
 * receive mail.
 *
 * Pure functions only, so the parsing and the expiry rule are tested without IMAP or a database.
 */

/** Every bounce row's `reason` starts with this, which keeps them apart from outreach opt-outs and
 * DND blocks in the same table. Only these rows stop account emails: an outreach opt-out is about
 * cold messages, not the alerts a registered user asked for. */
export const BOUNCE_REASON_PREFIX = 'email bounce:';

/** A temporary failure (most often a full inbox) stops sends for this long, counted from the bounce,
 * then the address is tried again. A permanent failure (no such mailbox, no mail server) does not
 * expire; verifying the address again in the app clears either. */
export const TEMPORARY_BOUNCE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Failures caused by our own sending address (RFC 3463 X.1.7 and X.1.8, bad or blocked sender). They say nothing about
 * the recipient, so they are not recorded: Zoho reports "554 5.1.8 Sender Address Blocked" for good addresses while it
 * holds our account, and recording those stopped mail to real customers for good (2026-12-21). */
const SENDER_FAULT = /^5\.1\.[78]$/;

/** Policy refusals (X.7.x), e.g. a malformed From header or a poor sender reputation. The address itself may be fine, so
 * these pause mail like a full inbox does instead of stopping it for good. */
const POLICY_REFUSAL = /^5\.7\.[0-9]+$/;

export type BounceKind = 'permanent' | 'temporary';

/** The `code` of a bounce row that is really a spam complaint (the person marked our mail as spam). */
export const SPAM_COMPLAINT = 'spam complaint';

export interface ParsedBounce {
  recipient: string;
  kind: BounceKind;
  /** The SMTP status as the report gives it, e.g. "452 4.2.2" or "550 5.1.1" — for the reason text. */
  code: string;
}

/** How long a failure stops mail to the recipient, given its enhanced status (e.g. "5.1.1") if there is one, or null when
 * the failure was ours and says nothing about them. */
export function bounceKindFor(
  permanent: boolean,
  enhanced?: string,
): BounceKind | null {
  if (enhanced && SENDER_FAULT.test(enhanced)) return null;
  return permanent && !(enhanced && POLICY_REFUSAL.test(enhanced))
    ? 'permanent'
    : 'temporary';
}

/**
 * Reads a DSN and returns the recipients it reports as finally failed.
 *
 * Per recipient block, `Action: failed` is what counts. `delayed` is only a warning — Zoho keeps
 * retrying for days and sends a final `failed` report if it gives up — so it is skipped. The class
 * comes from the first digit of `Status` (Zoho writes "452" rather than RFC 3464's "4.2.2") or,
 * failing that, the `Diagnostic-Code`, except for failures that are not the recipient's (see
 * SENDER_FAULT and POLICY_REFUSAL). Addresses on `ownDomain` are ignored: a bounce never stops
 * mail to ourselves.
 */
export function parseBounce(
  raw: string,
  ownDomain = 'bhavano.com',
): ParsedBounce[] {
  const text = raw.replace(/\r\n/g, '\n');
  const out = new Map<string, ParsedBounce>();
  // One block per Final-Recipient; each runs until the next Final-Recipient or the end.
  const starts = [
    ...text.matchAll(/^Final-Recipient:\s*rfc822;\s*<?([^\s>]+)>?\s*$/gim),
  ];
  starts.forEach((m, i) => {
    const recipient = m[1].trim().toLowerCase();
    if (!recipient.includes('@') || recipient.endsWith(`@${ownDomain}`)) return;
    const block = text.slice(m.index, starts[i + 1]?.index ?? text.length);
    const action = /^Action:\s*(\w+)/im.exec(block)?.[1]?.toLowerCase();
    if (action !== 'failed') return;
    const status = /^Status:\s*([0-9][0-9.]*)/im.exec(block)?.[1] ?? '';
    const diagnostic =
      /^Diagnostic-Code:\s*(?:smtp;\s*)?([0-9][0-9.]*(?:[ -]+[0-9]\.[0-9]+\.[0-9]+)?)/im.exec(
        block,
      )?.[1] ?? '';
    const first = (status || diagnostic).charAt(0);
    if (first !== '4' && first !== '5') return;
    const enhanced = /\b([45]\.[0-9]{1,3}\.[0-9]{1,3})\b/.exec(
      `${status} ${diagnostic}`,
    )?.[1];
    const basic =
      /^([45][0-9]{2})$/.exec(status)?.[1] ??
      /^([45][0-9]{2})\b/.exec(diagnostic)?.[1];
    const code =
      [basic, enhanced].filter(Boolean).join(' ') || status || diagnostic;
    const kind = bounceKindFor(first === '5', enhanced);
    if (!kind) return;
    const prev = out.get(recipient);
    // A permanent failure for the same address outranks a temporary one in the same report.
    if (!prev || (prev.kind === 'temporary' && kind === 'permanent'))
      out.set(recipient, { recipient, kind, code });
  });
  return [...out.values()];
}

/**
 * Returns the raw message with every base64 or quoted-printable MIME part appended in decoded form,
 * so `parseBounce` finds the report fields whichever transfer encoding the sender chose. Plain
 * parts are already readable in the raw text, and duplicates collapse in `parseBounce`.
 */
export function decodedMessageText(raw: string): string {
  const text = raw.replace(/\r\n/g, '\n');
  const decoded: string[] = [];
  // A part's headers end at the first blank line; its body runs to the next MIME boundary line.
  const part =
    /^Content-Transfer-Encoding:\s*(base64|quoted-printable)\s*$[\s\S]*?\n\n([\s\S]*?)(?=^--|$(?![\s\S]))/gim;
  for (const m of text.matchAll(part)) {
    const body = m[2];
    try {
      decoded.push(
        m[1].toLowerCase() === 'base64'
          ? Buffer.from(body.replace(/\s+/g, ''), 'base64').toString('utf8')
          : Buffer.from(
              body
                .replace(/=\n/g, '')
                .replace(/=([0-9A-F]{2})/gi, (_, h: string) =>
                  String.fromCharCode(parseInt(h, 16)),
                ),
              'latin1',
            ).toString('utf8'),
      );
    } catch {
      // An undecodable part is left out; the raw text is still parsed.
    }
  }
  return decoded.length ? `${text}\n${decoded.join('\n')}` : text;
}

/** The `reason` stored on the SuppressionEntry row. */
export function bounceReason(
  bounce: Pick<ParsedBounce, 'kind' | 'code'>,
): string {
  return `${BOUNCE_REASON_PREFIX} ${bounce.kind}${bounce.code ? ` (${bounce.code})` : ''}`;
}

/** Whether a suppression row records a spam complaint. Not even a verification code can reach these: SES keeps its own list
 * of them and drops the message after accepting it. */
export function isSpamComplaint(reason: string): boolean {
  return (
    reason === bounceReason({ kind: 'permanent', code: SPAM_COMPLAINT })
  );
}

export function bounceKindOf(reason: string): BounceKind | null {
  if (!reason.startsWith(BOUNCE_REASON_PREFIX)) return null;
  return reason
    .slice(BOUNCE_REASON_PREFIX.length)
    .trim()
    .startsWith('permanent')
    ? 'permanent'
    : 'temporary';
}

/** Whether a suppression row should stop an account email now. Rows that are not bounces never do
 * (see BOUNCE_REASON_PREFIX); temporary bounces lapse after TEMPORARY_BOUNCE_DAYS from `createdAt`,
 * which the scan job sets to the time of the latest bounce. */
export function blocksAccountEmail(
  entry: { reason: string; createdAt: Date },
  now = new Date(),
): boolean {
  const kind = bounceKindOf(entry.reason);
  if (kind === 'permanent') return true;
  if (kind === 'temporary')
    return (
      now.getTime() - entry.createdAt.getTime() < TEMPORARY_BOUNCE_DAYS * DAY_MS
    );
  return false;
}
