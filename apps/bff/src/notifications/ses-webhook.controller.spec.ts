import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { createSign, generateKeyPairSync } from 'crypto';
import { EmailBounceJob } from './email-bounce.job';
import { SesWebhookController, useSnsBodyParser } from './ses-webhook.controller';
import { isSnsUrl, snsStringToSign, type SnsMessage } from './sns-message';

const TOPIC = 'arn:aws:sns:ap-south-1:123456789012:bhavano-ses';
const CERT_URL = 'https://sns.ap-south-1.amazonaws.com/SimpleNotificationService-abc.pem';
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

function signed(over: Partial<SnsMessage> = {}, version = '2'): SnsMessage {
  const m = {
    Type: 'Notification',
    MessageId: 'm1',
    TopicArn: TOPIC,
    Message: JSON.stringify({
      notificationType: 'Bounce',
      bounce: {
        bounceType: 'Permanent',
        bounceSubType: 'General',
        timestamp: '2026-12-21T10:00:00.000Z',
        bouncedRecipients: [{ emailAddress: 'gone@gmail.com', status: '5.1.1' }],
      },
    }),
    Timestamp: '2026-12-21T10:00:01.000Z',
    SignatureVersion: version,
    Signature: '',
    SigningCertURL: CERT_URL,
    ...over,
  } as SnsMessage;
  m.Signature = createSign(version === '1' ? 'RSA-SHA1' : 'RSA-SHA256')
    .update(snsStringToSign(m))
    .sign(privateKey, 'base64');
  return m;
}

describe('POST /webhooks/ses', () => {
  const realFetch = global.fetch;
  const amazon = jest.fn();
  const record = jest.fn();
  let topics: string;
  let app: NestExpressApplication;
  let url: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [SesWebhookController],
      providers: [
        { provide: ConfigService, useValue: { get: () => topics } },
        { provide: EmailBounceJob, useValue: { record } },
      ],
    }).compile();
    // The same options as main.ts.
    app = module.createNestApplication<NestExpressApplication>({ rawBody: true, logger: false });
    useSnsBodyParser(app);
    await app.listen(0, '127.0.0.1');
    url = `${await app.getUrl()}/webhooks/ses`;
    global.fetch = amazon as unknown as typeof fetch;
  });
  afterAll(async () => {
    global.fetch = realFetch;
    await app.close();
  });
  beforeEach(() => {
    topics = `arn:aws:sns:us-east-1:1:other, ${TOPIC}`;
    record.mockReset().mockResolvedValue(1);
    amazon.mockReset().mockImplementation(async () => new Response(pem));
  });

  const post = async (body: unknown) =>
    (
      await realFetch(url, {
        method: 'POST',
        headers: { 'content-type': 'text/plain; charset=UTF-8', 'x-amz-sns-message-type': 'Notification' },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      })
    ).status;

  it('records a signed bounce, for both signature versions and with a subject', async () => {
    expect(await post(signed())).toBe(200);
    expect(await post(signed({}, '1'))).toBe(200);
    expect(await post(signed({ Subject: 'Amazon SES' }))).toBe(200);
    expect(record).toHaveBeenCalledTimes(3);
    expect(record.mock.calls[0][0]).toEqual([
      { recipient: 'gone@gmail.com', kind: 'permanent', code: '5.1.1 General', at: new Date('2026-12-21T10:00:00.000Z') },
    ]);
  });

  it('accepts a report larger than the 100 KB default body limit', async () => {
    expect(await post(signed({ Message: JSON.stringify({ notificationType: 'Delivery', pad: 'x'.repeat(200_000) }) }))).toBe(200);
  });

  it('refuses a changed message, another topic, a certificate from elsewhere, and junk', async () => {
    expect(await post({ ...signed(), Message: '{}' })).toBe(403);
    expect(await post(signed({ TopicArn: 'arn:aws:sns:ap-south-1:999:attacker' }))).toBe(403);
    expect(await post(signed({ SigningCertURL: 'https://evil.example/cert.pem' }))).toBe(403);
    expect(await post('not json')).toBe(403);
    expect(await post('')).toBe(403);
    topics = '';
    expect(await post(signed())).toBe(403);
    expect(record).not.toHaveBeenCalled();
  });

  it('answers 500 when the row cannot be saved, so SNS sends it again', async () => {
    record.mockRejectedValue(new Error('db down'));
    expect(await post(signed())).toBe(500);
  });

  it('confirms a subscription only at Amazon’s own address', async () => {
    const SubscribeURL = 'https://sns.ap-south-1.amazonaws.com/?Action=ConfirmSubscription&Token=t';
    const confirm = { Type: 'SubscriptionConfirmation', Token: 't', Message: 'You have chosen…' } as const;
    expect(await post(signed({ ...confirm, SubscribeURL }))).toBe(200);
    expect(amazon).toHaveBeenLastCalledWith(SubscribeURL, expect.anything());
    amazon.mockClear();
    expect(await post(signed({ ...confirm, SubscribeURL: 'http://169.254.169.254/' }))).toBe(403);
    expect(amazon).not.toHaveBeenCalledWith('http://169.254.169.254/', expect.anything());
    expect(record).not.toHaveBeenCalled();
  });
});

describe('isSnsUrl', () => {
  it('accepts only a regional SNS host over HTTPS', () => {
    expect(isSnsUrl(CERT_URL)).toBe(true);
    for (const bad of [
      'http://sns.ap-south-1.amazonaws.com/a.pem',
      'https://sns.ap-south-1.amazonaws.com.evil.example/a.pem',
      'https://evil.example/sns.ap-south-1.amazonaws.com/a.pem',
      'https://sns.ap-south-1.amazonaws.com@evil.example/a.pem',
      'https://mybucket.s3.amazonaws.com/a.pem',
      undefined,
    ])
      expect(isSnsUrl(bad)).toBe(false);
  });
});
