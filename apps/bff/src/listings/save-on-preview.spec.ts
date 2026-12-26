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

const noPhotos = { ...input, photos: [] } as unknown as CreateListingInput;

/** docs/plans/save-ad-add-photos-later.md */
describe('saving an ad to add photos later', () => {
  type Held = Record<string, unknown>;
  const held: Held = { id: 'l1', ownerId: 'u1', category: 'apartment', status: 'active', moderationState: 'approved', publishState: 'pending_checkout', previewOnly: true, photosPending: true };

  it('saves it without photos, hidden and marked as waiting for them', async () => {
    const { service, internals } = makeService();
    await service.create(noPhotos, 'u1', undefined, undefined, undefined, true, true);
    const [{ listingData }] = internals.insertListingWithMedia.mock.calls[0] as [{ listingData: Held }];
    expect(listingData).toMatchObject({ publishState: 'pending_checkout', previewOnly: true, photosPending: true, publishedAt: null });
  });

  it('is an ordinary Preview save when the photos are there after all', async () => {
    const { service, internals } = makeService();
    await service.create(input, 'u1', undefined, undefined, undefined, true, true);
    const [{ listingData }] = internals.insertListingWithMedia.mock.calls[0] as [{ listingData: Held }];
    expect(listingData).toMatchObject({ photosPending: false, previewOnly: true });
  });

  it('still refuses to post, or save at Preview, without photos', async () => {
    const { service } = makeService();
    await expect(service.create(noPhotos, 'u1')).rejects.toThrow('At least 3 photos are required');
    await expect(service.create(noPhotos, 'u1', undefined, undefined, undefined, true)).rejects.toThrow('At least 3 photos are required');
  });

  it('never goes live while it waits, whoever asks', async () => {
    const { service, internals } = makeService({ existing: held });
    for (const by of ['seller', 'staff', 'auto', 'payment'] as const) {
      expect(await service.completePendingPublish('l1', undefined, by)).toBe(false);
    }
    expect(internals.runPostLiveSideEffects).not.toHaveBeenCalled();
    await expect(service.markSubmitted(held as never)).rejects.toThrow('Add at least 3 photos first');
  });

  function finishing(photos: number, opts: { fee?: number; flipped?: number; slotsFull?: boolean } = {}) {
    const { service, prisma, slots } = makeService();
    const updateMany = jest.fn().mockResolvedValue({ count: opts.flipped ?? 1 });
    Object.assign(prisma.listing, { updateMany });
    const fee = opts.fee ?? 0;
    Object.assign(prisma, {
      listingPhoto: { count: jest.fn().mockResolvedValue(photos) },
      platformFeeSetting: {
        findUnique: jest.fn().mockResolvedValue({
          propertyListingFee: fee,
          coworkingPgStorageListingFee: fee,
          furnitureInteriorsListingFee: fee,
          allowLivePublishWithPendingPayment: false,
        }),
      },
    });
    if (opts.slotsFull) slots.assertCanPublish.mockRejectedValue(new Error('limit reached'));
    const publish = jest.spyOn(service, 'completePendingPublish').mockResolvedValue(true);
    const run = () => (service as unknown as { finishPhotosPending: (l: unknown) => Promise<void> }).finishPhotosPending(held);
    return { run, publish, updateMany };
  }

  it('goes live with the third photo when it owes nothing', async () => {
    const early = finishing(2);
    await early.run();
    expect(early.updateMany).not.toHaveBeenCalled();
    expect(early.publish).not.toHaveBeenCalled();

    const done = finishing(3);
    await done.run();
    expect(done.updateMany).toHaveBeenCalledWith({ where: { id: 'l1', photosPending: true }, data: { photosPending: false } });
    expect(done.publish).toHaveBeenCalledWith('l1');
  });

  it('waits for its fee instead when one is due', async () => {
    const { run, publish, updateMany } = finishing(3, { fee: 99 });
    await run();
    expect(updateMany).toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });

  it('finishes once when photos arrive together, and keeps the photos when the ad limit is reached', async () => {
    const second = finishing(3, { flipped: 0 });
    await second.run();
    expect(second.publish).not.toHaveBeenCalled();
    const full = finishing(3, { slotsFull: true });
    await expect(full.run()).resolves.toBeUndefined();
    expect(full.publish).not.toHaveBeenCalled();
  });

  it('sends the link once, and logs it as the first reminder', async () => {
    const { service, prisma } = makeService();
    const count = jest.fn().mockResolvedValue(0);
    const createMany = jest.fn();
    const notify = jest.fn().mockResolvedValue([{ channel: 'whatsapp', messageId: 'm1' }]);
    Object.assign(prisma, { listingNotificationLog: { count, createMany } });
    Object.assign(service, { notificationsService: { notifyPendingCheckoutReminder: notify } });
    const send = () => (service as unknown as { sendPhotosLink: (...a: string[]) => Promise<void> }).sendPhotosLink('l1', 'Flat', 'u1');
    await send();
    expect(notify).toHaveBeenCalledWith('u1', expect.anything(), 'Flat', 'l1', true, 1, null, true);
    expect(createMany).toHaveBeenCalledWith({
      data: [{ listingId: 'l1', kind: 'pending_checkout_reminder', channel: 'whatsapp', providerMessageId: 'm1' }],
    });
    count.mockResolvedValue(1);
    await send();
    expect(notify).toHaveBeenCalledTimes(1);
  });
});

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

/** docs/plans/count-saved-ads-in-google-ads.md */
describe('telling Google Ads about a saved ad', () => {
  const row = {
    id: 'l1', ownerId: 'u1', category: 'plot', transactionType: 'sell', status: 'active', moderationState: 'approved',
    publishState: 'pending_checkout',     createdAt: new Date('2026-12-26T06:00:00Z'), publishedAt: null, postAdReportedAt: null, adsTrackingRefused: false,
  };
  const seller = { deletedAt: null, phone: '9876543210', email: null, acquisitionGclid: 'g1', sellerType: 'owner' };

  function reporting(opts: { on?: boolean; accepted?: boolean; fee?: number; row?: object; existing?: Record<string, unknown> } = {}) {
    const made = makeService({ existing: opts.existing, fee: opts.fee });
    const upload = jest.fn().mockResolvedValue(opts.accepted ?? true);
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    Object.assign(made.service, {
      googleAdsConversionProvider: { uploadClickConversion: upload },
      config: { get: (name: string) => (name === 'GOOGLE_ADS_COUNT_SAVED_ADS' && opts.on !== false ? 'true' : undefined) },
    });
    made.prisma.user.findUnique.mockResolvedValue(seller);
    made.prisma.listing.findUniqueOrThrow.mockResolvedValue({ ...row, ...opts.row });
    Object.assign(made.prisma.listing, { updateMany });
    const preview = (tracking?: boolean) => made.service.create(input, 'u1', tracking, undefined, undefined, true);
    return { ...made, upload, updateMany, preview };
  }
  const settled = () => new Promise((resolve) => setImmediate(resolve));
  const savedData = (internals: Record<string, jest.Mock>) =>
    (internals.insertListingWithMedia.mock.calls[0] as [{ listingData: Record<string, unknown> }])[0].listingData;

  it('reports an ad saved at Preview, dated when it was saved, and remembers that it did', async () => {
    const { preview, upload, updateMany } = reporting();
    await preview();
    await settled();
    expect(upload).toHaveBeenCalledTimes(1);
    expect(upload).toHaveBeenCalledWith(
      expect.objectContaining({ gclid: 'g1', transactionId: 'listing-l1', eventTimestamp: row.createdAt }),
    );
    expect(updateMany).toHaveBeenCalledWith({ where: { id: 'l1' }, data: { postAdReportedAt: expect.any(Date) } });
  });

  it('reports an ad posted and waiting for its fee', async () => {
    const { service, upload } = reporting({ fee: 99 });
    await service.create(input, 'u1');
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('does nothing at saving while the setting is off', async () => {
    const { preview, upload } = reporting({ on: false });
    await preview();
    expect(upload).not.toHaveBeenCalled();
  });

  it('reports it once: not when saved again, nor when it goes live', async () => {
    const { service, preview, upload } = reporting({ existing: saved, row: { postAdReportedAt: new Date() } });
    await preview();
    const report = (service as unknown as { reportPostAd: (...a: unknown[]) => void }).reportPostAd.bind(service);
    report({ ...row, postAdReportedAt: new Date() }, seller, undefined, false);
    expect(upload).not.toHaveBeenCalled();
  });

  it('leaves a report that failed to be tried again at go-live', async () => {
    const { preview, upload, updateMany } = reporting({ accepted: false });
    await preview();
    await settled();
    expect(upload).toHaveBeenCalledTimes(1);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('keeps a refusal of tracking with the ad, whatever the setting, and never clears it', async () => {
    for (const on of [true, false]) {
      const { preview, upload, internals } = reporting({ on });
      await preview(false);
      expect(upload).not.toHaveBeenCalled();
      expect(savedData(internals).adsTrackingRefused).toBe(true);
    }
    const allowed = reporting();
    await allowed.preview();
    expect(savedData(allowed.internals).adsTrackingRefused).toBeUndefined();
  });

  it('does not report a refused ad when something else puts it live later', () => {
    const { service, upload } = reporting();
    const report = (service as unknown as { reportPostAd: (...a: unknown[]) => void }).reportPostAd.bind(service);
    report({ ...row, adsTrackingRefused: true }, seller, undefined, false);
    expect(upload).not.toHaveBeenCalled();
    report(row, seller, undefined, true);
    expect(upload).not.toHaveBeenCalled();
    report(row, seller, undefined, false);
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('waits for the photos of an ad saved to add them later', async () => {
    const { service, prisma, upload } = reporting();
    await service.saveForPhotosLater(noPhotos, 'u1');
    expect(upload).not.toHaveBeenCalled();

    Object.assign(prisma, {
      listingPhoto: { count: jest.fn().mockResolvedValue(3) },
      platformFeeSetting: {
        findUnique: jest.fn().mockResolvedValue({
          propertyListingFee: 99, coworkingPgStorageListingFee: 99, furnitureInteriorsListingFee: 99, allowLivePublishWithPendingPayment: false,
        }),
      },
    });
    await (service as unknown as { finishPhotosPending: (l: unknown) => Promise<void> }).finishPhotosPending({ ...row, photosPending: true });
    expect(upload).toHaveBeenCalledTimes(1);
  });
});
