/** How an advertiser wants to be told when a seeker contacts them — see docs/plans/owner-notification-channel-preferences.md. */
export declare const OWNER_ALERT_CHANNELS: readonly ["push", "whatsapp", "sms", "email"];
export type OwnerAlertChannel = (typeof OWNER_ALERT_CHANNELS)[number];
/** Order used until the owner says otherwise, and to fill in the channels they did not rank. The app is first because it is the fastest and free;
 * WhatsApp next because it is the only out-of-app channel that reaches the phone-only majority of owners. */
export declare const DEFAULT_OWNER_ALERT_ORDER: readonly OwnerAlertChannel[];
export declare const OWNER_ALERT_CHANNEL_LABELS: Record<OwnerAlertChannel, string>;
/** What happened that the owner is being told about. */
export type OwnerAlertKind = "message" | "interest" | "reveal" | "callback";
export interface OwnerAlertPreferenceDto {
    /** Ranked, first = tried first. Always a permutation of all four channels. */
    channels: OwnerAlertChannel[];
    /** False until the owner has chosen themselves (the default order is in force). Drives the one-time question after posting. */
    confirmed: boolean;
    /** Which paid channels are also open to ads that are not Featured, so the screens do not lock a channel the server will in fact use. */
    freeAdChannels: FreeAdChannels;
    /** Which channels can reach this account right now (an app install, a phone, an email address). Unavailable ones are shown but cannot be the top pick. */
    available: Record<OwnerAlertChannel, boolean>;
    /** Channels the owner switched off: never used for alerts and reminders about their ads. Absent from servers before 2026-12-08 (read as none). */
    offChannels?: OwnerAlertChannel[];
}
/** The channels an owner can switch off in Bhavano. App notifications are switched off in the phone's own settings, so they are not listed here.
 * See docs/plans/owner-channel-off-switches.md. */
export declare const SWITCHABLE_OWNER_CHANNELS: readonly OwnerAlertChannel[];
/** The channels a market can alert on: all four where WhatsApp and SMS alerts exist (`MarketConfig.phoneAlerts`, India), else the app and email (US). */
export declare function ownerAlertChannelsFor(phoneAlerts: boolean): OwnerAlertChannel[];
/** The on/off switches a market shows: WhatsApp, SMS and email where phone alerts exist, else email only. */
export declare function switchableChannelsFor(phoneAlerts: boolean): OwnerAlertChannel[];
/** Said on the alert card: someone with the app gets both free channels, whichever of them they put first (OwnerAlertsService.alert). */
export declare const APP_AND_EMAIL_NOTE = "With the app installed, you get an app notification and an email.";
/** The card's one-line note: the paid-channel explanation where WhatsApp and SMS exist, a plain one elsewhere. */
export declare function ownerAlertNoteFor(phoneAlerts: boolean, freeAds?: FreeAdChannels): string;
/** Keeps only switchable channel names, once each, in a fixed order. */
export declare function normalizeOffChannels(input: readonly string[] | null | undefined): OwnerAlertChannel[];
/** Puts `primary` first and keeps everyone else in the order they already had, so choosing a primary never scrambles the fallbacks. */
export declare function withPrimaryChannel(current: readonly OwnerAlertChannel[], primary: OwnerAlertChannel): OwnerAlertChannel[];
/** Drops unknown and repeated entries, then appends the channels that were left out, so a stored order is always complete. */
export declare function normalizeOwnerAlertOrder(input: readonly string[] | null | undefined): OwnerAlertChannel[];
/** WhatsApp and SMS cost money per message, so they are part of Featured ads (Instant Alerts is included in every boost). Push and email are free for everyone. */
export declare const PAID_OWNER_ALERT_CHANNELS: readonly OwnerAlertChannel[];
export declare function isPaidOwnerAlertChannel(channel: OwnerAlertChannel): boolean;
/** The channel an alert about one ad actually goes out on: the first of the owner's order that can reach them and that this ad is allowed to use
 * (a paid channel only while the ad is Featured). Null when none can, which the Preview step treats as "choose or add one before posting". */
export declare function effectiveOwnerAlertChannel(order: readonly OwnerAlertChannel[], available: Record<OwnerAlertChannel, boolean>, featured: boolean, freeAds?: FreeAdChannels, off?: readonly OwnerAlertChannel[]): OwnerAlertChannel | null;
/** Which paid channels an admin has also opened to ads that are not Featured (Admin -> Settings -> Owner alerts). */
export interface FreeAdChannels {
    whatsapp: boolean;
    sms: boolean;
}
export declare const NO_FREE_AD_CHANNELS: FreeAdChannels;
export interface OwnerAlertSettingsDto {
    whatsappForFreeAds: boolean;
    smsForFreeAds: boolean;
    /** Tell owners of ads that are not Featured, by WhatsApp and at most once a day per ad, that someone viewed the ad while signed in. */
    interestForFreeAds: boolean;
}
/** Whether this channel may be used for an ad: always for the free ones; for WhatsApp / SMS when the ad is Featured or the admin opened it to all ads. */
export declare function paidChannelOpen(channel: OwnerAlertChannel, featured: boolean, freeAds?: FreeAdChannels): boolean;
/** The one-line explanation of what costs what, which changes with what the admin has opened. */
export declare function ownerAlertPricingNote(freeAds?: FreeAdChannels): string;
