import { DEFAULT_UNPAID_AD_RELEASE_SETTINGS, autoReleaseTime, unpaidAdReleaseProblem } from '@bhavano/types/unpaidAdRelease';
import { UnpaidAdAutoReleaseJob } from './unpaid-ad-auto-release.job';
import { UnpaidAdReleaseSettingsService } from './unpaid-ad-release-settings.service';
import type { ListingsService } from '../listings/listings.service';
import type { NotificationsService } from '../notifications/notifications.service';
import type { PrismaService } from '../prisma/prisma.service';

const hour = 3_600_000;
// 09:00 UTC is 14:30 IST, inside the sending hours.
const now = new Date('2026-12-25T09:00:00Z');
const on = { ...DEFAULT_UNPAID_AD_RELEASE_SETTINGS, autoReleaseEnabled: true, autoReleaseFrom: '2026-12-20T00:00:00.000Z' };

const ad = (id: string) => ({
  id,
  title: 'Nice flat',
  ownerId: `owner-${id}`,
  createdAt: new Date(now.getTime() - 80 * hour),
  owner: { id: `owner-${id}`, email: 'a@example.com', phone: null, name: 'Ravi' },
});

function makeJob(ads: ReturnType<typeof ad>[], settings = on, postedAnother = 0) {
  const prisma = {
    listing: { findMany: jest.fn().mockResolvedValue(ads), count: jest.fn().mockResolvedValue(postedAnother) },
    listingEditLog: { create: jest.fn().mockResolvedValue({}) },
    listingNotificationLog: { create: jest.fn().mockResolvedValue({}) },
    payment: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
  };
  const listings = { completePendingPublish: jest.fn().mockResolvedValue(true) };
  const notifications = { notifyListingApproved: jest.fn().mockResolvedValue('email') };
  const settingsService = { getSettings: jest.fn().mockResolvedValue(settings) };
  const job = new UnpaidAdAutoReleaseJob(
    prisma as unknown as PrismaService,
    listings as unknown as ListingsService,
    notifications as unknown as NotificationsService,
    settingsService as unknown as UnpaidAdReleaseSettingsService,
  );
  return { job, prisma, listings, notifications };
}

describe('UnpaidAdAutoReleaseJob', () => {
  it('does nothing while automatic release is off', async () => {
    const { job, prisma } = makeJob([ad('a')], { ...on, autoReleaseEnabled: false });
    expect(await job.releaseDue(now)).toBe(0);
    expect(prisma.listing.findMany).not.toHaveBeenCalled();
  });

  it('does nothing outside the sending hours', async () => {
    const { job, prisma } = makeJob([ad('a')]);
    // 18:00 UTC is 23:30 IST.
    expect(await job.releaseDue(new Date('2026-12-25T18:00:00Z'))).toBe(0);
    expect(prisma.listing.findMany).not.toHaveBeenCalled();
  });

  it('asks only for ads past the wait and saved since it was switched on, without preview-only ads by default', async () => {
    const { job, prisma } = makeJob([]);
    await job.releaseDue(now);
    const { where } = prisma.listing.findMany.mock.calls[0][0];
    expect(where.createdAt).toEqual({ gte: new Date(on.autoReleaseFrom), lte: new Date(now.getTime() - 72 * hour) });
    expect(where).toMatchObject({ publishState: 'pending_checkout', status: 'active', moderationState: 'approved', photosPending: false, previewOnly: false });
  });

  it('includes preview-only ads when the admin says so', async () => {
    const { job, prisma } = makeJob([], { ...on, autoReleaseIncludePreviewOnly: true });
    await job.releaseDue(now);
    expect(prisma.listing.findMany.mock.calls[0][0].where.previewOnly).toBeUndefined();
  });

  it('publishes, records it as automatic, closes the unpaid order and tells the seller', async () => {
    const { job, prisma, listings, notifications } = makeJob([ad('a')]);
    expect(await job.releaseDue(now)).toBe(1);
    expect(listings.completePendingPublish).toHaveBeenCalledWith('a', undefined, 'auto', { skipFacebook: false });
    expect(prisma.listingEditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ actorType: 'system', action: 'published_automatically' }),
    });
    expect(prisma.payment.updateMany).toHaveBeenCalled();
    expect(notifications.notifyListingApproved).toHaveBeenCalled();
  });

  it('leaves an ad alone when the seller has posted another since', async () => {
    const { job, listings } = makeJob([ad('a')], on, 1);
    expect(await job.releaseDue(now)).toBe(0);
    expect(listings.completePendingPublish).not.toHaveBeenCalled();
  });

  it('skips the Facebook Page post for a large batch', async () => {
    const { job, listings } = makeJob(['a', 'b', 'c', 'd', 'e', 'f'].map(ad));
    await job.releaseDue(now);
    expect(listings.completePendingPublish).toHaveBeenCalledWith('a', undefined, 'auto', { skipFacebook: true });
  });
});

describe('unpaid ad settings', () => {
  it('accepts the defaults and refuses nudges too close together or a release under a day', () => {
    expect(unpaidAdReleaseProblem(DEFAULT_UNPAID_AD_RELEASE_SETTINGS)).toBeNull();
    expect(unpaidAdReleaseProblem({ ...DEFAULT_UNPAID_AD_RELEASE_SETTINGS, nudge2AfterHours: 4 })).toMatch(/apart/);
    expect(unpaidAdReleaseProblem({ ...DEFAULT_UNPAID_AD_RELEASE_SETTINGS, autoReleaseAfterHours: 12 })).toMatch(/between/);
  });

  it('gives no go-live time to an ad saved before release was switched on, or saved at Preview when those are excluded', () => {
    expect(autoReleaseTime(new Date('2026-12-19T00:00:00Z'), false, on)).toBeNull();
    expect(autoReleaseTime(new Date('2026-12-21T00:00:00Z'), true, on)).toBeNull();
    expect(autoReleaseTime(new Date('2026-12-21T00:00:00Z'), false, on)).toEqual(new Date('2026-12-24T00:00:00Z'));
  });

  it('stamps the switch-on time once, so later saves do not move it', async () => {
    const row = (autoReleaseEnabled: boolean, autoReleaseFrom: Date | null) => ({
      ...DEFAULT_UNPAID_AD_RELEASE_SETTINGS,
      autoReleaseEnabled,
      autoReleaseFrom,
    });
    const save = async (current: ReturnType<typeof row> | null) => {
      const upsert = jest.fn().mockImplementation(({ create }) => Promise.resolve(create));
      const prisma = { unpaidAdReleaseSetting: { findUnique: jest.fn().mockResolvedValue(current), upsert } };
      const service = new UnpaidAdReleaseSettingsService(prisma as unknown as PrismaService);
      return (await service.updateSettings({ ...DEFAULT_UNPAID_AD_RELEASE_SETTINGS, autoReleaseEnabled: true }, now)).autoReleaseFrom;
    };
    expect(await save(null)).toBe(now.toISOString());
    const earlier = new Date('2026-12-01T00:00:00Z');
    expect(await save(row(true, earlier))).toBe(earlier.toISOString());
    expect(await save(row(false, earlier))).toBe(now.toISOString());
  });
});
