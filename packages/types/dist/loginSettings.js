"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EMAIL_LOGIN_DISABLED_MESSAGE = exports.EMAIL_LOGIN_DISABLED_CODE = exports.LOGIN_METHOD_DISABLED_MESSAGE = exports.PHONE_CODE_DISABLED_MESSAGE = exports.PHONE_CODE_DISABLED_CODE = exports.OTP_CHANNELS = exports.PHONE_VERIFICATION_REQUIRED_CODE = exports.DEFAULT_LOGIN_METHOD_SWITCHES = exports.DEFAULT_PHONE_REQUIREMENT_MODE = exports.PHONE_REQUIREMENT_MODES = exports.DEFAULT_EMAIL_LOGIN_MODE = exports.EMAIL_LOGIN_MODES = void 0;
exports.isPhoneRequirementMode = isPhoneRequirementMode;
exports.effectivePhoneRequirement = effectivePhoneRequirement;
exports.emailLoginIsRestricted = emailLoginIsRestricted;
exports.googleSignInOpen = googleSignInOpen;
exports.appleSignInOpen = appleSignInOpen;
exports.enabledCodeChannels = enabledCodeChannels;
exports.publicEmailLoginMode = publicEmailLoginMode;
exports.loginSettingsProblem = loginSettingsProblem;
exports.isEmailLoginMode = isEmailLoginMode;
/** Whether signing in with an email identity (Google, Apple) is allowed, set by an admin. Phone OTP is always allowed.
 * - all: as before.
 * - existing_only: people who already have an account can still use Google / Apple, but a brand-new account cannot be created that way (stops throwaway-email sign-ups).
 * - existing_no_phone: the migration to mobile. Only an existing account that has NO mobile number can use Google / Apple, and it is made to verify one straight away (the
 *   "required" prompt and the contact-details lock apply to it); once it has a number, Google / Apple are refused for it and it signs in with the mobile OTP.
 * - off: Google / Apple sign-in is closed to everyone except staff. */
exports.EMAIL_LOGIN_MODES = ["all", "existing_only", "existing_no_phone", "off"];
exports.DEFAULT_EMAIL_LOGIN_MODE = "all";
/** What accounts that have no mobile number (they signed up with Google / Apple) are asked to do, set by an admin. Moving everyone to mobile sign-in first.
 * - off: nothing extra.
 * - ask: a skippable "Add your mobile number" prompt every day they open the site or app.
 * - required: the prompt cannot be skipped, and contact details stay locked, until a mobile number is verified (they can still log out). */
exports.PHONE_REQUIREMENT_MODES = ["off", "ask", "required"];
exports.DEFAULT_PHONE_REQUIREMENT_MODE = "off";
function isPhoneRequirementMode(value) {
    return typeof value === "string" && exports.PHONE_REQUIREMENT_MODES.includes(value);
}
/** The phone requirement actually in force: the migration mode forces "required" whatever the separate setting says. */
function effectivePhoneRequirement(settings) {
    return settings.emailLogin === "existing_no_phone" ? "required" : settings.phoneRequirement;
}
/** True when the login screens should still show Google / Apple (with a note that it is for existing accounts only). */
function emailLoginIsRestricted(mode) {
    return mode === "existing_only" || mode === "existing_no_phone";
}
exports.DEFAULT_LOGIN_METHOD_SWITCHES = { google: true, apple: true, whatsappCode: true, smsCode: true };
/** Google sign-in is open: switched on, and not closed by the "off" mode (which older settings used for "no Google or Apple"). */
function googleSignInOpen(s) {
    return s.google && s.emailLogin !== "off";
}
function appleSignInOpen(s) {
    return s.apple && s.emailLogin !== "off";
}
/** The code channels switched on, in the order a code is tried (WhatsApp first). */
function enabledCodeChannels(s) {
    return [...(s.whatsappCode ? ["whatsapp"] : []), ...(s.smsCode ? ["sms"] : [])];
}
/** What apps built before the per-method switches read from `emailLogin`: "off" once neither Google nor Apple is open, otherwise the mode. */
function publicEmailLoginMode(s) {
    return googleSignInOpen(s) || appleSignInOpen(s) ? s.emailLogin : "off";
}
/** Why these settings cannot be saved, or null. `marketChannels` are the code channels the country can send at all.
 * People must be left a way in, and accounts asked to add a phone number must be left a way to verify one. */
function loginSettingsProblem(s, marketChannels) {
    const codes = enabledCodeChannels(s).filter((c) => marketChannels.includes(c));
    if (!googleSignInOpen(s) && !appleSignInOpen(s) && codes.length === 0) {
        return "Keep at least one way to sign in switched on.";
    }
    if (codes.length === 0 && effectivePhoneRequirement(s) !== "off") {
        return "Accounts without a mobile number are being asked to add one, which needs a code: keep WhatsApp or SMS on, or stop asking first.";
    }
    return null;
}
/** The `code` on the 403 for an action that needs a verified mobile number (also used when publishing). */
exports.PHONE_VERIFICATION_REQUIRED_CODE = "PHONE_VERIFICATION_REQUIRED";
/** Ways a sign-in code can be sent to a phone. */
exports.OTP_CHANNELS = ["whatsapp", "sms"];
/** The `code` on the 403 for a phone sign-in code (or a code to add a number) while both channels are switched off. */
exports.PHONE_CODE_DISABLED_CODE = "PHONE_CODE_DISABLED";
exports.PHONE_CODE_DISABLED_MESSAGE = "Signing in with a code is turned off right now. Please choose another way to log in.";
/** Said for a Google / Apple sign-in while that method is switched off. Carries `EMAIL_LOGIN_DISABLED_CODE` so every app version handles it. */
exports.LOGIN_METHOD_DISABLED_MESSAGE = "This way of signing in is turned off. Please choose another way to log in.";
/** The `code` on the 403 a Google / Apple sign-in gets while that is closed to the account trying it. */
exports.EMAIL_LOGIN_DISABLED_CODE = "EMAIL_LOGIN_DISABLED";
exports.EMAIL_LOGIN_DISABLED_MESSAGE = "Please sign in with your mobile number.";
function isEmailLoginMode(value) {
    return typeof value === "string" && exports.EMAIL_LOGIN_MODES.includes(value);
}
