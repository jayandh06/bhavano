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
  const notifications = { sendOwnerAlertEmail: jest.fn().mockResolvedValue(!!opts.email) };
  const service = new OwnerAlertsService(prisma as never, push as never, msg91 as never, notifications as never);
  return { service, prisma, push, msg91, notifications };
}

const message: OwnerAlert = { kind: 'message', listingId: 'l1', listingTitle: 'Flat', name: 'Riya', conversationId: 'c1', featured: true };

describe('OwnerAlertsService.alert', () => {
  it('stops at the app when the owner has a device (default order)', async () => {
    const t = setup({ device: true, phone: '9876543210', whatsapp: true });
    await expect(t.service.alert('o1', message)).resolves.toEqual({ channel: 'push', messageId: null });
    expect(t.msg91.sendOwnerAlert).not.toHaveBeenCalled();
  });

  it('falls to WhatsApp for a phone-only owner with no app', async () => {
    const t = setup({ phone: '9876543210', whatsapp: true });
    await expect(t.service.alert('o1', message)).resolves.toEqual({ channel: 'whatsapp', messageId: null });
    expect(t.msg91.sendOwnerAlert).toHaveBeenCalledWith('9876543210', 'message', { title: 'Flat', name: 'Riya', buttonSuffix: 'c1' });
  });

  it("returns WhatsApp's message id so the caller can log it for delivery/read tracking", async () => {
    const t = setup({ phone: '9876543210', whatsapp: true });
    t.msg91.sendOwnerAlert.mockResolvedValue({ sent: true, messageId: 'wamid.A' });
    await expect(t.service.alert('o1', message)).resolves.toEqual({ channel: 'whatsapp', messageId: 'wamid.A' });
  });

  it('skips WhatsApp while its template is not configured, then SMS, and ends on email', async () => {
    const t = setup({ phone: '9876543210', email: 'a@b.com' });
    await expect(t.service.alert('o1', message)).resolves.toEqual({ channel: 'email', messageId: null });
    expect(t.notifications.sendOwnerAlertEmail).toHaveBeenCalledWith(expect.anything(), 'message', { title: 'Flat', name: 'Riya' }, 'c1');
  });

  it('never spends WhatsApp or SMS on an ad that is not Featured, and uses the free channels instead', async () => {
    const t = setup({ channels: ['whatsapp', 'sms', 'email'], phone: '9876543210', email: 'a@b.com', whatsapp: true, sms: true });
    await expect(t.service.alert('o1', { ...message, featured: false })).resolves.toEqual({ channel: 'email', messageId: null });
    expect(t.msg91.sendOwnerAlert).not.toHaveBeenCalled();
    expect(t.msg91.sendOwnerAlertSms).not.toHaveBeenCalled();
    const phoneOnly = setup({ phone: '9876543210', whatsapp: true });
    await expect(phoneOnly.service.alert('o1', { ...message, featured: false })).resolves.toBeNull();
  });

  it('sends WhatsApp for an ad that is not Featured once the admin opens it, but still not SMS', async () => {
    const t = setup({ channels: ['whatsapp', 'sms'], phone: '9876543210', whatsapp: true, sms: true, whatsappForFree: true });
    await expect(t.service.alert('o1', { ...message, featured: false })).resolves.toEqual({ channel: 'whatsapp', messageId: null });
    expect(t.msg91.sendOwnerAlert).toHaveBeenCalled();
    const smsOnly = setup({ channels: ['sms'], phone: '9876543210', sms: true, whatsappForFree: true });
    await expect(smsOnly.service.alert('o1', { ...message, featured: false })).resolves.toBeNull();
    expect(smsOnly.msg91.sendOwnerAlertSms).not.toHaveBeenCalled();
  });

  it('opening SMS for all ads lets a free ad use SMS', async () => {
    const t = setup({ channels: ['sms'], phone: '9876543210', sms: true, smsForFree: true });
    await expect(t.service.alert('o1', { ...message, featured: false })).resolves.toEqual({ channel: 'sms', messageId: null });
  });

  it('returns null when nothing can reach the owner', async () => {
    const t = setup({ phone: '9876543210' });
    await expect(t.service.alert('o1', message)).resolves.toBeNull();
  });

  it('honours the chosen order: email first beats WhatsApp', async () => {
    const t = setup({ channels: ['email', 'whatsapp'], phone: '9876543210', email: 'a@b.com', whatsapp: true });
    await expect(t.service.alert('o1', message)).resolves.toEqual({ channel: 'email', messageId: null });
    expect(t.msg91.sendOwnerAlert).not.toHaveBeenCalled();
  });

  it('sends the reveal push itself, and the reveal WhatsApp points at My listings', async () => {
    const reveal: OwnerAlert = { kind: 'reveal', listingId: 'l1', listingTitle: 'Flat', featured: true };
    const withApp = setup({ device: true });
    await expect(withApp.service.alert('o1', reveal)).resolves.toEqual({ channel: 'push', messageId: null });
    expect(withApp.push.notifyContactRevealed).toHaveBeenCalled();
    const phoneOnly = setup({ phone: '9876543210', whatsapp: true });
    await phoneOnly.service.alert('o1', reveal);
    expect(phoneOnly.msg91.sendOwnerAlert).toHaveBeenCalledWith('9876543210', 'reveal', expect.objectContaining({ buttonSuffix: 'my-listings' }));
  });

  it('passes over a switched-off channel and uses the next one left on', async () => {
    const t = setup({ channels: ['whatsapp', 'email'], off: ['whatsapp'], phone: '9876543210', email: 'a@b.com', whatsapp: true });
    await expect(t.service.alert('o1', message)).resolves.toEqual({ channel: 'email', messageId: null });
    expect(t.msg91.sendOwnerAlert).not.toHaveBeenCalled();
  });

  it('sends nothing when every channel that could reach the owner is switched off', async () => {
    const t = setup({ off: ['whatsapp', 'sms', 'email'], phone: '9876543210', email: 'a@b.com', whatsapp: true, sms: true });
    await expect(t.service.alert('o1', message)).resolves.toBeNull();
    expect(t.notifications.sendOwnerAlertEmail).not.toHaveBeenCalled();
  });

  it('never throws', async () => {
    const t = setup({});
    t.prisma.user.findUnique.mockRejectedValue(new Error('db down'));
    await expect(t.service.alert('o1', message)).resolves.toBeNull();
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
    await expect(t.service.alert('o1', callback)).resolves.toEqual({ channel: 'whatsapp', messageId: null });
    expect(t.msg91.sendOwnerAlert).toHaveBeenCalledWith('9876543210', 'callback', {
      title: 'Flat', name: 'Riya', phone: '9876500000', detail: 'Wants to visit', buttonSuffix: 'my-listings',
    });
  });

  it('respects a channel the owner switched off', async () => {
    const t = setup({ off: ['whatsapp', 'sms'], phone: '9876543210', email: 'a@b.com', whatsapp: true });
    await expect(t.service.alert('o1', callback)).resolves.toEqual({ channel: 'email', messageId: null });
  });
});
