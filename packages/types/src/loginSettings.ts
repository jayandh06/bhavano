/** Whether signing in with an email identity (Google, Apple) is allowed, set by an admin. Phone OTP is always allowed.
 * - all: as before.
 * - existing_only: people who already have an account can still use Google / Apple, but a brand-new account cannot be created that way (stops throwaway-email sign-ups).
 * - existing_no_phone: the migration to mobile. Only an existing account that has NO mobile number can use Google / Apple, and it is made to verify one straight away (the
 *   "required" prompt and the contact-details lock apply to it); once it has a number, Google / Apple are refused for it and it signs in with the mobile OTP.
 * - off: Google / Apple sign-in is closed to everyone except staff. */
export const EMAIL_LOGIN_MODES = ["all", "existing_only", "existing_no_phone", "off"] as const;
export type EmailLoginMode = (typeof EMAIL_LOGIN_MODES)[number];

export const DEFAULT_EMAIL_LOGIN_MODE: EmailLoginMode = "all";

/** What accounts that have no mobile number (they signed up with Google / Apple) are asked to do, set by an admin. Moving everyone to mobile sign-in first.
 * - off: nothing extra.
 * - ask: a skippable "Add your mobile number" prompt every day they open the site or app.
 * - required: the prompt cannot be skipped, and contact details stay locked, until a mobile number is verified (they can still log out). */
export const PHONE_REQUIREMENT_MODES = ["off", "ask", "required"] as const;
export type PhoneRequirementMode = (typeof PHONE_REQUIREMENT_MODES)[number];

export const DEFAULT_PHONE_REQUIREMENT_MODE: PhoneRequirementMode = "off";

export function isPhoneRequirementMode(value: unknown): value is PhoneRequirementMode {
  return typeof value === "string" && (PHONE_REQUIREMENT_MODES as readonly string[]).includes(value);
}

/** The phone requirement actually in force: the migration mode forces "required" whatever the separate setting says. */
export function effectivePhoneRequirement(settings: { emailLogin: EmailLoginMode; phoneRequirement: PhoneRequirementMode }): PhoneRequirementMode {
  return settings.emailLogin === "existing_no_phone" ? "required" : settings.phoneRequirement;
}

/** True when the login screens should still show Google / Apple (with a note that it is for existing accounts only). */
export function emailLoginIsRestricted(mode: EmailLoginMode): boolean {
  return mode === "existing_only" || mode === "existing_no_phone";
}

/** One switch per way of signing in, set in Admin -> Settings -> Login methods (one set for each country's own admin site). All on by default, so nothing changes until
 * an admin turns one off. Staff can always use Google (the admin site signs in with it), whatever the switches say.
 * - google, apple: sign in with that identity (Apple is the iPhone app only). `emailLogin` then says who may use whichever of them is on.
 * - whatsappCode, smsCode: a sign-in code sent on that channel (a country can only send by the channels in its market's `otpChannels`). With both off, signing in by
 *   phone code is off, and so is adding a phone number to an account, because that needs a code too. */
export interface LoginMethodSwitches {
  google: boolean;
  apple: boolean;
  whatsappCode: boolean;
  smsCode: boolean;
}

export const DEFAULT_LOGIN_METHOD_SWITCHES: LoginMethodSwitches = { google: true, apple: true, whatsappCode: true, smsCode: true };

export interface LoginSettingsDto extends LoginMethodSwitches {
  emailLogin: EmailLoginMode;
  phoneRequirement: PhoneRequirementMode;
}

/** Google sign-in is open: switched on, and not closed by the "off" mode (which older settings used for "no Google or Apple"). */
export function googleSignInOpen(s: Pick<LoginSettingsDto, "google" | "emailLogin">): boolean {
  return s.google && s.emailLogin !== "off";
}

export function appleSignInOpen(s: Pick<LoginSettingsDto, "apple" | "emailLogin">): boolean {
  return s.apple && s.emailLogin !== "off";
}

/** The code channels switched on, in the order a code is tried (WhatsApp first). */
export function enabledCodeChannels(s: Pick<LoginMethodSwitches, "whatsappCode" | "smsCode">): OtpChannel[] {
  return [...(s.whatsappCode ? (["whatsapp"] as const) : []), ...(s.smsCode ? (["sms"] as const) : [])];
}

/** What apps built before the per-method switches read from `emailLogin`: "off" once neither Google nor Apple is open, otherwise the mode. */
export function publicEmailLoginMode(s: Pick<LoginSettingsDto, "google" | "apple" | "emailLogin">): EmailLoginMode {
  return googleSignInOpen(s) || appleSignInOpen(s) ? s.emailLogin : "off";
}

/** Why these settings cannot be saved, or null. `marketChannels` are the code channels the country can send at all.
 * People must be left a way in, and accounts asked to add a phone number must be left a way to verify one. */
export function loginSettingsProblem(s: LoginSettingsDto, marketChannels: readonly OtpChannel[]): string | null {
  const codes = enabledCodeChannels(s).filter((c) => marketChannels.includes(c));
  if (!googleSignInOpen(s) && !appleSignInOpen(s) && codes.length === 0) {
    return "Keep at least one way to sign in switched on.";
  }
  if (codes.length === 0 && effectivePhoneRequirement(s) !== "off") {
    return "Accounts without a mobile number are being asked to add one, which needs a code: keep WhatsApp or SMS on, or stop asking first.";
  }
  return null;
}

/** Who an admin's "add your mobile number" in-app message would reach, for the Login methods page. An in-app message is a thread about one ad, so only
 * accounts that own an ad can receive it; the rest see the prompt when they next open the site or app. */
export interface MoveToMobileAudienceDto {
  /** Accounts with no mobile number. */
  emailOnly: number;
  /** Of those, the ones that own a live ad (the message goes into a thread about their newest one). */
  ownersWithAds: number;
  /** Of those, the ones already messaged (never sent twice). */
  alreadyMessaged: number;
}

export interface MoveToMobileSendResultDto {
  sent: number;
  skipped: number;
}

/** The `code` on the 403 for an action that needs a verified mobile number (also used when publishing). */
export const PHONE_VERIFICATION_REQUIRED_CODE = "PHONE_VERIFICATION_REQUIRED";

/** Ways a sign-in code can be sent to a phone. */
export const OTP_CHANNELS = ["whatsapp", "sms"] as const;
export type OtpChannel = (typeof OTP_CHANNELS)[number];

/** What the login screens may offer; public, so it holds nothing but the mode and the ways a code can be sent. */
export type LoginMethodsDto = Pick<LoginSettingsDto, "emailLogin" | "phoneRequirement"> &
  Partial<LoginMethodSwitches> & {
    /** The ways a sign-in code can be sent right now (a market's `otpChannels`, narrowed to the switches and to what the server can actually send). An older
     * server leaves it out: the screens then use their market's own list. */
    phoneCodeChannels?: OtpChannel[];
  };

/** The `code` on the 403 for a phone sign-in code (or a code to add a number) while both channels are switched off. */
export const PHONE_CODE_DISABLED_CODE = "PHONE_CODE_DISABLED";
export const PHONE_CODE_DISABLED_MESSAGE = "Signing in with a code is turned off right now. Please choose another way to log in.";
/** Said for a Google / Apple sign-in while that method is switched off. Carries `EMAIL_LOGIN_DISABLED_CODE` so every app version handles it. */
export const LOGIN_METHOD_DISABLED_MESSAGE = "This way of signing in is turned off. Please choose another way to log in.";

/** The `code` on the 403 a Google / Apple sign-in gets while that is closed to the account trying it. */
export const EMAIL_LOGIN_DISABLED_CODE = "EMAIL_LOGIN_DISABLED";
export const EMAIL_LOGIN_DISABLED_MESSAGE = "Please sign in with your mobile number.";

export function isEmailLoginMode(value: unknown): value is EmailLoginMode {
  return typeof value === "string" && (EMAIL_LOGIN_MODES as readonly string[]).includes(value);
}
