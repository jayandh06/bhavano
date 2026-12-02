// The market is read when a module loads, so each test loads its own copy: its exception classes are not this file's, which is why the errors are compared by status.
// Their JWKS client is ESM-only, which this Jest setup can't load; OTP sending never uses them.
jest.mock('./providers/apple.provider', () => ({ AppleProvider: class {} }));
jest.mock('./providers/google.provider', () => ({ GoogleProvider: class {} }));

/** The US sends sign-in codes on WhatsApp only (no SMS service yet). The market is read when the module loads, so the US gets its own copy. */
type Service = import('./auth.service').AuthService;
type Module = typeof import('./auth.service');

function load(market: 'in' | 'us'): Module {
  const original = process.env.MARKET;
  process.env.MARKET = market;
  let loaded!: Module;
  try {
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      loaded = require('./auth.service') as Module;
    });
  } finally {
    if (original === undefined) delete process.env.MARKET;
    else process.env.MARKET = original;
  }
  return loaded;
}

function makeService(market: 'in' | 'us', opts: { env?: Record<string, string>; whatsappOk?: boolean; ready?: boolean; unused?: number } = {}) {
  const { AuthService } = load(market);
  const env = opts.env ?? {};
  const config = { get: jest.fn((key: string) => env[key]) };
  const otpService = { createChallenge: jest.fn().mockResolvedValue('123456') };
  const msg91 = {
    sendWhatsappOtp: jest.fn().mockResolvedValue(opts.whatsappOk ?? true),
    sendOtp: jest.fn().mockResolvedValue(undefined),
    directWhatsappOtpReady: opts.ready ?? true,
  };
  const prisma = { otpChallenge: { count: jest.fn().mockResolvedValue(opts.unused ?? 0) } };
  const noop = {} as never;
  const service: Service = new AuthService(prisma as never, config as never, otpService as never, msg91 as never, noop, noop, noop, noop, noop, noop, noop, noop, noop);
  return { service, msg91, otpService, prisma };
}

describe('AuthService.sendOtp in the US: WhatsApp only', () => {
  it('sends on WhatsApp and never by SMS', async () => {
    const { service, msg91 } = makeService('us');
    await expect(service.sendOtp('2025550123')).resolves.toBe('whatsapp');
    expect(msg91.sendWhatsappOtp).toHaveBeenCalledWith('2025550123', '123456');
    expect(msg91.sendOtp).not.toHaveBeenCalled();
  });

  it('says so, and sends no SMS, when WhatsApp does not take the code', async () => {
    const { service, msg91 } = makeService('us', { whatsappOk: false });
    const attempt = service.sendOtp('2025550123');
    await expect(attempt).rejects.toMatchObject({ status: 503 });
    await expect(attempt).rejects.toThrow('needs WhatsApp');
    expect(msg91.sendOtp).not.toHaveBeenCalled();
  });

  it('refuses a request for SMS before anything is created or sent', async () => {
    const { service, msg91, otpService } = makeService('us');
    await expect(service.sendOtp('2025550123', 'sms')).rejects.toMatchObject({ status: 400 });
    expect(otpService.createChallenge).not.toHaveBeenCalled();
    expect(msg91.sendWhatsappOtp).not.toHaveBeenCalled();
  });

  it('ignores the SMS kill switch: WhatsApp is the only way', async () => {
    const { service, msg91 } = makeService('us', { env: { OTP_DEFAULT_CHANNEL: 'sms' } });
    await expect(service.sendOtp('2025550123')).resolves.toBe('whatsapp');
    expect(msg91.sendWhatsappOtp).toHaveBeenCalledTimes(1);
  });

  it('the App Review test account sends nothing', async () => {
    const { service, msg91 } = makeService('us', { env: { TEST_OTP_PHONE: '2025550100', TEST_OTP_CODE: '111111' } });
    await expect(service.sendOtp('2025550100')).resolves.toBe('whatsapp');
    expect(msg91.sendWhatsappOtp).not.toHaveBeenCalled();
  });
});

describe('the ways a code can be sent (login-methods)', () => {
  it('US: WhatsApp once the server can send it, nothing before', () => {
    expect(makeService('us', { ready: true }).service.phoneCodeChannels()).toEqual(['whatsapp']);
    expect(makeService('us', { ready: false }).service.phoneCodeChannels()).toEqual([]);
  });

  it('India: both, whatever the server is configured with', () => {
    expect(makeService('in', { ready: false }).service.phoneCodeChannels()).toEqual(['whatsapp', 'sms']);
  });
});

describe('the cap on unused sign-in codes', () => {
  it('refuses a new code once the day has used up the cap, and creates nothing', async () => {
    const { service, otpService, msg91 } = makeService('us', { env: { OTP_UNVERIFIED_DAILY_CAP: '3' }, unused: 3 });
    await expect(service.sendOtp('2025550123')).rejects.toMatchObject({ status: 503 });
    expect(otpService.createChallenge).not.toHaveBeenCalled();
    expect(msg91.sendWhatsappOtp).not.toHaveBeenCalled();
  });

  it('sends while under the cap, counting the last 24 hours only', async () => {
    const { service, prisma } = makeService('us', { env: { OTP_UNVERIFIED_DAILY_CAP: '3' }, unused: 2 });
    await expect(service.sendOtp('2025550123')).resolves.toBe('whatsapp');
    const since = (prisma.otpChallenge.count.mock.calls[0][0] as { where: { createdAt: { gte: Date } } }).where.createdAt.gte;
    expect(Date.now() - since.getTime()).toBeGreaterThan(23.9 * 3600_000);
    expect(Date.now() - since.getTime()).toBeLessThan(24.1 * 3600_000);
  });

  it('is off unless set', async () => {
    const { service, prisma } = makeService('us', { unused: 9999 });
    await expect(service.sendOtp('2025550123')).resolves.toBe('whatsapp');
    expect(prisma.otpChallenge.count).not.toHaveBeenCalled();
  });

  it('does not stop the App Review test account', async () => {
    const { service } = makeService('us', {
      env: { OTP_UNVERIFIED_DAILY_CAP: '1', TEST_OTP_PHONE: '2025550100', TEST_OTP_CODE: '111111' },
      unused: 50,
    });
    await expect(service.sendOtp('2025550100')).resolves.toBe('whatsapp');
  });
});
