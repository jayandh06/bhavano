import { BadRequestException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CreateListingInput } from '@bhavano/types';
import { ListingsService } from './listings.service';

/** Saving an ad when its seller reaches Preview: docs/plans/consolidate-fee-and-featured-placement.md */
function makeService(opts: { existing?: Record<string, unknown> | null; fee?: number; updated?: number } = {}) {
  const tx = {
    listing: { updateMany: jest.fn().mockResolvedValue({ count: opts.updated ?? 1 }) },
    user: { update: jest.fn() },
    listingPhoto: {
      findMany: jest.fn().mockResolvedValue([
        { photoNo: 1, hash: 'a' },
        { photoNo: 2, hash: 'b' },
      ]),
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    photoVariantJob: { deleteMany: jest.fn(), createMany: jest.fn() },
    listingVideo: { findMany: jest.fn().mockResolvedValue([]), deleteMany: jest.fn(), createMany: jest.fn() },
  };
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue({ deletedAt: null, phone: '9876543210', sellerType: 'owner' }) },
    listing: {
      findUnique: jest.fn().mockResolvedValue(opts.existing ?? null),
      findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'l1' }),
      update: jest.fn(),
    },
    $transaction: jest.fn((run: (client: typeof tx) => unknown) => run(tx)),
  };
  const slots = { assertCanPublish: jest.fn(), assertCanRenew: jest.fn() };
  const fee = opts.fee ?? 0;
  const service = new ListingsService(
    prisma as never,
    { moderate: jest.fn().mockResolvedValue({ ok: true }) } as never,
    { get: jest.fn() } as unknown as ConfigService,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    slots as never,
    {} as never,
    {} as never,
    {
      getSettings: jest.fn().mockResolvedValue({
        propertyListingFee: fee,
        coworkingPgStorageListingFee: fee,
        furnitureInteriorsListingFee: fee,
        allowLivePublishWithPendingPayment: false,
      }),
    } as never,
    {} as never,
    {} as never,
    {} as never,
  );
  const internals = service as unknown as Record<string, jest.Mock>;
  for (const name of [
    'assertMarketDeal',
    'assertValidAttributes',
    'assertValidPriceQualifier',
    'assertValidPrice',
    'assertPriceInRange',
    'assertBrokerageFitsPrice',
  ]) {
    internals[name] = jest.fn();
  }
  internals.normalizeAttributes = jest.fn().mockReturnValue({});
  internals.resolveListingPrice = jest.fn().mockReturnValue({ price: 100, priceUnit: null });
  internals.acceptVideosForOwner = jest.fn().mockResolvedValue([]);
  internals.insertListingWithMedia = jest.fn().mockResolvedValue({ id: 'l1' });
  internals.runPostLiveSideEffects = jest.fn().mockResolvedValue(undefined);
  internals.logEdit = jest.fn();
  internals.toDetailDto = jest.fn().mockReturnValue({ id: 'l1' });
  return { service, prisma, tx, slots, internals };
}

const input = {
  id: 'l1',
  category: 'apartment',
  transactionType: 'rent',
  price: 100,
  title: 'Two bedroom flat',
  cityId: 'c1',
  areaId: 'a1',
  description: 'Bright',
  photos: [
    { photoNo: 1, hash: 'a', ext: 'jpg' },
    { photoNo: 2, hash: 'b', ext: 'jpg' },
    { photoNo: 3, hash: 'c', ext: 'jpg' },
  ],
} as unknown as CreateListingInput;

const saved = { id: 'l1', ownerId: 'u1', publishState: 'pending_checkout', previewOnly: true };

describe('saving an ad at Preview', () => {
  it('holds it off the site even when nothing would have to be paid', async () => {
    const { service, internals } = makeService();
    await service.create(input, 'u1', undefined, undefined, undefined, true);

    const [{ listingData }] = internals.insertListingWithMedia.mock.calls[0] as [{ listingData: Record<string, unknown> }];
    expect(listingData.publishState).toBe('pending_checkout');
    expect(listingData.previewOnly).toBe(true);
    expect(listingData.publishedAt).toBeNull();
    expect(internals.runPostLiveSideEffects).not.toHaveBeenCalled();
  });

  it('publishes the saved ad, with its latest content, when posted with nothing to pay', async () => {
    const { service, tx, slots, internals } = makeService({ existing: saved });
    await service.create({ ...input, title: 'Edited title' }, 'u1');

    const [{ where, data }] = tx.listing.updateMany.mock.calls[0] as [
      { where: Record<string, unknown>; data: Record<string, unknown> },
    ];
    expect(where).toEqual({ id: 'l1', publishState: 'pending_checkout' });
    expect(data).toMatchObject({ title: 'Edited title', publishState: 'live', previewOnly: false });
    // Only the photo that was added is processed.
    expect(tx.listingPhoto.deleteMany).not.toHaveBeenCalled();
    expect(tx.listingPhoto.createMany).toHaveBeenCalledWith({
      data: [{ listingId: 'l1', photoNo: 3, hash: 'c', displayOrder: 3 }],
    });
    expect(internals.insertListingWithMedia).not.toHaveBeenCalled();
    expect(internals.runPostLiveSideEffects).toHaveBeenCalled();
    expect(slots.assertCanRenew).toHaveBeenCalledWith('u1', 'l1');
  });

  it('keeps it waiting when posted with a fee still to pay, as asked for rather than only previewed', async () => {
    const { service, tx, internals } = makeService({ existing: saved, fee: 50 });
    await service.create(input, 'u1');

    const [{ data }] = tx.listing.updateMany.mock.calls[0] as [{ data: Record<string, unknown> }];
    expect(data).toMatchObject({ publishState: 'pending_checkout', previewOnly: false });
    expect(internals.runPostLiveSideEffects).not.toHaveBeenCalled();
  });

  it('does not turn an ad already asked for back into a preview', async () => {
    const { service, tx } = makeService({ existing: { ...saved, previewOnly: false } });
    await service.create(input, 'u1', undefined, undefined, undefined, true);

    const [{ data }] = tx.listing.updateMany.mock.calls[0] as [{ data: Record<string, unknown> }];
    expect(data.previewOnly).toBe(false);
  });

  it('refuses to overwrite an ad that was paid for while it was being edited', async () => {
    const { service } = makeService({ existing: saved, updated: 0 });
    await expect(service.create(input, 'u1')).rejects.toThrow(ConflictException);
  });

  it('returns a live ad as it is', async () => {
    const { service, tx, internals } = makeService({ existing: { ...saved, publishState: 'live' } });
    await service.create(input, 'u1', undefined, undefined, undefined, true);
    expect(tx.listing.updateMany).not.toHaveBeenCalled();
    expect(internals.insertListingWithMedia).not.toHaveBeenCalled();
  });

  it("never writes over someone else's ad", async () => {
    const { service } = makeService({ existing: { ...saved, ownerId: 'someone-else' } });
    await expect(service.create(input, 'u1', undefined, undefined, undefined, true)).rejects.toThrow(BadRequestException);
  });
});
