import { BULK_IMPORT_OWNER_PHONE } from '../listings/bulk-import-owner';
import { setOwnerAlertSettings } from './owner-alert-settings';
import { OwnerAlertsService, type OwnerAlert } from './owner-alerts.service';

function setup(opts: { channels?: string[] | null; off?: string[]; phone?: string | null; email?: string | null; device?: boolean; whatsapp?: boolean; sms?: boolean; emailOk?: boolean; whatsappForFree?: boolean; smsForFree?: boolean }) {
  const prisma = {
    ownerAlertPreference: {
      findUnique: jest.fn().mockResolvedValue(opts.channels || opts.off ? { channels: opts.channels ?? [], offChannels: opts.off ?? [] } : null),
      upsert: jest.fn().mockResolvedValue({}),
    },
    user: { findUnique: jest.fn().mockResolvedValue({ phone: opts.phone ?? null, email: opts.email ?? null }) },
    pushToken: { findFirst: jest.fn().mockResolvedValue(opts.device ? { id: 't' } : null) },
    ownerAlertSetting: { findUnique: jest.fn().mockResolvedValue({ whatsappForFreeAds: !!opts.whatsappForFree, smsForFreeAds: !!opts.smsForFree }) },
  };
  const push = { notifyContactRevealed: jest.fn().mockResolvedValue(!!opts.device) };
  const msg91 = {
    sendOwnerAlert: jest.fn().mockResolvedValue({ sent: !!opts.whatsapp, messageId: null }),
    sendOwnerAlertSms: jest.fn().mockResolvedValue(!!opts.sms),
  };
  const notifications = {
    sendOwnerAlertEmail: jest.fn().mockResolvedValue(!!opts.email),
    withChannelSwitches: jest.fn(async (_id: string, user: object) => (opts.off?.includes('email') ? { ...user, email: null } : user)),
  };
  const service = new OwnerAlertsService(prisma as never, push as never, msg91 as never, notifications as never);
  return { service, prisma, push, msg91, notifications };
}

const message: OwnerAlert = { kind: 'message', listingId: 'l1', listingTitle: 'Flat', name: 'Riya', conversationId: 'c1', featured: true };

describe('OwnerAlertsService.alert', () => {
  it('stops at the app when the owner has a device (default order)', async () => {
    const t = setup({ device: true, phone: '9876543210', whatsapp: true });
    await expect(t.service.alert('o1', message)).resolves.toEqual([{ channel: 'push', messageId: null }]);
    expect(t.msg91.sendOwnerAlert).not.toHaveBeenCalled();
  });

  it('falls to WhatsApp for a phone-only owner with no app', async () => {
    const t = setup({ phone: '9876543210', whatsapp: true });
    await expect(t.service.alert('o1', message)).resolves.toEqual([{ channel: 'whatsapp', messageId: null }]);
    expect(t.msg91.sendOwnerAlert).toHaveBeenCalledWith('9876543210', 'message', { title: 'Flat', name: 'Riya', buttonSuffix: 'c1' });
  });

  it("returns WhatsApp's message id so the caller can log it for delivery/read tracking", async () => {
    const t = setup({ phone: '9876543210', whatsapp: true });
    t.msg91.sendOwnerAlert.mockResolvedValue({ sent: true, messageId: 'wamid.A' });
    await expect(t.service.alert('o1', message)).resolves.toEqual([{ channel: 'whatsapp', messageId: 'wamid.A' }]);
  });

  it('skips WhatsApp while its template is not configured, then SMS, and ends on email', async () => {
    const t = setup({ phone: '9876543210', email: 'a@b.com' });
    await expect(t.service.alert('o1', message)).resolves.toEqual([{ channel: 'email', messageId: null }]);
    expect(t.notifications.sendOwnerAlertEmail).toHaveBeenCalledWith(expect.anything(), 'message', { title: 'Flat', name: 'Riya' }, 'c1');
  });

  it('never spends WhatsApp or SMS on an ad that is not Featured, and uses the free channels instead', async () => {
    const t = setup({ channels: ['whatsapp', 'sms', 'email'], phone: '9876543210', email: 'a@b.com', whatsapp: true, sms: true });
    await expect(t.service.alert('o1', { ...message, featured: false })).resolves.toEqual([{ channel: 'email', messageId: null }]);
    expect(t.msg91.sendOwnerAlert).not.toHaveBeenCalled();
    expect(t.msg91.sendOwnerAlertSms).not.toHaveBeenCalled();
    const phoneOnly = setup({ phone: '9876543210', whatsapp: true });
    await expect(phoneOnly.service.alert('o1', { ...message, featured: false })).resolves.toEqual([]);
  });

  it('sends WhatsApp for an ad that is not Featured once the admin opens it, but still not SMS', async () => {
    const t = setup({ channels: ['whatsapp', 'sms'], phone: '9876543210', whatsapp: true, sms: true, whatsappForFree: true });
    await expect(t.service.alert('o1', { ...message, featured: false })).resolves.toEqual([{ channel: 'whatsapp', messageId: null }]);
    expect(t.msg91.sendOwnerAlert).toHaveBeenCalled();
    const smsOnly = setup({ channels: ['sms'], phone: '9876543210', sms: true, whatsappForFree: true });
    await expect(smsOnly.service.alert('o1', { ...message, featured: false })).resolves.toEqual([]);
    expect(smsOnly.msg91.sendOwnerAlertSms).not.toHaveBeenCalled();
  });

  it('opening SMS for all ads lets a free ad use SMS', async () => {
    const t = setup({ channels: ['sms'], phone: '9876543210', sms: true, smsForFree: true });
    await expect(t.service.alert('o1', { ...message, featured: false })).resolves.toEqual([{ channel: 'sms', messageId: null }]);
  });

  it('returns null when nothing can reach the owner', async () => {
    const t = setup({ phone: '9876543210' });
    await expect(t.service.alert('o1', message)).resolves.toEqual([]);
  });

  it('sends an app user the push and the email, and no WhatsApp, in either order', async () => {
    for (const channels of [null, ['email', 'whatsapp', 'push'], ['push']]) {
      const t = setup({ channels, device: true, phone: '9876543210', email: 'a@b.com', whatsapp: true });
      const sent = await t.service.alert('o1', message);
      expect(sent.map((s) => s.channel).sort()).toEqual(['email', 'push']);
      expect(t.notifications.sendOwnerAlertEmail).toHaveBeenCalledTimes(1);
      expect(t.msg91.sendOwnerAlert).not.toHaveBeenCalled();
    }
  });

  it('pushes a number reveal to an app user who put email first', async () => {
    const t = setup({ channels: ['email'], device: true, email: 'a@b.com' });
    await t.service.alert('o1', { kind: 'reveal', listingId: 'l1', listingTitle: 'Flat', featured: false });
    expect(t.push.notifyContactRevealed).toHaveBeenCalledTimes(1);
    expect(t.notifications.sendOwnerAlertEmail).toHaveBeenCalledTimes(1);
  });

  it('keeps WhatsApp for an app user who ranked it first, with the push but no email', async () => {
    const t = setup({ channels: ['whatsapp', 'push', 'email'], device: true, phone: '9876543210', email: 'a@b.com', whatsapp: true });
    expect((await t.service.alert('o1', message)).map((s) => s.channel)).toEqual(['whatsapp', 'push']);
    expect(t.notifications.sendOwnerAlertEmail).not.toHaveBeenCalled();
  });

  it('does not email an app user who switched email off, and still reports the push when the email fails', async () => {
    const off = setup({ off: ['email'], device: true, email: 'a@b.com' });
    await expect(off.service.alert('o1', message)).resolves.toEqual([{ channel: 'push', messageId: null }]);
    expect(off.notifications.sendOwnerAlertEmail).not.toHaveBeenCalled();
    const broken = setup({ device: true, email: 'a@b.com' });
    broken.notifications.sendOwnerAlertEmail.mockRejectedValue(new Error('smtp'));
    await expect(broken.service.alert('o1', message)).resolves.toEqual([{ channel: 'push', messageId: null }]);
  });

  it('honours the chosen order: email first beats WhatsApp', async () => {
    const t = setup({ channels: ['email', 'whatsapp'], phone: '9876543210', email: 'a@b.com', whatsapp: true });
    await expect(t.service.alert('o1', message)).resolves.toEqual([{ channel: 'email', messageId: null }]);
    expect(t.msg91.sendOwnerAlert).not.toHaveBeenCalled();
  });

  it('sends the reveal push itself, and the reveal WhatsApp points at My listings', async () => {
    const reveal: OwnerAlert = { kind: 'reveal', listingId: 'l1', listingTitle: 'Flat', featured: true };
    const withApp = setup({ device: true });
    await expect(withApp.service.alert('o1', reveal)).resolves.toEqual([{ channel: 'push', messageId: null }]);
    expect(withApp.push.notifyContactRevealed).toHaveBeenCalled();
    const phoneOnly = setup({ phone: '9876543210', whatsapp: true });
    await phoneOnly.service.alert('o1', reveal);
    expect(phoneOnly.msg91.sendOwnerAlert).toHaveBeenCalledWith('9876543210', 'reveal', expect.objectContaining({ buttonSuffix: 'my-listings' }));
  });

  it('passes over a switched-off channel and uses the next one left on', async () => {
    const t = setup({ channels: ['whatsapp', 'email'], off: ['whatsapp'], phone: '9876543210', email: 'a@b.com', whatsapp: true });
    await expect(t.service.alert('o1', message)).resolves.toEqual([{ channel: 'email', messageId: null }]);
    expect(t.msg91.sendOwnerAlert).not.toHaveBeenCalled();
  });

  it('sends nothing when every channel that could reach the owner is switched off', async () => {
    const t = setup({ off: ['whatsapp', 'sms', 'email'], phone: '9876543210', email: 'a@b.com', whatsapp: true, sms: true });
    await expect(t.service.alert('o1', message)).resolves.toEqual([]);
    expect(t.notifications.sendOwnerAlertEmail).not.toHaveBeenCalled();
  });

  it('never throws', async () => {
    const t = setup({});
    t.prisma.user.findUnique.mockRejectedValue(new Error('db down'));
    await expect(t.service.alert('o1', message)).resolves.toEqual([]);
  });
});

describe('OwnerAlertsService.alertInterestOnFreeAd', () => {
  const ad = { listingId: 'l1', listingTitle: 'Flat', name: 'Riya' };
  function freeAd(
    o: { on?: boolean; recent?: boolean; unlocked?: boolean; listing?: Record<string, unknown> } & Parameters<typeof setup>[0] = {},
  ) {
    const t = setup({ phone: '9876543210', email: 'a@b.com', whatsapp: true, ...o });
    const logs = {
      findFirst: jest.fn().mockResolvedValue(o.recent ? { id: 'n1' } : null),
      create: jest.fn().mockResolvedValue({}),
    };
    Object.assign(t.prisma, {
      ownerAlertSetting: { findUnique: jest.fn().mockResolvedValue({ interestForFreeAds: o.on ?? true }) },
      listing: { findUnique: jest.fn().mockResolvedValue({ status: 'active', moderationState: 'approved', owner: { phone: '9876543210' }, ...o.listing }) },
      listingNotificationLog: logs,
      contactReveal: { findUnique: jest.fn().mockResolvedValue(o.unlocked ? { id: 'r1' } : null) },
    });
    return { ...t, logs };
  }

  it('sends one WhatsApp and logs it, without "WhatsApp for all ads" being on', async () => {
    const t = freeAd();
    t.msg91.sendOwnerAlert.mockResolvedValue({ sent: true, messageId: 'wamid.B' });
    await t.service.alertInterestOnFreeAd('o1', 's1', ad);
    expect(t.msg91.sendOwnerAlert).toHaveBeenCalledWith('9876543210', 'interest', { title: 'Flat', name: 'Riya', buttonSuffix: 'my-listings' });
    expect(t.logs.create).toHaveBeenCalledWith({ data: { listingId: 'l1', kind: 'listing_interest', channel: 'whatsapp', providerMessageId: 'wamid.B' } });
  });

  it.each([
    ['the switch is off', { on: false }],
    ['the owner heard about a seeker on this ad within the day', { recent: true }],
    ['this seeker already unlocked the number', { unlocked: true }],
    ['the ad is closed', { listing: { status: 'sold' } }],
    ['the ad is flagged', { listing: { moderationState: 'flagged' } }],
    ['the owner is the bulk-import placeholder', { listing: { owner: { phone: BULK_IMPORT_OWNER_PHONE } } }],
    ['the owner has the app', { device: true }],
    ['the owner switched WhatsApp off', { off: ['whatsapp'] }],
  ])('sends nothing when %s', async (_why, o) => {
    const t = freeAd(o);
    await t.service.alertInterestOnFreeAd('o1', 's1', ad);
    expect(t.msg91.sendOwnerAlert).not.toHaveBeenCalled();
    expect(t.logs.create).not.toHaveBeenCalled();
  });

  it('never falls back to email or SMS, and logs nothing when WhatsApp fails', async () => {
    const t = freeAd({ whatsapp: false, sms: true });
    await t.service.alertInterestOnFreeAd('o1', 's1', ad);
    expect(t.notifications.sendOwnerAlertEmail).not.toHaveBeenCalled();
    expect(t.msg91.sendOwnerAlertSms).not.toHaveBeenCalled();
    expect(t.logs.create).not.toHaveBeenCalled();
  });

  it('looks back 24 hours at WhatsApp and SMS alerts only, so an app push does not use up the day', async () => {
    const t = freeAd();
    await t.service.alertInterestOnFreeAd('o1', 's1', ad);
    const { where } = t.logs.findFirst.mock.calls[0][0];
    expect(where.channel).toEqual({ in: ['whatsapp', 'sms'] });
    expect(Math.abs(Date.now() - 24 * 3600_000 - where.sentAt.gt.getTime())).toBeLessThan(5000);
  });

  it('two viewers at the same moment produce one message, and the next day works again', async () => {
    const t = freeAd();
    await Promise.all([t.service.alertInterestOnFreeAd('o1', 's1', ad), t.service.alertInterestOnFreeAd('o1', 's2', ad)]);
    expect(t.msg91.sendOwnerAlert).toHaveBeenCalledTimes(1);
    await t.service.alertInterestOnFreeAd('o1', 's3', ad);
    expect(t.msg91.sendOwnerAlert).toHaveBeenCalledTimes(2);
  });

  it('sends nothing and does not throw when a check fails', async () => {
    const t = freeAd();
    t.logs.findFirst.mockRejectedValue(new Error('db down'));
    await expect(t.service.alertInterestOnFreeAd('o1', 's1', ad)).resolves.toBeUndefined();
    expect(t.msg91.sendOwnerAlert).not.toHaveBeenCalled();
  });
});

describe('setOwnerAlertSettings', () => {
  it('keeps the interest switch as stored when an older admin page leaves it out', async () => {
    const prisma = { ownerAlertSetting: { upsert: jest.fn(), findUnique: jest.fn().mockResolvedValue({ interestForFreeAds: true }) } };
    await setOwnerAlertSettings(prisma as never, { whatsappForFreeAds: true, smsForFreeAds: false });
    expect(prisma.ownerAlertSetting.upsert.mock.calls[0][0].update).toEqual({ whatsappForFreeAds: true, smsForFreeAds: false });
  });
});

describe('OwnerAlertsService preference', () => {
  it('is unconfirmed with the default order until chosen, and reports reachability', async () => {
    const t = setup({ phone: '9876543210', device: false });
    const pref = await t.service.getPreference('o1');
    expect(pref).toEqual({
      channels: ['push', 'whatsapp', 'sms', 'email'],
      confirmed: false,
      available: { push: false, whatsapp: true, sms: true, email: false },
      freeAdChannels: { whatsapp: false, sms: false },
      offChannels: [],
    });
  });

  it('stores a complete order even when given a partial one', async () => {
    const t = setup({});
    await t.service.setPreference('o1', ['sms', 'sms', 'bogus']);
    expect(t.prisma.ownerAlertPreference.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ create: { userId: 'o1', channels: ['sms', 'push', 'whatsapp', 'email'], offChannels: [] } }),
    );
  });

  it('saving only the switches keeps the stored order, and keeps only switchable channels', async () => {
    const t = setup({});
    await t.service.setPreference('o1', undefined, ['email', 'push', 'email', 'bogus']);
    expect(t.prisma.ownerAlertPreference.upsert).toHaveBeenCalledWith({
      where: { userId: 'o1' },
      create: { userId: 'o1', channels: ['push', 'whatsapp', 'sms', 'email'], offChannels: ['email'] },
      update: { offChannels: ['email'] },
    });
  });

  it('saving only the order leaves the switches as they are', async () => {
    const t = setup({});
    await t.service.setPreference('o1', ['email']);
    expect(t.prisma.ownerAlertPreference.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: { channels: ['email', 'push', 'whatsapp', 'sms'] } }),
    );
  });

  it('reports the switched-off channels', async () => {
    const t = setup({ channels: ['push'], off: ['whatsapp'] });
    await expect(t.service.getPreference('o1')).resolves.toEqual(expect.objectContaining({ offChannels: ['whatsapp'] }));
  });
});

describe('OwnerAlertsService callback requests', () => {
  const callback: OwnerAlert = { kind: 'callback', listingId: 'l1', listingTitle: 'Flat', name: 'Riya', phone: '9876500000', detail: 'Wants to visit', featured: true };

  it('goes to WhatsApp even when the owner has the app, with the number and the answers', async () => {
    const t = setup({ device: true, phone: '9876543210', whatsapp: true });
    await expect(t.service.alert('o1', callback)).resolves.toEqual([{ channel: 'whatsapp', messageId: null }]);
    expect(t.msg91.sendOwnerAlert).toHaveBeenCalledWith('9876543210', 'callback', {
      title: 'Flat', name: 'Riya', phone: '9876500000', detail: 'Wants to visit', buttonSuffix: 'my-listings',
    });
  });

  it('respects a channel the owner switched off', async () => {
    const t = setup({ off: ['whatsapp', 'sms'], phone: '9876543210', email: 'a@b.com', whatsapp: true });
    await expect(t.service.alert('o1', callback)).resolves.toEqual([{ channel: 'email', messageId: null }]);
  });
});

describe('OwnerAlertsService.emailReplyToSeeker', () => {
  const reply = { listingId: 'l1', listingTitle: 'Flat', name: 'Asha', conversationId: 'c1' };
  const withLog = (opts: Parameters<typeof setup>[0]) => {
    const t = setup(opts);
    const create = jest.fn().mockResolvedValue({});
    Object.assign(t.prisma, { listingNotificationLog: { create } });
    return { ...t, create };
  };

  it('emails a seeker who has the app and logs them as the recipient', async () => {
    const t = withLog({ device: true, email: 's@b.com' });
    await t.service.emailReplyToSeeker('s1', reply);
    expect(t.notifications.sendOwnerAlertEmail).toHaveBeenCalledWith(expect.objectContaining({ email: 's@b.com' }), 'message', { title: 'Flat', name: 'Asha' }, 'c1');
    expect(t.create).toHaveBeenCalledWith({ data: { listingId: 'l1', kind: 'new_message', channel: 'email', userId: 's1' } });
  });

  it('sends nothing without the app or an email', async () => {
    for (const opts of [{ email: 's@b.com' }, { device: true }]) {
      const t = withLog(opts);
      await t.service.emailReplyToSeeker('s1', reply);
      expect(t.notifications.sendOwnerAlertEmail).not.toHaveBeenCalled();
    }
  });

  it('never throws', async () => {
    const t = withLog({ device: true, email: 's@b.com' });
    t.notifications.sendOwnerAlertEmail.mockRejectedValue(new Error('smtp'));
    await expect(t.service.emailReplyToSeeker('s1', reply)).resolves.toBeUndefined();
    expect(t.create).not.toHaveBeenCalled();
  });
});
