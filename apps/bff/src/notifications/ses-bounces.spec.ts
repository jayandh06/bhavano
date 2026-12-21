import { parseSesNotification } from './ses-bounces';

const at = '2026-12-21T10:00:00.000Z';
const bounce = (over: object, recipient: object = {}) =>
  JSON.stringify({
    notificationType: 'Bounce',
    bounce: {
      bounceType: 'Permanent',
      bounceSubType: 'General',
      timestamp: at,
      bouncedRecipients: [{ emailAddress: 'Gone@Gmail.com', status: '5.1.1', ...recipient }],
      ...over,
    },
  });

describe('parseSesNotification', () => {
  it('reads a permanent bounce', () => {
    expect(parseSesNotification(bounce({}))).toEqual([
      { recipient: 'gone@gmail.com', kind: 'permanent', code: '5.1.1 General', at: new Date(at) },
    ]);
  });

  it('pauses mail for a full inbox and for an undetermined failure', () => {
    for (const over of [
      { bounceType: 'Transient', bounceSubType: 'MailboxFull' },
      { bounceType: 'Undetermined', bounceSubType: 'Undetermined' },
    ])
      expect(parseSesNotification(bounce(over, { status: undefined }))[0].kind).toBe('temporary');
  });

  it('ignores failures that are not the recipient’s', () => {
    for (const bounceSubType of ['AutoReply', 'MessageTooLarge', 'ContentRejected', 'AttachmentRejected'])
      expect(parseSesNotification(bounce({ bounceType: 'Transient', bounceSubType }))).toEqual([]);
    expect(parseSesNotification(bounce({}, { status: '5.1.8' }))).toEqual([]);
    expect(parseSesNotification(bounce({}, { emailAddress: 'support@bhavano.com' }))).toEqual([]);
  });

  it('treats a policy refusal as temporary, as the mailbox scan does', () => {
    expect(parseSesNotification(bounce({}, { status: '5.7.1' }))[0].kind).toBe('temporary');
  });

  it('takes the reason from the diagnostic when the status is missing or generic', () => {
    const read = (recipient: object) => parseSesNotification(bounce({}, recipient));
    for (const status of [undefined, '5.0.0']) {
      expect(read({ status, diagnosticCode: 'smtp; 550 5.7.1 Message refused' })[0].kind).toBe('temporary');
      expect(read({ status, diagnosticCode: 'smtp; 554 5.1.8 Sender Address Blocked' })).toEqual([]);
      expect(read({ status, diagnosticCode: 'smtp; 550-5.1.1 No such user' })[0]).toMatchObject({ kind: 'permanent', code: '5.1.1 General' });
      // An IP address is not a status, and no reason at all still counts as permanent.
      expect(read({ status, diagnosticCode: 'smtp; 550 user unknown at 5.7.1.20' })[0].kind).toBe('permanent');
      expect(read({ status })[0].kind).toBe('permanent');
    }
    // A specific status wins over the text.
    expect(read({ status: '5.1.1', diagnosticCode: 'smtp; 550 5.7.1 refused' })[0].kind).toBe('permanent');
  });

  it('stops mail to someone who marked it as spam, but not on a not-spam report', () => {
    const complaint = (complaintFeedbackType?: string) =>
      JSON.stringify({
        eventType: 'Complaint',
        complaint: { timestamp: at, complaintFeedbackType, complainedRecipients: [{ emailAddress: 'A B <a@x.com>' }] },
      });
    expect(parseSesNotification(complaint('abuse'))).toEqual([
      { recipient: 'a@x.com', kind: 'permanent', code: 'spam complaint', at: new Date(at) },
    ]);
    expect(parseSesNotification(complaint())).toHaveLength(1);
    expect(parseSesNotification(complaint('not-spam'))).toEqual([]);
  });

  it('returns nothing for deliveries, SES’s setup test and malformed bodies', () => {
    for (const body of [
      '{"notificationType":"Delivery","delivery":{}}',
      '{"notificationType":"AmazonSnsSubscriptionSucceeded"}',
      '{"notificationType":"Bounce"}',
      '{"notificationType":"Bounce","bounce":{"bouncedRecipients":[null,{}]}}',
      'Successfully validated SNS topic for Amazon SES event publishing.',
      'null',
    ])
      expect(parseSesNotification(body)).toEqual([]);
  });
});
