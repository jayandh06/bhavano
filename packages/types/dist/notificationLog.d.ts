/** What a logged message is for, in the groups the admin notification log shows. See docs/plans/admin-notification-log-categories.md. */
export type NotificationCategory = "welcome" | "promotion" | "request" | "activity" | "search_alert" | "reminder" | "ad_status" | "purchase" | "other";
/** Every category in display order. */
export declare const NOTIFICATION_CATEGORIES: readonly {
    id: NotificationCategory;
    label: string;
    icon: string;
    description: string;
}[];
export declare const NOTIFICATION_CATEGORY_IDS: readonly NotificationCategory[];
export interface NotificationKindInfo {
    category: NotificationCategory;
    label: string;
    description: string;
}
/** The readable name, group and meaning of a logged kind. The stage kinds (`featured_expiry_3d`, `boost_followup_4h`) carry a number an
 * admin can change in Settings, so they are matched by pattern; anything unknown falls under Other with its raw name tidied up. */
export declare function notificationKindInfo(kind: string): NotificationKindInfo;
/** `channel` of a row that records a decision not to send (the ad was already Featured, the owner is a placeholder, ...). Never a message. */
export declare const NOT_SENT_CHANNEL = "skipped";
/** True for the row BoostFollowupJob adds after a follow-up went out, so that it is sent once. The message itself has its own `boost_promo`
 * row, so counting this one as well would report every follow-up twice. */
export declare function isDuplicateMarker(row: {
    kind: string;
    channel: string;
}): boolean;
/** Message counts. `total` is every message attempted, including failed ones, and never includes `notSent`. */
export interface NotificationCounts {
    total: number;
    email: number;
    whatsapp: number;
    push: number;
    sms: number;
    /** Messages in the owner's in-app Messages inbox (channel `in_app`). */
    inApp: number;
    /** Opened by the recipient. Only WhatsApp and in-app messages report this, so compare it with `trackable`, not `total`. */
    read: number;
    /** Messages on a channel that can report being read (WhatsApp and in-app). */
    trackable: number;
    failed: number;
    /** Sends the system decided against. */
    notSent: number;
}
/** One calendar day in the market's zone. */
export interface NotificationDaySummaryDto extends NotificationCounts {
    /** `YYYY-MM-DD`. */
    date: string;
}
export interface NotificationKindSummaryDto extends NotificationCounts {
    kind: string;
    lastAt: string;
}
/** A category's totals in the range, with one `total` per entry of `NotificationOverviewDto.dates`. */
export interface NotificationCategorySummaryDto extends NotificationCounts {
    category: NotificationCategory;
    daily: number[];
}
export interface NotificationRecipientDto {
    userId: string;
    userName: string | null;
    userPhone: string | null;
    userEmail: string | null;
    total: number;
    promotions: number;
}
/** The admin notification log's summary. `categories` ignores the category and kind filters (they are what the page offers to pick from);
 * everything else follows every filter. */
export interface NotificationOverviewDto {
    /** Every day from the first logged row to the last, oldest first, quiet days included. */
    dates: string[];
    categories: NotificationCategorySummaryDto[];
    totals: NotificationCounts;
    /** Different people messaged. Rows whose recipient was never recorded are not counted. */
    people: number;
    kinds: NotificationKindSummaryDto[];
    /** Newest first. */
    days: NotificationDaySummaryDto[];
    /** The people messaged most, most first. */
    topRecipients: NotificationRecipientDto[];
}
/** One recorded notification send, for the notification-log drill-down or a listing's history —
 * see AdminService.getNotificationDayDetail and getListingNotificationHistory.
 * `listingId`/`listingTitle` are present only for `ListingNotificationLog`-backed kinds (most of
 * them); `UserNotificationLog`-backed kinds (welcome, the daily activity digest) have neither.
 *
 * `userId`/`userName`/`userPhone`/`userEmail` are all null only for a `saved_search_match` row
 * logged before `ListingNotificationLog.userId` existed — that kind notifies the seeker whose
 * alert matched, not the listing's own owner, and the old rows never recorded who that was, so
 * there's nothing honest to show for them. Every other row (including newer `saved_search_match`
 * ones) always has a real recipient here. */
export interface NotificationLogEntryDto {
    kind: string;
    channel: string;
    sentAt: string;
    userId: string | null;
    userName: string | null;
    userPhone: string | null;
    userEmail: string | null;
    listingId?: string;
    listingTitle?: string;
    /** Provider callback status when available (WhatsApp); not all channels report it. For an in-app
     * message it comes from the message itself: `delivered` (in the owner's inbox, not opened yet),
     * `read` (the owner opened the thread) or `deleted`. */
    deliveryStatus?: string | null;
    /** When that status was reached: for an in-app message, when it was read (or deleted). */
    deliveryStatusAt?: string | null;
    /** For an owner alert (new message, interested view, number reveal): the channel the owner chose as their first, or null if they have not chosen. Absent for other kinds. Compare with `channel`, the one that actually delivered. */
    preferredChannel?: string | null;
    /** The opening of an in-app message. Other channels do not store what was sent. */
    messagePreview?: string | null;
}
