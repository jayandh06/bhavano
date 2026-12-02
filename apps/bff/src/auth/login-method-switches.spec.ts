import { ForbiddenException } from '@nestjs/common';
import {
  appleSignInOpen,
  googleSignInOpen,
  loginSettingsProblem,
  publicEmailLoginMode,
  type LoginSettingsDto,
} from '@bhavano/types/loginSettings';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { getLoginSettings, setLoginSettings } from './login-settings';

// Their JWKS client is ESM-only, which this Jest setup can't load.
jest.mock('./providers/apple.provider', () => ({ AppleProvider: class {} }));
jest.mock('./providers/google.provider', () => ({ GoogleProvider: class {} }));

/** One switch per way of signing in (Admin -> Settings -> Login methods). See docs/plans/email-login-switch.md. */
const ALL_ON: LoginSettingsDto = {
  emailLogin: 'all',
  phoneRequirement: 'off',
  google: true,
  apple: true,
  whatsappCode: true,
  smsCode: true,
};

function makeService(row: Partial<LoginSettingsDto> | null, env: Record<string, string> = {}) {
  const prisma = {
    loginSetting: { findUnique: jest.fn().mockResolvedValue(row), upsert: jest.fn().mockResolvedValue({}) },
    user: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn(), update: jest.fn(), upsert: jest.fn() },
  };
  const config = { get: jest.fn((key: string) => env[key]) };
  const otpService = { createChallenge: jest.fn().mockResolvedValue('123456'), verifyChallenge: jest.fn() };
  const msg91 = { sendWhatsappOtp: jest.fn().mockResolvedValue(true), sendOtp: jest.fn(), directWhatsappOtpReady: true };
  const google = { verifyIdToken: jest.fn().mockResolvedValue({ googleId: 'g1', email: 'a@b.com', name: 'A' }) };
  const apple = { verifyIdentityToken: jest.fn().mockResolvedValue({ appleId: 'a1', email: 'a@b.com' }) };
  const noop = {} as never;
  const service = new AuthService(
    prisma as never,
    config as never,
    otpService as never,
    msg91 as never,
    noop,
    google as never,
    apple as never,
    noop,
    noop,
    noop,
    noop,
    noop,
    noop,
  );
  return { service, prisma, otpService, msg91 };
}

describe('reading and saving the switches', () => {
  it('are all on where nothing was ever saved, and for a row from before they existed', async () => {
    expect(await getLoginSettings(makeService(null).prisma as never)).toEqual(ALL_ON);
    expect(await getLoginSettings(makeService({ emailLogin: 'existing_only' }).prisma as never)).toEqual({ ...ALL_ON, emailLogin: 'existing_only' });
  });

  it('are saved with the rest of the settings', async () => {
    const { prisma } = makeService(null);
    await setLoginSettings(prisma as never, { ...ALL_ON, apple: false, smsCode: false });
    expect(prisma.loginSetting.upsert.mock.calls[0][0].update).toMatchObject({ apple: false, smsCode: false, google: true, whatsappCode: true });
  });
});

describe('which settings can be saved', () => {
  const both = ['whatsapp', 'sms'] as const;

  it('refuses to leave no way to sign in', () => {
    const none = { ...ALL_ON, google: false, apple: false, whatsappCode: false, smsCode: false };
    expect(loginSettingsProblem(none, both)).toMatch('at least one way');
  });

  it('does not count a channel the country cannot send by', () => {
    const smsOnly = { ...ALL_ON, google: false, apple: false, whatsappCode: false };
    expect(loginSettingsProblem(smsOnly, both)).toBeNull();
    expect(loginSettingsProblem(smsOnly, ['whatsapp'])).toMatch('at least one way');
  });

  it('keeps a way to verify a number while accounts are asked for one', () => {
    const noCodes = { ...ALL_ON, whatsappCode: false, smsCode: false };
    expect(loginSettingsProblem(noCodes, both)).toBeNull();
    expect(loginSettingsProblem({ ...noCodes, phoneRequirement: 'ask' }, both)).toMatch('add one');
    expect(loginSettingsProblem({ ...noCodes, emailLogin: 'existing_no_phone' }, both)).toMatch('add one');
  });

  it('reads the older "off" mode as no Google and no Apple', () => {
    const off: LoginSettingsDto = { ...ALL_ON, emailLogin: 'off' };
    expect(googleSignInOpen(off)).toBe(false);
    expect(appleSignInOpen(off)).toBe(false);
  });

  it('tells older apps "off" only once neither Google nor Apple is open', () => {
    expect(publicEmailLoginMode({ ...ALL_ON, google: false })).toBe('all');
    expect(publicEmailLoginMode({ ...ALL_ON, google: false, apple: false })).toBe('off');
  });
});

describe('Google and Apple switches', () => {
  it('refuses Google when it is off, before creating anything', async () => {
    const { service, prisma } = makeService({ ...ALL_ON, google: false });
    await expect(service.loginWithGoogle('token')).rejects.toMatchObject({ response: { code: 'EMAIL_LOGIN_DISABLED' } });
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('refuses Apple when it is off', async () => {
    const { service, prisma } = makeService({ ...ALL_ON, apple: false });
    await expect(service.loginWithApple('token')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('always lets staff use Google, which the admin site signs in with', () => {
    const { service } = makeService(null);
    const check = (service as unknown as { assertProviderOpen: (s: LoginSettingsDto, p: 'google', staff: boolean) => void }).assertProviderOpen.bind(service);
    expect(() => check({ ...ALL_ON, google: false }, 'google', true)).not.toThrow();
    expect(() => check({ ...ALL_ON, google: false }, 'google', false)).toThrow(ForbiddenException);
  });
});

describe('code switches', () => {
  it('sends by SMS when WhatsApp is switched off', async () => {
    const { service, msg91 } = makeService({ ...ALL_ON, whatsappCode: false });
    await expect(service.sendOtp('9876543210')).resolves.toBe('sms');
    expect(msg91.sendWhatsappOtp).not.toHaveBeenCalled();
    expect(msg91.sendOtp).toHaveBeenCalledTimes(1);
  });

  it('does not fall back to SMS when SMS is switched off', async () => {
    const { service, msg91 } = makeService({ ...ALL_ON, smsCode: false });
    msg91.sendWhatsappOtp.mockResolvedValue(false);
    await expect(service.sendOtp('9876543210')).rejects.toMatchObject({ status: 503 });
    expect(msg91.sendOtp).not.toHaveBeenCalled();
  });

  it('refuses a channel that is switched off', async () => {
    const { service, otpService } = makeService({ ...ALL_ON, smsCode: false });
    await expect(service.sendOtp('9876543210', 'sms')).rejects.toMatchObject({ status: 400 });
    expect(otpService.createChallenge).not.toHaveBeenCalled();
  });

  it('with both off, sends no code and signs nobody in by phone', async () => {
    const { service, otpService, prisma } = makeService({ ...ALL_ON, whatsappCode: false, smsCode: false });
    await expect(service.sendOtp('9876543210')).rejects.toMatchObject({ response: { code: 'PHONE_CODE_DISABLED' } });
    await expect(service.verifyOtp('9876543210', '123456')).rejects.toMatchObject({ response: { code: 'PHONE_CODE_DISABLED' } });
    expect(otpService.createChallenge).not.toHaveBeenCalled();
    expect(otpService.verifyChallenge).not.toHaveBeenCalled();
    expect(prisma.user.upsert).not.toHaveBeenCalled();
  });
});

describe('GET /auth/login-methods', () => {
  it('says what is really open', async () => {
    const { service, prisma } = makeService({ ...ALL_ON, google: false, apple: false, smsCode: false });
    await expect(new AuthController(service, prisma as never).loginMethods()).resolves.toEqual({
      emailLogin: 'off',
      phoneRequirement: 'off',
      google: false,
      apple: false,
      whatsappCode: true,
      smsCode: false,
      phoneCodeChannels: ['whatsapp'],
    });
  });
});
