import { DEFAULT_UNPAID_AD_RELEASE_SETTINGS } from '@bhavano/types/unpaidAdRelease';
import { PendingCheckoutReminderJob } from './pending-checkout-reminder.job';
import type { UnpaidAdReleaseSettingsService } from './unpaid-ad-release-settings.service';
import type { NotificationsService } from '../notifications/notifications.service';
import type { PrismaService } from '../prisma/prisma.service';

describe('PendingCheckoutReminderJob', () => {
  const now = new Date('2026-10-10T03:30:00Z');
  const hour = 3_600_000;
  const MIN_AGE_HOURS = 3;

  // 5h old, not 3h — deliberately well past the old closed-band design's 3-4h window, to pin
  // down that the open-ended query (see the job's own MIN_AGE_HOURS comment) really does catch a
  // listing that's been stuck far longer than one hourly cycle, not just one freshly crossing
  // the 3h mark.
  function stubListing(overrides: Record<string, unknown> = {}) {
    return {
      id: 'listing1',
      ownerId: 'owner1',
      title: 'Nice flat',
      previewOnly: false,
      photosPending: false,
      createdAt: new Date(now.getTime() - 5 * hour),
      owner: {
        id: 'owner1',
        email: 'owner@example.com',
        phone: null,
        name: 'Ravi',
      },
      ...overrides,
    };
  }

  function makeJob(listings: ReturnType<typeof stubListing>[]) {
    const prisma = {
      // First call is stage 1 (the 3h reminder); the follow-up stages find nothing unless a test says so.
      listing: { findMany: jest.fn().mockResolvedValueOnce(listings).mockResolvedValue([]) },
      listingNotificationLog: { createMany: jest.fn().mockResolvedValue({}), count: jest.fn().mockResolvedValue(0) },
    };
    // Owner has posted no other ad since, unless a test says otherwise.
    (prisma.listing as Record<string, jest.Mock>).count = jest.fn().mockResolvedValue(0);
    const notifications = {
      notifyPendingCheckoutReminder: jest.fn().mockResolvedValue([{ channel: 'email' }]),
    };
    const job = new PendingCheckoutReminderJob(
      prisma as unknown as PrismaService,
      notifications as unknown as NotificationsService,
      { getSettings: async () => DEFAULT_UNPAID_AD_RELEASE_SETTINGS } as unknown as UnpaidAdReleaseSettingsService,
    );
    return { job, prisma, notifications };
  }

  it('looks only at currently-pending-checkout listings between 3h and 7 days old with no existing reminder log', async () => {
    const { job, prisma } = makeJob([]);
    await job.sendReminders(now);
    const cutoff = new Date(now.getTime() - MIN_AGE_HOURS * hour);
    const oldest = new Date(now.getTime() - 7 * 24 * hour);
    expect(prisma.listing.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          publishState: 'pending_checkout',
          status: 'active',
          moderationState: 'approved',
          createdAt: { lte: cutoff, gte: oldest },
          notificationLogs: { none: { kind: 'pending_checkout_reminder' } },
        },
      }),
    );
  });

  it('sends the reminder and logs one row per channel for a listing stuck well past the 3h mark', async () => {
    const { job, notifications, prisma } = makeJob([stubListing()]);
    await job.sendReminders(now);
    expect(notifications.notifyPendingCheckoutReminder).toHaveBeenCalledWith(
      'owner1',
      expect.objectContaining({ id: 'owner1' }),
      'Nice flat',
      'listing1',
      false,
      1,
      null,
      false,
    );
    expect(prisma.listingNotificationLog.createMany).toHaveBeenCalledWith({
      data: [
        {
          listingId: 'listing1',
          kind: 'pending_checkout_reminder',
          channel: 'email',
          providerMessageId: null,
        },
      ],
    });
  });

  it('writes one row per channel when the owner was reached on more than one', async () => {
    const { job, prisma, notifications } = makeJob([stubListing()]);
    notifications.notifyPendingCheckoutReminder.mockResolvedValue([
      { channel: 'push' },
      { channel: 'email' },
      { channel: 'whatsapp' },
    ]);
    await job.sendReminders(now);
    expect(prisma.listingNotificationLog.createMany).toHaveBeenCalledWith({
      data: [
        { listingId: 'listing1', kind: 'pending_checkout_reminder', channel: 'push', providerMessageId: null },
        { listingId: 'listing1', kind: 'pending_checkout_reminder', channel: 'email', providerMessageId: null },
        { listingId: 'listing1', kind: 'pending_checkout_reminder', channel: 'whatsapp', providerMessageId: null },
      ],
    });
  });

  it('does not write any log row when no channel reached the owner', async () => {
    const { job, prisma, notifications } = makeJob([stubListing()]);
    notifications.notifyPendingCheckoutReminder.mockResolvedValue([]);
    await job.sendReminders(now);
    expect(prisma.listingNotificationLog.createMany).not.toHaveBeenCalled();
  });

  it('continues to the next listing if one throws', async () => {
    const { job, prisma, notifications } = makeJob([
      stubListing({ id: 'bad' }),
      stubListing({ id: 'good' }),
    ]);
    notifications.notifyPendingCheckoutReminder
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce([{ channel: 'whatsapp' }]);
    await job.sendReminders(now);
    expect(prisma.listingNotificationLog.createMany).toHaveBeenCalledTimes(1);
    expect(prisma.listingNotificationLog.createMany).toHaveBeenCalledWith({
      data: [
        {
          listingId: 'good',
          kind: 'pending_checkout_reminder',
          channel: 'whatsapp',
          providerMessageId: null,
        },
      ],
    });
  });

  it('the window runs from 3h to 7 days: a missed hourly run is still caught, a weeks-old ad is not', async () => {
    // Pins both boundary timestamps explicitly so a future edit to MIN_AGE_HOURS / MAX_AGE_DAYS,
    // or a regression back to a 1-hour closed band, is caught by a changed assertion here.
    const { job, prisma } = makeJob([]);
    await job.sendReminders(now);
    const [[call]] = (prisma.listing.findMany as jest.Mock).mock.calls.map((args: unknown[]) => args);
    const where = (call as { where: { createdAt: { lte: Date; lt?: Date; gte?: Date } } }).where;
    expect(where.createdAt.lte.toISOString()).toBe(new Date(now.getTime() - 3 * hour).toISOString());
    expect(where.createdAt.lt).toBeUndefined();
    expect(where.createdAt.gte?.toISOString()).toBe(new Date(now.getTime() - 7 * 24 * hour).toISOString());
  });

  it('sends nothing at night (before 09:00 or from 21:00 market time)', async () => {
    const { job, prisma } = makeJob([stubListing()]);
    await job.sendReminders(new Date('2026-10-09T20:30:00Z')); // 02:00 IST
    await job.sendReminders(new Date('2026-10-10T15:30:00Z')); // 21:00 IST
    expect(prisma.listing.findMany).not.toHaveBeenCalled();
  });

  it('sends at 20:59 IST, the last daytime minute', async () => {
    const { job, prisma } = makeJob([]);
    await job.sendReminders(new Date('2026-10-10T15:29:00Z'));
    expect(prisma.listing.findMany).toHaveBeenCalled();
  });

  it('queries the follow-ups by the set hours after saving and the previous stage log row, each sent once', async () => {
    const { job, prisma } = makeJob([]);
    await job.sendReminders(now);
    const calls = (prisma.listing.findMany as jest.Mock).mock.calls.map((args: unknown[]) => args[0] as { where: unknown });
    expect(calls).toHaveLength(3);
    const followUp = (hours: number, after: string, kind: string) => ({
      publishState: 'pending_checkout',
      status: 'active',
      moderationState: 'approved',
      createdAt: { lte: new Date(now.getTime() - hours * hour), gte: new Date(now.getTime() - 7 * 24 * hour) },
      AND: [
        { notificationLogs: { some: { kind: after, sentAt: { lte: new Date(now.getTime() - 6 * hour) } } } },
        { notificationLogs: { none: { kind } } },
      ],
    });
    expect(calls[1].where).toEqual(followUp(24, 'pending_checkout_reminder', 'pending_checkout_reminder_2'));
    expect(calls[2].where).toEqual(followUp(72, 'pending_checkout_reminder_2', 'pending_checkout_reminder_3'));
  });

  it('sends a follow-up with its stage number and logs it under that stage kind', async () => {
    const { job, prisma, notifications } = makeJob([]);
    (prisma.listing.findMany as jest.Mock)
      .mockReset()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([stubListing({ id: 'l2', previewOnly: true })])
      .mockResolvedValueOnce([stubListing({ id: 'l3' })]);
    await job.sendReminders(now);
    expect(notifications.notifyPendingCheckoutReminder).toHaveBeenNthCalledWith(
      1, 'owner1', expect.anything(), 'Nice flat', 'l2', true, 2, null, false,
    );
    expect(notifications.notifyPendingCheckoutReminder).toHaveBeenNthCalledWith(
      2, 'owner1', expect.anything(), 'Nice flat', 'l3', false, 3, null, false,
    );
    expect(prisma.listingNotificationLog.createMany).toHaveBeenNthCalledWith(1, {
      data: [{ listingId: 'l2', kind: 'pending_checkout_reminder_2', channel: 'email', providerMessageId: null }],
    });
    expect(prisma.listingNotificationLog.createMany).toHaveBeenNthCalledWith(2, {
      data: [{ listingId: 'l3', kind: 'pending_checkout_reminder_3', channel: 'email', providerMessageId: null }],
    });
  });

  it('says an ad waiting for photos needs photos, and never that it goes live by itself', async () => {
    const { job, notifications } = makeJob([stubListing({ previewOnly: true, photosPending: true })]);
    await job.sendReminders(now);
    expect(notifications.notifyPendingCheckoutReminder).toHaveBeenCalledWith('owner1', expect.anything(), 'Nice flat', 'listing1', true, 1, null, true);
  });

  it('skips (and does not log) an ad whose owner has published a different ad since saving it', async () => {
    const listing = stubListing();
    const { job, prisma, notifications } = makeJob([listing]);
    (prisma.listing as unknown as { count: jest.Mock }).count.mockResolvedValue(1);
    await job.sendReminders(now);
    expect((prisma.listing as unknown as { count: jest.Mock }).count).toHaveBeenCalledWith({
      where: { ownerId: 'owner1', id: { not: 'listing1' }, publishedAt: { gte: listing.createdAt } },
    });
    expect(notifications.notifyPendingCheckoutReminder).not.toHaveBeenCalled();
    expect(prisma.listingNotificationLog.createMany).not.toHaveBeenCalled();
  });

  it('does not repeat a stage that staff sent after the run read the ad', async () => {
    const { job, prisma, notifications } = makeJob([stubListing()]);
    prisma.listingNotificationLog.count.mockResolvedValue(1);
    await job.sendReminders(now);
    expect(notifications.notifyPendingCheckoutReminder).not.toHaveBeenCalled();
  });

  describe('sendNow', () => {
    const log = (kind: string, hoursAgo: number) => ({ kind, sentAt: new Date(now.getTime() - hoursAgo * hour) });
    function makeSendNow(ads: Record<string, unknown>[]) {
      const made = makeJob([]);
      const byId = new Map(
        ads.map((ad) => {
          const row = {
            ...stubListing(), publishState: 'pending_checkout', status: 'active', moderationState: 'approved',
            notificationLogs: [], payments: [], ...ad,
          };
          return [row.id, row] as const;
        }),
      );
      const findUnique = jest.fn(({ where }: { where: { id: string } }) => Promise.resolve(byId.get(where.id) ?? null));
      (made.prisma.listing as Record<string, unknown>).findUnique = findUnique;
      return made;
    }

    it.each([
      ['first', [], 1, 'pending_checkout_reminder'],
      ['second', [log('pending_checkout_reminder', 13)], 2, 'pending_checkout_reminder_2'],
      ['third', [log('pending_checkout_reminder', 60), log('pending_checkout_reminder_2', 13)], 3, 'pending_checkout_reminder_3'],
    ])('sends the %s reminder next and logs it', async (_name, notificationLogs, stage, kind) => {
      const { job, prisma, notifications } = makeSendNow([{ id: 'a', notificationLogs }]);
      expect(await job.sendNow(['a', 'a'], now)).toEqual({ sent: 1, failed: 0, results: [{ listingId: 'a', success: true }] });
      expect(notifications.notifyPendingCheckoutReminder).toHaveBeenCalledWith('owner1', expect.anything(), 'Nice flat', 'a', false, stage, null, false);
      expect(prisma.listingNotificationLog.createMany).toHaveBeenCalledWith({
        data: [{ listingId: 'a', kind, channel: 'email', providerMessageId: null }],
      });
    });

    it.each([
      ['Not waiting for payment', { publishState: 'live' }],
      ['Flagged', { moderationState: 'flagged' }],
      ['Marked sold', { status: 'sold' }],
      ['The seller opened payment in the last 30 minutes', { payments: [{ id: 'p' }] }],
      ['Reminded in the last 12 hours', { notificationLogs: [log('pending_checkout_reminder', 11)] }],
      [
        'All 3 reminders have gone',
        { notificationLogs: [log('pending_checkout_reminder', 90), log('pending_checkout_reminder_2', 70), log('pending_checkout_reminder_3', 20)] },
      ],
    ])('skips: %s', async (error, over) => {
      const { job, notifications } = makeSendNow([{ id: 'a', ...over }]);
      expect((await job.sendNow(['a'], now)).results).toEqual([{ listingId: 'a', success: false, error }]);
      expect(notifications.notifyPendingCheckoutReminder).not.toHaveBeenCalled();
    });

    it('carries on past an ad that fails, one that is gone and one it cannot reach', async () => {
      const { job, notifications } = makeSendNow([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
      notifications.notifyPendingCheckoutReminder
        .mockRejectedValueOnce(new Error('smtp secret'))
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ channel: 'push' }]);
      const result = await job.sendNow(['a', 'gone', 'b', 'c'], now);
      expect(result.results.map((r) => r.error ?? 'ok')).toEqual([
        'Something went wrong, try again',
        'No longer exists',
        'No way to reach the seller: no app, email or phone we can use',
        'ok',
      ]);
    });

    it('sends once when two admins press it together', async () => {
      const { job, notifications } = makeSendNow([{ id: 'a' }]);
      const [first, second] = await Promise.all([job.sendNow(['a'], now), job.sendNow(['a'], now)]);
      expect(first.sent + second.sent).toBe(1);
      expect(notifications.notifyPendingCheckoutReminder).toHaveBeenCalledTimes(1);
    });

    it('refuses at night', async () => {
      const { job } = makeSendNow([{ id: 'a' }]);
      await expect(job.sendNow(['a'], new Date('2026-10-09T20:30:00Z'))).rejects.toThrow('between 9 am and 9 pm');
    });
  });
});
