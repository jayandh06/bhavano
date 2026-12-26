import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { callbackDetailLines, callbackDetailsFor, callbackDetailsProblem, callbackKindFor } from '@bhavano/types/callbackRequest';
import { BULK_IMPORT_OWNER_PHONE } from '../listings/bulk-import-owner';
import { CallbackRequestsController } from './callback-requests.controller';
import { CallbackRequestsService } from './callback-requests.service';
import { CreateCallbackRequestDto } from './dto';

// AuthService pulls in jwks-rsa, which ships ES modules Jest cannot load.
jest.mock('../auth/auth.service', () => ({ AuthService: class {} }));

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const LISTING = {
  id: 'l1',
  title: 'PG in Whitefield',
  category: 'pg',
  transactionType: 'rent',
  status: 'active',
  publishState: 'live',
  moderationState: 'approved',
  ownerId: 'owner',
  owner: { phone: '9000000001', deletedAt: null } as Record<string, unknown>,
};
const DTO = { listingId: 'l1', name: 'Riya', phone: '9876543210' };
const flush = () => new Promise((resolve) => setImmediate(resolve));

function make(
  opts: { listing?: object | null; settings?: object | null; counts?: number[]; already?: object | null; user?: object | null; row?: object | null; claimed?: number; due?: object[]; pushed?: boolean } = {},
) {
  const counts = [...(opts.counts ?? [0, 0])];
  const row = {
    id: 'c1', listingId: 'l1', kind: 'pg', name: 'Riya', phone: '9876543210', visitDate: new Date('2026-12-26T00:00:00Z'), visitSlot: 'morning',
    moveInDate: null, sharingType: 'double', buyTimeline: null, confirmedAt: null as Date | null, ownerOpenedAt: null, ownerContactedAt: null, createdAt: new Date(),
    listing: { id: 'l1', title: 'PG in Whitefield', ownerId: 'owner' },
  };
  const prisma = {
    listing: { findUnique: jest.fn().mockResolvedValue(opts.listing === undefined ? LISTING : opts.listing) },
    user: { findUnique: jest.fn().mockResolvedValue(opts.user ?? null) },
    callbackRequestSetting: { findUnique: jest.fn().mockResolvedValue(opts.settings === undefined ? { pg: true, rent: true, sell: false } : opts.settings) },
    listingNotificationLog: { create: jest.fn() },
    callbackRequest: {
      count: jest.fn().mockImplementation(() => Promise.resolve(counts.shift())),
      findFirst: jest.fn().mockResolvedValue(opts.already ?? null),
      create: jest.fn().mockResolvedValue({ id: 'c1' }),
      findUnique: jest.fn().mockResolvedValue(opts.row === null ? null : { ...row, ...opts.row }),
      findMany: jest.fn().mockResolvedValue(opts.due ?? [{ ...row, confirmedAt: new Date() }]),
      updateMany: jest.fn().mockResolvedValue({ count: opts.claimed ?? 1 }),
    },
  };
  const auth = { sendOtp: jest.fn().mockResolvedValue('whatsapp'), consumeOtp: jest.fn().mockResolvedValue(undefined) };
  const alerts = { alert: jest.fn().mockResolvedValue([{ channel: 'whatsapp', messageId: 'm1' }]) };
  const push = { notifyCallbackRequest: jest.fn().mockResolvedValue(opts.pushed ?? false) };
  const service = new CallbackRequestsService(prisma as never, auth as never, alerts as never, push as never);
  return { service, prisma, auth, alerts, push };
}

describe('asking for a callback', () => {
  it('sends a code and tells the owner nothing yet', async () => {
    const t = make();
    await expect(t.service.create(DTO)).resolves.toEqual({ id: 'c1', confirmed: false, channel: 'whatsapp' });
    await flush();
    expect(t.auth.sendOtp).toHaveBeenCalledWith('9876543210');
    expect(t.alerts.alert).not.toHaveBeenCalled();
    expect(t.push.notifyCallbackRequest).not.toHaveBeenCalled();
  });

  it('skips the code only for a signed-in person using their own verified number', async () => {
    const own = make({ user: { phone: '9876543210', phoneVerifiedAt: new Date() } });
    await expect(own.service.create(DTO, 'u1')).resolves.toEqual({ id: 'c1', confirmed: true });
    await flush();
    expect(own.auth.sendOtp).not.toHaveBeenCalled();
    expect(own.alerts.alert).toHaveBeenCalledTimes(1);
    for (const user of [{ phone: '9876543210', phoneVerifiedAt: null }, { phone: '9111111111', phoneVerifiedAt: new Date() }]) {
      const t = make({ user });
      await expect(t.service.create(DTO, 'u1')).resolves.toMatchObject({ confirmed: false });
      expect(t.auth.sendOtp).toHaveBeenCalled();
    }
  });

  it.each([
    ['a closed ad', { listing: { ...LISTING, status: 'rented' } }, /no longer available/],
    ['a missing ad', { listing: null }, /no longer available/],
    ['a kind that is switched off', { listing: { ...LISTING, category: 'apartment', transactionType: 'sell' } }, /not available on this ad/],
    ['every kind until an admin turns one on', { settings: null }, /not available on this ad/],
    ['furniture', { listing: { ...LISTING, category: 'furniture', transactionType: 'sell' }, settings: { pg: true, rent: true, sell: true } }, /not available on this ad/],
    ['an unclaimed import', { listing: { ...LISTING, owner: { phone: BULK_IMPORT_OWNER_PHONE, deletedAt: null } } }, /verified/],
    ["the owner's own number", { listing: { ...LISTING, owner: { phone: '9876543210', deletedAt: null } } }, /your own ad/],
    ['a second request the same day', { already: { id: 'x' } }, /already asked/],
    ['too many codes in an hour', { counts: [5, 0] }, /Too many/],
    ['too many owners in a day', { counts: [0, 10] }, /Too many/],
  ])('refuses %s, without sending a code', async (_, opts, message) => {
    const t = make(opts);
    await expect(t.service.create(DTO)).rejects.toThrow(message);
    expect(t.auth.sendOtp).not.toHaveBeenCalled();
    expect(t.prisma.callbackRequest.create).not.toHaveBeenCalled();
  });

  it('stores only the answers that belong to the kind of ad', async () => {
    const t = make({ listing: { ...LISTING, category: 'house' } });
    await t.service.create({ ...DTO, visitDate: inDays(2), visitSlot: 'evening', sharingType: 'single', buyTimeline: 'now' });
    expect(t.prisma.callbackRequest.create.mock.calls[0][0].data).toMatchObject({ kind: 'rent', visitSlot: 'evening', sharingType: null, buyTimeline: null });
  });

  it('refuses a visit in the past', async () => {
    await expect(make().service.create({ ...DTO, visitDate: inDays(-3) })).rejects.toThrow(/has passed/);
  });

  it('quietly drops a bot that fills the hidden field', async () => {
    const service = { create: jest.fn() };
    await new CallbackRequestsController(service as never, {} as never).create({ ...DTO, fax: 'x' });
    expect(service.create).not.toHaveBeenCalled();
  });

  it('refuses a link or a number in the name', async () => {
    const errors = (name: string) => validate(plainToInstance(CreateCallbackRequestDto, { ...DTO, name }));
    await expect(errors('  Riya \n Sharma ')).resolves.toHaveLength(0);
    for (const bad of ['Loan www.x.com', 'Call 9876543210', 'R']) expect((await errors(bad)).length).toBeGreaterThan(0);
  });
});

describe('confirming', () => {
  it('tells the owner by app and on the next channel, free even when the ad is not Featured', async () => {
    const t = make({ pushed: true });
    await expect(t.service.confirm('c1', '123456')).resolves.toEqual({ confirmed: true });
    await flush();
    await flush();
    expect(t.auth.consumeOtp).toHaveBeenCalledWith('9876543210', '123456');
    expect(t.alerts.alert).toHaveBeenCalledWith('owner', expect.objectContaining({ kind: 'callback', name: 'Riya', phone: '9876543210', featured: true, detail: expect.stringContaining('morning') }));
    expect(t.prisma.listingNotificationLog.create.mock.calls.map((c) => c[0].data.channel)).toEqual(['push', 'whatsapp']);
  });

  it('a wrong code reaches nobody', async () => {
    const t = make();
    t.auth.consumeOtp.mockRejectedValue(new BadRequestException('Incorrect OTP'));
    await expect(t.service.confirm('c1', '000000')).rejects.toThrow('Incorrect');
    expect(t.prisma.callbackRequest.updateMany).not.toHaveBeenCalled();
  });

  it('a double tap tells the owner once', async () => {
    const t = make({ claimed: 0 });
    await t.service.confirm('c1', '123456');
    await flush();
    expect(t.alerts.alert).not.toHaveBeenCalled();
  });

  it('an old request cannot be confirmed with a later code', async () => {
    const t = make({ row: { createdAt: new Date(Date.now() - 16 * 60_000) } });
    await expect(t.service.confirm('c1', '123456')).rejects.toThrow(/expired/);
    expect(t.auth.consumeOtp).not.toHaveBeenCalled();
  });

  it('a failed alert does not fail the seeker', async () => {
    const t = make();
    t.push.notifyCallbackRequest.mockRejectedValue(new Error('down'));
    await expect(t.service.confirm('c1', '123456')).resolves.toEqual({ confirmed: true });
    await flush();
  });
});

describe("the owner's list", () => {
  it('shows the number and marks the requests opened', async () => {
    const t = make();
    const [item] = await t.service.listForOwner('l1', 'owner', true);
    expect(item).toMatchObject({ name: 'Riya', phone: '9876543210', visitDate: '2026-12-26', sharingType: 'double', contactedAt: null });
    expect(t.prisma.callbackRequest.updateMany).toHaveBeenCalled();
  });

  it('is refused to anyone else, and staff viewing as the owner do not mark it opened', async () => {
    await expect(make().service.listForOwner('l1', 'someone', true)).rejects.toThrow('Not your listing');
    const t = make();
    await t.service.listForOwner('l1', 'owner', false);
    expect(t.prisma.callbackRequest.updateMany).not.toHaveBeenCalled();
  });
});

describe('the next-day reminder', () => {
  it('is one per ad, however many requests wait on it', async () => {
    const t = make({ due: [{ id: 'c1', listingId: 'l1' }, { id: 'c2', listingId: 'l1' }] });
    await t.service.remindOwners();
    expect(t.push.notifyCallbackRequest).toHaveBeenCalledTimes(1);
    expect(t.push.notifyCallbackRequest).toHaveBeenCalledWith('owner', expect.objectContaining({ reminder: true }));
    expect(t.prisma.callbackRequest.updateMany).toHaveBeenCalledTimes(2);
  });

  it('is not sent twice when another server took it', async () => {
    const t = make({ due: [{ id: 'c1', listingId: 'l1' }], claimed: 0 });
    await t.service.remindOwners();
    expect(t.push.notifyCallbackRequest).not.toHaveBeenCalled();
  });
});

describe('the shared rules', () => {
  it('sorts ads into PG, rent and sell', () => {
    expect(callbackKindFor('pg', 'rent')).toBe('pg');
    expect(callbackKindFor('apartment', 'lease')).toBe('rent');
    expect(callbackKindFor('plot', 'sell')).toBe('sell');
    expect(callbackKindFor('interiors', 'rent')).toBeNull();
  });

  it('checks dates and needs a day for a time of day', () => {
    const today = '2026-12-23';
    expect(callbackDetailsProblem({}, today)).toBeNull();
    expect(callbackDetailsProblem({ visitDate: today }, today)).toBeNull();
    expect(callbackDetailsProblem({ visitSlot: 'morning' }, today)).toMatch(/Choose a day/);
    expect(callbackDetailsProblem({ visitDate: '2027-02-31' }, today)).toMatch(/valid visit date/);
    expect(callbackDetailsProblem({ visitDate: '2027-06-01' }, today)).toMatch(/within 60 days/);
    expect(callbackDetailsProblem({ moveInDate: '2026-12-01' }, today)).toMatch(/has passed/);
  });

  it('puts the answers in words', () => {
    expect(callbackDetailLines(callbackDetailsFor('pg', { visitDate: '2026-12-26', visitSlot: 'morning', sharingType: 'double', buyTimeline: 'now' }))).toEqual([
      expect.stringMatching(/^Wants to visit Sat, 26 Dec.*, morning$/),
      'Double sharing',
    ]);
  });
});
