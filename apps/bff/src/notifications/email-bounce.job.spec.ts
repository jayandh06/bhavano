import { EventEmitter } from 'node:events';
import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../prisma/prisma.service';
import {
  describeImapError,
  EmailBounceJob,
  type ScannedBounce,
} from './email-bounce.job';
import { bounceReason } from './email-bounces';

const mockImapFlow = jest.fn();
jest.mock('imapflow', () => ({
  ImapFlow: function (...args: unknown[]) {
    return mockImapFlow(...args);
  },
}));

type Row = { value: string; reason: string; createdAt: Date };

function setup(rows: Row[] = []) {
  const store = new Map(rows.map((r) => [r.value, { ...r }]));
  const prisma = {
    suppressionEntry: {
      findMany: jest.fn(
        async ({ where }: { where: { value: { in: string[] } } }) =>
          where.value.in.flatMap((v) => (store.has(v) ? [store.get(v)!] : [])),
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        store.set(data.value, {
          value: data.value,
          reason: data.reason,
          createdAt: data.createdAt,
        });
      }),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { value: string };
          data: Partial<Row>;
        }) => {
          store.set(where.value, { ...store.get(where.value)!, ...data });
        },
      ),
    },
  } as unknown as PrismaService;
  const job = new EmailBounceJob(prisma, {
    get: () => undefined,
  } as unknown as ConfigService);
  return { job, store };
}

const at = (iso: string) => new Date(iso);
const temp = (recipient: string, when: string): ScannedBounce => ({
  recipient,
  kind: 'temporary',
  code: '452 4.2.2',
  at: at(when),
});
const perm = (recipient: string, when: string): ScannedBounce => ({
  recipient,
  kind: 'permanent',
  code: '550 5.1.1',
  at: at(when),
});

describe('describeImapError', () => {
  it("adds the server's reason to ImapFlow's bare message", () => {
    const err = Object.assign(new Error('Command failed'), {
      authenticationFailed: true,
      responseText: 'You are yet to enable IMAP for your account.',
    });
    expect(describeImapError(err)).toBe(
      'Command failed — login rejected — You are yet to enable IMAP for your account.',
    );
  });
});

describe('EmailBounceJob.run', () => {
  it('survives the mail server hanging up, and can scan again next hour', async () => {
    const clients: EventEmitter[] = [];
    mockImapFlow.mockImplementation(() => {
      const client = Object.assign(new EventEmitter(), {
        connect: jest.fn().mockRejectedValue(new Error('Unexpected close')),
      });
      clients.push(client);
      return client;
    });
    const settings: Record<string, string> = {
      IMAP_HOST: 'imap.example.com',
      IMAP_USER: 'info@example.com',
      IMAP_PASS: 'test',
    };
    const job = new EmailBounceJob({} as PrismaService, {
      get: (key: string) => settings[key],
    } as unknown as ConfigService);

    await expect(job.run()).resolves.toBeUndefined();
    // With no listener, emitting 'error' throws, which in production ended the process.
    expect(() =>
      clients[0].emit('error', new Error('Connection not available')),
    ).not.toThrow();

    await job.run();
    expect(clients).toHaveLength(2);
  });
});

describe('EmailBounceJob mailboxes', () => {
  const scannedWith = async (settings: Record<string, string>) => {
    mockImapFlow.mockReset().mockImplementation(() =>
      Object.assign(new EventEmitter(), {
        connect: jest.fn().mockRejectedValue(new Error('stop here')),
      }),
    );
    await new EmailBounceJob(
      {} as PrismaService,
      { get: (key: string) => settings[key] } as unknown as ConfigService,
    ).run();
    return mockImapFlow.mock.calls.map(([o]) => `${o.auth.user}@${o.host}`);
  };
  const ses = {
    SMTP_HOST: 'email-smtp.ap-south-1.amazonaws.com',
    SMTP_USER: 'ses-user',
    SMTP_PASS: 'p',
  };

  it('derives the mailbox from Zoho SMTP settings', async () => {
    expect(
      await scannedWith({ SMTP_HOST: 'smtp.zoho.in', SMTP_USER: 'u', SMTP_PASS: 'p', IMAP_HOST: '' }),
    ).toEqual(['u@imap.zoho.in']);
  });

  it('never offers SES credentials to a mailbox', async () => {
    expect(await scannedWith(ses)).toEqual([]);
    expect(await scannedWith({ ...ses, IMAP_HOST: 'imap.zoho.com' })).toEqual([]);
  });

  it('keeps reading the support mailbox after the switch, and the outreach one even if the first fails', async () => {
    const support = { IMAP_HOST: 'imap.zoho.com', IMAP_USER: 'support', IMAP_PASS: 'p' };
    const outreach = { OUTREACH_SMTP_HOST: 'smtp.zoho.com', OUTREACH_SMTP_USER: 'hello', OUTREACH_SMTP_PASS: 'p' };
    expect(await scannedWith({ ...ses, ...support })).toEqual(['support@imap.zoho.com']);
    expect(await scannedWith({ ...ses, ...support, ...outreach })).toEqual([
      'support@imap.zoho.com',
      'hello@imap.zoho.com',
    ]);
    expect(await scannedWith({ ...ses, ...support, ...outreach, OUTREACH_SMTP_USER: 'support' })).toHaveLength(1);
  });
});

describe('EmailBounceJob.record', () => {
  it('creates one row per address, dated at the latest bounce', async () => {
    const { job, store } = setup();
    const changed = await job.record([
      temp('a@gmail.com', '2026-12-01T00:00:00Z'),
      temp('a@gmail.com', '2026-12-05T00:00:00Z'),
    ]);
    expect(changed).toBe(1);
    expect(store.get('a@gmail.com')).toEqual({
      value: 'a@gmail.com',
      reason: bounceReason({ kind: 'temporary', code: '452 4.2.2' }),
      createdAt: at('2026-12-05T00:00:00Z'),
    });
  });

  it('is idempotent when the same reports are read again', async () => {
    const { job } = setup();
    await job.record([temp('a@gmail.com', '2026-12-05T00:00:00Z')]);
    expect(
      await job.record([temp('a@gmail.com', '2026-12-05T00:00:00Z')]),
    ).toBe(0);
  });

  it('moves a temporary row forward on a newer bounce, and upgrades it to permanent', async () => {
    const { job, store } = setup([
      {
        value: 'a@gmail.com',
        reason: bounceReason({ kind: 'temporary', code: '452' }),
        createdAt: at('2026-11-01T00:00:00Z'),
      },
    ]);
    await job.record([temp('a@gmail.com', '2026-12-05T00:00:00Z')]);
    expect(store.get('a@gmail.com')!.createdAt).toEqual(
      at('2026-12-05T00:00:00Z'),
    );
    await job.record([perm('a@gmail.com', '2026-12-06T00:00:00Z')]);
    expect(store.get('a@gmail.com')!.reason).toMatch(/permanent/);
  });

  it('never downgrades a permanent row or touches a non-bounce row', async () => {
    const permanent = {
      value: 'p@gmail.com',
      reason: bounceReason({ kind: 'permanent', code: '550' }),
      createdAt: at('2026-11-01T00:00:00Z'),
    };
    const optOut = {
      value: 'o@gmail.com',
      reason: 'Opted out',
      createdAt: at('2026-11-01T00:00:00Z'),
    };
    const { job, store } = setup([permanent, optOut]);
    expect(
      await job.record([
        temp('p@gmail.com', '2026-12-05T00:00:00Z'),
        perm('o@gmail.com', '2026-12-05T00:00:00Z'),
      ]),
    ).toBe(0);
    expect(store.get('p@gmail.com')).toEqual(permanent);
    expect(store.get('o@gmail.com')).toEqual(optOut);
  });
});
