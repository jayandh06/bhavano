import {
  DEFAULT_EMAIL_LOGIN_MODE,
  DEFAULT_LOGIN_METHOD_SWITCHES,
  effectivePhoneRequirement,
  DEFAULT_PHONE_REQUIREMENT_MODE,
  isEmailLoginMode,
  isPhoneRequirementMode,
  type EmailLoginMode,
  type LoginSettingsDto,
  type PhoneRequirementMode,
} from '@bhavano/types/loginSettings';
import type { PrismaService } from '../prisma/prisma.service';

const SETTINGS_ID = 'default';

/** Every login setting. Any read problem (table not migrated yet during a deploy, a dropped connection, an unknown stored value) falls back to the open defaults:
 * a settings fault must not lock people out of signing in or block anyone. */
export async function getLoginSettings(prisma: PrismaService): Promise<LoginSettingsDto> {
  try {
    const row = await prisma.loginSetting.findUnique({ where: { id: SETTINGS_ID } });
    const on = (value: boolean | null | undefined, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);
    return {
      emailLogin: row && isEmailLoginMode(row.emailLogin) ? row.emailLogin : DEFAULT_EMAIL_LOGIN_MODE,
      phoneRequirement: row && isPhoneRequirementMode(row.phoneRequirement) ? row.phoneRequirement : DEFAULT_PHONE_REQUIREMENT_MODE,
      google: on(row?.google, DEFAULT_LOGIN_METHOD_SWITCHES.google),
      apple: on(row?.apple, DEFAULT_LOGIN_METHOD_SWITCHES.apple),
      whatsappCode: on(row?.whatsappCode, DEFAULT_LOGIN_METHOD_SWITCHES.whatsappCode),
      smsCode: on(row?.smsCode, DEFAULT_LOGIN_METHOD_SWITCHES.smsCode),
    };
  } catch {
    return { emailLogin: DEFAULT_EMAIL_LOGIN_MODE, phoneRequirement: DEFAULT_PHONE_REQUIREMENT_MODE, ...DEFAULT_LOGIN_METHOD_SWITCHES };
  }
}

export async function getEmailLoginMode(prisma: PrismaService): Promise<EmailLoginMode> {
  return (await getLoginSettings(prisma)).emailLogin;
}

/** What accounts with no mobile number are asked to do right now (the migration login mode counts as "required"). */
export async function getPhoneRequirementMode(prisma: PrismaService): Promise<PhoneRequirementMode> {
  return effectivePhoneRequirement(await getLoginSettings(prisma));
}

export async function setLoginSettings(prisma: PrismaService, input: LoginSettingsDto): Promise<LoginSettingsDto> {
  const data = {
    emailLogin: input.emailLogin,
    phoneRequirement: input.phoneRequirement,
    google: input.google,
    apple: input.apple,
    whatsappCode: input.whatsappCode,
    smsCode: input.smsCode,
  };
  await prisma.loginSetting.upsert({ where: { id: SETTINGS_ID }, update: data, create: { id: SETTINGS_ID, ...data } });
  return getLoginSettings(prisma);
}
