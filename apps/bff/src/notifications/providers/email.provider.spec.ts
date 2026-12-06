import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../../prisma/prisma.service';
import { bounceReason } from '../email-bounces';
import { EmailProvider } from './email.provider';

const sendMail = jest.fn().mockResolvedValue({});
jest.mock('nodemailer', () => ({ createTransport: () => ({ sendMail }) }));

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
