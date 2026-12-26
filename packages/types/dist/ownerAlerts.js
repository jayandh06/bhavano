"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NO_FREE_AD_CHANNELS = exports.PAID_OWNER_ALERT_CHANNELS = exports.APP_AND_EMAIL_NOTE = exports.SWITCHABLE_OWNER_CHANNELS = exports.OWNER_ALERT_CHANNEL_LABELS = exports.DEFAULT_OWNER_ALERT_ORDER = exports.OWNER_ALERT_CHANNELS = void 0;
exports.ownerAlertChannelsFor = ownerAlertChannelsFor;
exports.switchableChannelsFor = switchableChannelsFor;
exports.ownerAlertNoteFor = ownerAlertNoteFor;
exports.normalizeOffChannels = normalizeOffChannels;
exports.withPrimaryChannel = withPrimaryChannel;
exports.normalizeOwnerAlertOrder = normalizeOwnerAlertOrder;
exports.isPaidOwnerAlertChannel = isPaidOwnerAlertChannel;
exports.effectiveOwnerAlertChannel = effectiveOwnerAlertChannel;
exports.paidChannelOpen = paidChannelOpen;
exports.ownerAlertPricingNote = ownerAlertPricingNote;
/** How an advertiser wants to be told when a seeker contacts them — see docs/plans/owner-notification-channel-preferences.md. */
exports.OWNER_ALERT_CHANNELS = ["push", "whatsapp", "sms", "email"];
/** Order used until the owner says otherwise, and to fill in the channels they did not rank. The app is first because it is the fastest and free;
 * WhatsApp next because it is the only out-of-app channel that reaches the phone-only majority of owners. */
exports.DEFAULT_OWNER_ALERT_ORDER = exports.OWNER_ALERT_CHANNELS;
exports.OWNER_ALERT_CHANNEL_LABELS = {
    push: "Mobile App notification",
    whatsapp: "WhatsApp",
    sms: "SMS",
    email: "Email",
};
/** The channels an owner can switch off in Bhavano. App notifications are switched off in the phone's own settings, so they are not listed here.
 * See docs/plans/owner-channel-off-switches.md. */
exports.SWITCHABLE_OWNER_CHANNELS = ["whatsapp", "sms", "email"];
/** The channels a market can alert on: all four where WhatsApp and SMS alerts exist (`MarketConfig.phoneAlerts`, India), else the app and email (US). */
function ownerAlertChannelsFor(phoneAlerts) {
    return phoneAlerts ? [...exports.OWNER_ALERT_CHANNELS] : exports.OWNER_ALERT_CHANNELS.filter((c) => !isPaidOwnerAlertChannel(c));
}
/** The on/off switches a market shows: WhatsApp, SMS and email where phone alerts exist, else email only. */
function switchableChannelsFor(phoneAlerts) {
    return exports.SWITCHABLE_OWNER_CHANNELS.filter((c) => phoneAlerts || !isPaidOwnerAlertChannel(c));
}
/** Said on the alert card: someone with the app gets both free channels, whichever of them they put first (OwnerAlertsService.alert). */
exports.APP_AND_EMAIL_NOTE = "With the app installed, you get an app notification and an email.";
/** The card's one-line note: the paid-channel explanation where WhatsApp and SMS exist, a plain one elsewhere. */
function ownerAlertNoteFor(phoneAlerts, freeAds = exports.NO_FREE_AD_CHANNELS) {
    return phoneAlerts ? ownerAlertPricingNote(freeAds) : "App notifications and email are free.";
}
/** Keeps only switchable channel names, once each, in a fixed order. */
function normalizeOffChannels(input) {
    const wanted = new Set(input ?? []);
    return exports.SWITCHABLE_OWNER_CHANNELS.filter((c) => wanted.has(c));
}
/** Puts `primary` first and keeps everyone else in the order they already had, so choosing a primary never scrambles the fallbacks. */
function withPrimaryChannel(current, primary) {
    return [primary, ...normalizeOwnerAlertOrder(current).filter((c) => c !== primary)];
}
/** Drops unknown and repeated entries, then appends the channels that were left out, so a stored order is always complete. */
function normalizeOwnerAlertOrder(input) {
    const seen = new Set();
    for (const c of input ?? []) {
        if (exports.OWNER_ALERT_CHANNELS.includes(c))
            seen.add(c);
    }
    for (const c of exports.DEFAULT_OWNER_ALERT_ORDER)
        seen.add(c);
    return [...seen];
}
/** WhatsApp and SMS cost money per message, so they are part of Featured ads (Instant Alerts is included in every boost). Push and email are free for everyone. */
exports.PAID_OWNER_ALERT_CHANNELS = ["whatsapp", "sms"];
function isPaidOwnerAlertChannel(channel) {
    return exports.PAID_OWNER_ALERT_CHANNELS.includes(channel);
}
/** The channel an alert about one ad actually goes out on: the first of the owner's order that can reach them and that this ad is allowed to use
 * (a paid channel only while the ad is Featured). Null when none can, which the Preview step treats as "choose or add one before posting". */
function effectiveOwnerAlertChannel(order, available, featured, freeAds = exports.NO_FREE_AD_CHANNELS, off = []) {
    return order.find((c) => available[c] && !off.includes(c) && paidChannelOpen(c, featured, freeAds)) ?? null;
}
exports.NO_FREE_AD_CHANNELS = { whatsapp: false, sms: false };
/** Whether this channel may be used for an ad: always for the free ones; for WhatsApp / SMS when the ad is Featured or the admin opened it to all ads. */
function paidChannelOpen(channel, featured, freeAds = exports.NO_FREE_AD_CHANNELS) {
    if (!isPaidOwnerAlertChannel(channel) || featured)
        return true;
    return channel === "whatsapp" ? freeAds.whatsapp : channel === "sms" ? freeAds.sms : false;
}
/** The one-line explanation of what costs what, which changes with what the admin has opened. */
function ownerAlertPricingNote(freeAds = exports.NO_FREE_AD_CHANNELS) {
    if (freeAds.whatsapp && freeAds.sms)
        return "Alerts by app, WhatsApp, SMS and email are on for all ads.";
    if (freeAds.whatsapp)
        return "Alerts by app, WhatsApp and email are on for all ads. SMS is included with Featured ads.";
    if (freeAds.sms)
        return "Alerts by app, SMS and email are on for all ads. WhatsApp is included with Featured ads.";
    return "App notifications and email are free. WhatsApp and SMS are included with Featured ads.";
}
