import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { summarizeBulkPublish, type BulkPublishCheckItemDto } from '@bhavano/types/bulkPublish';
import { AdminService } from './admin.service';
import { bulkPublishEligibility, type BulkPublishFacts } from './bulk-publish-rules';
import { BulkPublishRequestDto } from './dto/bulk-publish.dto';

const pending: BulkPublishFacts = {
  publishState: 'pending_checkout',
  previewOnly: false,
  photosPending: false,
  status: 'active',
  moderationState: 'approved',
  ownerDeleted: false,
};

describe('bulkPublishEligibility', () => {
  it.each([
    ['payment', {}],
    ['preview', { previewOnly: true }],
    ['scheduled', { publishState: 'scheduled' as const }],
  ])('allows %s', (kind, over) => {
    expect(bulkPublishEligibility({ ...pending, ...over })).toEqual({ kind, skipReason: null });
  });

  it.each([
    ['Already live', { publishState: 'live' as const }],
    ['Waiting for the seller to claim it', { publishState: 'awaiting_claim' as const }],
    ["The owner's account is deleted", { ownerDeleted: true }],
    ['Waiting for photos', { previewOnly: true, photosPending: true }],
    ['Flagged', { moderationState: 'flagged' }],
    ['Marked sold', { status: 'sold' }],
  ])('skips: %s', (skipReason, over) => {
    expect(bulkPublishEligibility({ ...pending, ...over })).toEqual({ kind: null, skipReason });
  });
});

describe('summarizeBulkPublish', () => {
  const item = (listingId: string, over: Partial<BulkPublishCheckItemDto> = {}): BulkPublishCheckItemDto => ({
    listingId, title: listingId, kind: 'payment', skipReason: null, fee: 99, checkoutOpenedRecently: false, ...over,
  });

  it('counts Preview ads and their fee only when they are included', () => {
    const items = [item('a'), item('b', { kind: 'preview', checkoutOpenedRecently: true }), item('c', { kind: null, skipReason: 'Flagged' })];
    expect(summarizeBulkPublish(items, false)).toMatchObject({ payment: 1, preview: 0, previewSelected: 1, feeWaived: 99, checkoutOpenedRecently: [] });
    const included = summarizeBulkPublish(items, true);
    expect(included).toMatchObject({ payment: 1, preview: 1, feeWaived: 198 });
    expect(included.checkoutOpenedRecently.map((i) => i.listingId)).toEqual(['b']);
    expect(included.skipped.map((i) => i.listingId)).toEqual(['c']);
  });

  it('skips Facebook above 5 ads going live, not above 5 selected', () => {
    const five = ['1', '2', '3', '4', '5'].map((id) => item(id));
    expect(summarizeBulkPublish([...five, item('6', { kind: 'preview' })], false).skipsFacebook).toBe(false);
    expect(summarizeBulkPublish([...five, item('6', { kind: 'preview' })], true).skipsFacebook).toBe(true);
  });
});

describe('BulkPublishRequestDto', () => {
  const errors = (count: number, extra: object = { includePreviewOnly: false }) =>
    validate(plainToInstance(BulkPublishRequestDto, { listingIds: Array.from({ length: count }, (_, i) => `l${i}`), ...extra }));

  it('takes 1 to 50 ads and needs the Preview choice spelled out', async () => {
    expect(await errors(50)).toHaveLength(0);
    expect(await errors(51)).toHaveLength(1);
    expect(await errors(0)).toHaveLength(1);
    expect(await errors(1, {})).toHaveLength(1);
  });
});

function setup(rows: (Partial<BulkPublishFacts> & { id: string; openOrder?: boolean })[]) {
  const ads = new Map(
    rows.map((r) => [
      r.id,
      {
        title: `Ad ${r.id}`,
        category: 'apartment',
        ...pending,
        ...r,
        owner: { deletedAt: r.ownerDeleted ? new Date() : null },
        payments: r.openOrder ? [{ id: 'pay' }] : [],
      },
    ]),
  );
  const prisma = {
    listing: {
      findMany: jest.fn(({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve(where.id.in.flatMap((id) => (ads.has(id) ? [ads.get(id)] : [])).reverse()),
      ),
      findUnique: jest.fn(({ where }: { where: { id: string } }) => Promise.resolve(ads.get(where.id) ?? null)),
    },
    listingEditLog: { create: jest.fn().mockResolvedValue({}) },
    payment: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
  };
  const completePendingPublish = jest.fn().mockResolvedValue(true);
  const service = Object.create(AdminService.prototype) as AdminService;
  const sendNote = jest.fn().mockResolvedValue(undefined);
  Object.assign(service, {
    prisma,
    listingsService: { completePendingPublish, findOne: jest.fn().mockResolvedValue({ id: 'a' }) },
    platformFeeSettingsService: {
      getSettings: jest.fn().mockResolvedValue({
        propertyListingFee: 99, coworkingPgStorageListingFee: 0, furnitureInteriorsListingFee: 0, allowLivePublishWithPendingPayment: false,
      }),
    },
    logger: { log: jest.fn(), warn: jest.fn(), error: jest.fn() },
    sendModerationMessage: sendNote,
  });
  return { service, prisma, completePendingPublish, sendNote };
}

describe('AdminService.checkBulkPublish', () => {
  it('reports each ad once, in the order selected, with its fee and any open payment', async () => {
    const { service, completePendingPublish } = setup([
      { id: 'a', openOrder: true },
      { id: 'b', publishState: 'scheduled' },
    ]);
    const { items } = await service.checkBulkPublish(['a', 'b', 'a', 'gone']);
    expect(items).toEqual([
      { listingId: 'a', title: 'Ad a', kind: 'payment', skipReason: null, fee: 99, checkoutOpenedRecently: true },
      { listingId: 'b', title: 'Ad b', kind: 'scheduled', skipReason: null, fee: 0, checkoutOpenedRecently: false },
      { listingId: 'gone', title: 'gone', kind: null, skipReason: 'No longer exists', fee: 0, checkoutOpenedRecently: false },
    ]);
    expect(completePendingPublish).not.toHaveBeenCalled();
  });
});

describe('AdminService.bulkPublish', () => {
  it('publishes what it may, reports the rest, and leaves Preview ads alone without the tick', async () => {
    const { service, completePendingPublish } = setup([{ id: 'a' }, { id: 'p', previewOnly: true }, { id: 'f', moderationState: 'flagged' }]);
    const result = await service.bulkPublish(['a', 'p', 'f'], false, 'admin1');
    expect(completePendingPublish.mock.calls).toEqual([['a', undefined, 'staff', { skipFacebook: false }]]);
    expect(result).toEqual({
      sent: 1,
      failed: 2,
      results: [
        { listingId: 'a', success: true },
        { listingId: 'p', success: false, error: 'Only saved at Preview, never posted by the seller' },
        { listingId: 'f', success: false, error: 'Flagged' },
      ],
    });
  });

  it('publishes Preview ads with the tick', async () => {
    const { service, sendNote } = setup([{ id: 'p', previewOnly: true }]);
    expect((await service.bulkPublish(['p'], true, 'admin1')).sent).toBe(1);
    expect(sendNote).toHaveBeenCalledWith('p', 'admin1', expect.stringContaining('before you posted it'));
  });

  it('carries on past an ad that fails, without leaking the error', async () => {
    const { service, completePendingPublish } = setup([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
    completePendingPublish.mockResolvedValueOnce(true).mockRejectedValueOnce(new Error('db down')).mockResolvedValueOnce(true);
    const result = await service.bulkPublish(['a', 'b', 'c'], false, 'admin1');
    expect(result.sent).toBe(2);
    expect(result.results[1]).toEqual({ listingId: 'b', success: false, error: 'Something went wrong, try again' });
  });

  it('records who waived it and closes the unpaid order', async () => {
    const { service, prisma } = setup([{ id: 'a' }]);
    await service.bulkPublish(['a'], false, 'admin1');
    expect(prisma.listingEditLog.create).toHaveBeenCalledWith({
      data: {
        listingId: 'a', actorType: 'admin', actorId: 'admin1', action: 'published_by_staff',
        changes: { publishState: { before: 'pending_checkout', after: 'live' } },
      },
    });
    expect(prisma.payment.updateMany).toHaveBeenCalledWith({
      where: { listingId: 'a', purpose: 'listing_publish', status: 'created' },
      data: { status: 'failed' },
    });
  });

  it('leaves no note or history when someone else put the ad live first', async () => {
    const { service, prisma, completePendingPublish, sendNote } = setup([{ id: 'a' }]);
    completePendingPublish.mockResolvedValue(false);
    expect((await service.bulkPublish(['a'], false, 'admin1')).results).toEqual([{ listingId: 'a', success: false, error: 'Already live' }]);
    expect(prisma.listingEditLog.create).not.toHaveBeenCalled();
    expect(sendNote).not.toHaveBeenCalled();
  });

  it('still counts an ad as published when only its note fails', async () => {
    const { service, sendNote } = setup([{ id: 'a' }]);
    sendNote.mockRejectedValue(new Error('thread'));
    expect((await service.bulkPublish(['a'], false, 'admin1')).sent).toBe(1);
  });

  it('skips the Facebook post for a batch of more than 5', async () => {
    const ids = ['1', '2', '3', '4', '5', '6'];
    const { service, completePendingPublish } = setup(ids.map((id) => ({ id })));
    await service.bulkPublish(ids, false, 'admin1');
    expect(completePendingPublish).toHaveBeenCalledTimes(6);
    expect(completePendingPublish).toHaveBeenLastCalledWith('6', undefined, 'staff', { skipFacebook: true });
  });
});
