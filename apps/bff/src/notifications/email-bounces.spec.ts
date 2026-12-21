import {
  blocksAccountEmail,
  bounceReason,
  decodedMessageText,
  parseBounce,
  TEMPORARY_BOUNCE_DAYS,
} from './email-bounces';

// Shapes copied from real Zoho reports in the support mailbox (addresses changed).
const ZOHO_FULL_INBOX_FAILED = `This message was created automatically by mail delivery software.
A message that you sent could not be delivered to one or more of its recipients. This is a permanent error.

full.inbox@gmail.com, ERROR CODE :452 - 4.2.2 The recipient's inbox is out of storage space.

Reporting-MTA: dns; mx.zohomail.com
Arrival-Date: Wed, 02 Dec 2026 11:13:17 +0000

Original-Recipient: rfc822;
Final-Recipient: rfc822; Full.Inbox@gmail.com
Status: 452
Action: failed
Last-Attempt-Date: 6 Dec 2026 10:59:13 GMT
Diagnostic-Code: 4.2.2 The recipient's inbox is out of storage space. Please direct the
            4.2.2 recipient to
Remote-MTA: dns; gmail-smtp-in.l.google.com
`;

const ZOHO_DELAYED = ZOHO_FULL_INBOX_FAILED.replace(
  'Action: failed',
  'Action: delayed',
);

const ZOHO_NO_SUCH_USER = `Reporting-MTA: dns; mx.zohomail.com

Final-Recipient: rfc822; nobody@gmail.com
Status: 550
Action: failed
Diagnostic-Code: 550 - 5.1.1 The email account that you tried to reach does not exist.
`;

const RFC_STYLE_TWO_RECIPIENTS = `Reporting-MTA: dns; mx.example.net

Final-Recipient: rfc822;<typo@gamil.com>
Action: failed
Status: 5.1.1
Diagnostic-Code: smtp; 511 sorry, no mailbox here by that name (#5.1.1 - chkuser)

Final-Recipient: rfc822; support@bhavano.com
Action: failed
Status: 5.0.0
`;

describe('parseBounce', () => {
  it('reads a Zoho full-inbox failure as temporary', () => {
    expect(parseBounce(ZOHO_FULL_INBOX_FAILED)).toEqual([
      {
        recipient: 'full.inbox@gmail.com',
        kind: 'temporary',
        code: '452 4.2.2',
      },
    ]);
  });

  it('skips delay warnings, which are not final', () => {
    expect(parseBounce(ZOHO_DELAYED)).toEqual([]);
  });

  it('reads a missing mailbox as permanent', () => {
    expect(parseBounce(ZOHO_NO_SUCH_USER)).toEqual([
      { recipient: 'nobody@gmail.com', kind: 'permanent', code: '550 5.1.1' },
    ]);
  });

  it('ignores a failure caused by our own blocked sending address', () => {
    // Zoho's report of 2026-12-21: the recipient is fine, our account was on hold.
    const report = `Final-Recipient: rfc822; good.customer@gmail.com
Status: 554
Action: failed
Diagnostic-Code: 5.1.8 Sender Address Blocked
Remote-MTA: dns; mx.zohomail.com
`;
    expect(parseBounce(report)).toEqual([]);
  });

  it('treats a policy refusal as temporary, not as a dead address', () => {
    const report = ZOHO_NO_SUCH_USER.replace(
      '550 - 5.1.1 The email account that you tried to reach does not exist.',
      '550 - 5.7.1 Message refused',
    );
    expect(parseBounce(report)).toEqual([
      { recipient: 'nobody@gmail.com', kind: 'temporary', code: '550 5.7.1' },
    ]);
  });

  it('handles RFC 3464 status codes, several recipients, and ignores our own domain', () => {
    expect(parseBounce(RFC_STYLE_TWO_RECIPIENTS)).toEqual([
      { recipient: 'typo@gamil.com', kind: 'permanent', code: '511 5.1.1' },
    ]);
  });

  it('finds the report inside a base64 or quoted-printable MIME part', () => {
    const b64 = Buffer.from(ZOHO_NO_SUCH_USER).toString('base64');
    const wrapped = (enc: string, body: string) =>
      `Content-Type: multipart/report; boundary="b1"\n\n--b1\nContent-Type: message/delivery-status\nContent-Transfer-Encoding: ${enc}\n\n${body}\n--b1--\n`;
    const expected = [
      { recipient: 'nobody@gmail.com', kind: 'permanent', code: '550 5.1.1' },
    ];
    expect(
      parseBounce(
        decodedMessageText(wrapped('base64', b64.replace(/(.{60})/g, '$1\n'))),
      ),
    ).toEqual(expected);
    const qp = ZOHO_NO_SUCH_USER.replace(
      'Final-Recipient',
      'Final=2DRecipient',
    );
    expect(
      parseBounce(decodedMessageText(wrapped('quoted-printable', qp))),
    ).toEqual(expected);
  });

  it('returns nothing for a message that is not a bounce report', () => {
    expect(parseBounce('Hello, thanks for your email.')).toEqual([]);
  });
});

describe('blocksAccountEmail', () => {
  const now = new Date('2026-12-06T12:00:00Z');
  const daysAgo = (d: number) =>
    new Date(now.getTime() - d * 24 * 60 * 60 * 1000);

  it('blocks permanent bounces regardless of age', () => {
    expect(
      blocksAccountEmail(
        {
          reason: bounceReason({ kind: 'permanent', code: '550' }),
          createdAt: daysAgo(400),
        },
        now,
      ),
    ).toBe(true);
  });

  it('blocks a temporary bounce only within its window', () => {
    const reason = bounceReason({ kind: 'temporary', code: '452 4.2.2' });
    expect(
      blocksAccountEmail(
        { reason, createdAt: daysAgo(TEMPORARY_BOUNCE_DAYS - 1) },
        now,
      ),
    ).toBe(true);
    expect(
      blocksAccountEmail(
        { reason, createdAt: daysAgo(TEMPORARY_BOUNCE_DAYS + 1) },
        now,
      ),
    ).toBe(false);
  });

  it('ignores suppression rows that are not bounces (outreach opt-outs, DND blocks)', () => {
    expect(
      blocksAccountEmail(
        { reason: 'Opted out (replied STOP)', createdAt: daysAgo(1) },
        now,
      ),
    ).toBe(false);
  });
});
