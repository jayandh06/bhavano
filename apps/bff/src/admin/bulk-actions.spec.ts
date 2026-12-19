import { AdminService } from './admin.service';

function setup(rows: { id: string; status?: string; adminReviewed?: boolean }[]) {
  const ads = new Map(rows.map((r) => [r.id, { status: 'active', adminReviewed: false, ...r }]));
  const prisma = {
    listing: {
      findUnique: jest.fn(({ where }: { where: { id: string } }) => Promise.resolve(ads.get(where.id) ?? null)),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const setStatusAsAdmin = jest.fn().mockResolvedValue({});
  const sendNote = jest.fn().mockResolvedValue(undefined);
  const service = Object.create(AdminService.prototype) as AdminService;
  Object.assign(service, {
    prisma,
    listingsService: { setStatusAsAdmin },
    logger: { log: jest.fn(), warn: jest.fn(), error: jest.fn() },
    sendModerationMessage: sendNote,
  });
  return { service, prisma, setStatusAsAdmin, sendNote };
}

describe('AdminService.bulkMarkReviewed', () => {
  it('marks each ad once, skips reviewed and missing ones, and tells nobody', async () => {
    const { service, prisma, sendNote } = setup([{ id: 'a' }, { id: 'b', adminReviewed: true }]);
    expect(await service.bulkMarkReviewed(['a', 'b', 'a', 'gone'])).toEqual({
      sent: 1,
      failed: 2,
      results: [
        { listingId: 'a', success: true },
        { listingId: 'b', success: false, error: 'Already reviewed' },
        { listingId: 'gone', success: false, error: 'No longer exists' },
      ],
    });
    expect(prisma.listing.updateMany).toHaveBeenCalledTimes(1);
    expect(sendNote).not.toHaveBeenCalled();
  });
});

describe('AdminService.bulkDeactivate', () => {
  it('deactivates active ads with a note to the owner, and leaves sold, rented and deactivated ones alone', async () => {
    const { service, setStatusAsAdmin, sendNote } = setup([
      { id: 'a' },
      { id: 's', status: 'sold' },
      { id: 'd', status: 'deactivated' },
    ]);
    const { results } = await service.bulkDeactivate(['a', 's', 'd'], 'admin1');
    expect(results.map((r) => r.error ?? 'ok')).toEqual(['ok', 'Marked sold', 'Already deactivated']);
    expect(setStatusAsAdmin.mock.calls).toEqual([['a', 'deactivated', 'admin1']]);
    expect(sendNote).toHaveBeenCalledWith('a', 'admin1', 'Status changed to "deactivated" by an admin.');
  });

  it('carries on past a failure without leaking it, and counts an ad whose note failed', async () => {
    const { service, setStatusAsAdmin, sendNote } = setup([{ id: 'a' }, { id: 'b' }]);
    setStatusAsAdmin.mockRejectedValueOnce(new Error('db secret'));
    sendNote.mockRejectedValueOnce(new Error('thread'));
    expect((await service.bulkDeactivate(['a', 'b'], 'admin1')).results).toEqual([
      { listingId: 'a', success: false, error: 'Something went wrong, try again' },
      { listingId: 'b', success: true },
    ]);
  });
});
