import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../../prisma/prisma.service';
import { bounceReason } from '../email-bounces';
import { EmailProvider } from './email.provider';

const sendMail = jest.fn().mockResolvedValue({});
const createTransport = jest.fn((_options: { host: string }) => ({ sendMail }));
jest.mock('nodemailer', () => ({
  createTransport: (options: { host: string }) => createTransport(options),
}));

const config = {
  get: (key: string) =>
    ({ SMTP_HOST: 'smtp.zoho.com', SMTP_USER: 'u', SMTP_PASS: 'p' })[key],
} as unknown as ConfigService;

function providerWith(
  entry: { reason: string; createdAt: Date } | null | Error,
) {
  const prisma = {
    suppressionEntry: {
      findUnique: jest.fn(async () => {
        if (entry instanceof Error) throw entry;
        return entry;
      }),
    },
  } as unknown as PrismaService;
  return new EmailProvider(config, prisma);
}

describe('EmailProvider bounce check', () => {
  beforeEach(() => sendMail.mockClear());

  it('skips an address with a current bounce', async () => {
    const p = providerWith({
      reason: bounceReason({ kind: 'permanent', code: '550' }),
      createdAt: new Date(),
    });
    expect(await p.send('Bad@Gmail.com', 's', 't')).toBe(false);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('still sends when the caller sets ignoreBounces (verification codes)', async () => {
    const p = providerWith({
      reason: bounceReason({ kind: 'permanent', code: '550' }),
      createdAt: new Date(),
    });
    expect(
      await p.send('bad@gmail.com', 's', 't', { ignoreBounces: true }),
    ).toBe(true);
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it('sends to an address whose only suppression is not a bounce', async () => {
    const p = providerWith({ reason: 'Opted out', createdAt: new Date() });
    expect(await p.send('x@gmail.com', 's', 't')).toBe(true);
  });

  it('sends when the lookup fails', async () => {
    const p = providerWith(new Error('db down'));
    expect(await p.send('x@gmail.com', 's', 't')).toBe(true);
  });

  it('works without Prisma (hand-built in other tests)', async () => {
    expect(await new EmailProvider(config).send('x@gmail.com', 's', 't')).toBe(
      true,
    );
  });
});

describe('EmailProvider settings', () => {
  const ses = {
    SMTP_HOST: 'email-smtp.ap-south-1.amazonaws.com',
    SMTP_PORT: '587',
    SMTP_USER: 'u',
    SMTP_PASS: 'p',
  };
  const outreach = {
    OUTREACH_SMTP_HOST: 'smtp.zoho.com',
    OUTREACH_SMTP_USER: 'ou',
    OUTREACH_SMTP_PASS: 'op',
    OUTREACH_SMTP_FROM: 'Bhavano <hello@example.org>',
  };
  const withEnv = (env: Record<string, string>) =>
    new EmailProvider({
      get: (key: string) => env[key],
    } as unknown as ConfigService);

  beforeEach(() => {
    sendMail.mockClear();
    createTransport.mockClear();
  });

  it('switches to SES by environment, and insists on TLS on port 587', async () => {
    await withEnv(ses).send('x@gmail.com', 's', 't');
    expect(createTransport).toHaveBeenCalledWith({
      host: ses.SMTP_HOST,
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: 'u', pass: 'p' },
    });
    // No Reply-To: replies go to the from-address, the support mailbox.
    expect(sendMail.mock.calls[0][0]).toEqual({
      from: 'Bhavano <support@bhavano.com>',
      to: 'x@gmail.com',
      subject: 's',
      text: 't',
    });
  });

  it('treats empty settings from docker compose as unset', async () => {
    await withEnv({ ...ses, SMTP_PORT: '', SMTP_FROM: '', SMTP_REPLY_TO: '' }).send('x@gmail.com', 's', 't');
    expect(createTransport.mock.calls[0][0]).toMatchObject({ port: 465, secure: true });
    expect(sendMail.mock.calls[0][0].from).toBe('Bhavano <support@bhavano.com>');
  });

  it('uses SMTP_REPLY_TO unless the caller names its own', async () => {
    const p = withEnv({ ...ses, SMTP_REPLY_TO: 'support@bhavano.com' });
    await p.send('x@gmail.com', 's', 't');
    await p.send('x@gmail.com', 's', 't', { replyTo: 'user@y.com' });
    expect(sendMail.mock.calls.map((c) => c[0].replyTo)).toEqual(['support@bhavano.com', 'user@y.com']);
  });

  it('never sends outreach through the account-mail provider', async () => {
    const p = withEnv(ses);
    expect(p.outreachConfigured).toBe(false);
    expect(await p.send('x@biz.com', 's', 't', { outreach: true })).toBe(false);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('sends outreach from its own account', async () => {
    createTransport.mockImplementation((o) => ({
      sendMail: (m: object) => sendMail({ ...m, via: o.host }),
    }) as never);
    const p = withEnv({ ...ses, ...outreach, SMTP_REPLY_TO: 'support@bhavano.com' });
    expect(p.outreachConfigured).toBe(true);
    expect(await p.send('x@biz.com', 's', 't', { outreach: true })).toBe(true);
    expect(sendMail.mock.calls[0][0]).toMatchObject({ via: 'smtp.zoho.com', from: outreach.OUTREACH_SMTP_FROM });
    expect(sendMail.mock.calls[0][0].replyTo).toBeUndefined();
    createTransport.mockImplementation(() => ({ sendMail }));
  });
});
