/** What a logged message is for, in the groups the admin notification log shows. See docs/plans/admin-notification-log-categories.md. */
export type NotificationCategory =
  | "welcome"
  | "promotion"
  | "request"
  | "activity"
  | "search_alert"
  | "reminder"
  | "ad_status"
  | "purchase"
  | "other";

/** Every category in display order. */
export const NOTIFICATION_CATEGORIES: readonly { id: NotificationCategory; label: string; icon: string; description: string }[] = [
  { id: "welcome", label: "Welcome", icon: "👋", description: "Sent once to a new user after they sign up." },
  { id: "promotion", label: "Promotions", icon: "📣", description: "Offers to buy Featured or Instant Alerts." },
  { id: "request", label: "Requests to users", icon: "🙋", description: "Asks the user to do something for us: give feedback, add a number, claim an ad." },
  { id: "activity", label: "User activity", icon: "💬", description: "Tells an owner what someone did with their ad: message, like, interest, number view." },
  { id: "search_alert", label: "Search alerts", icon: "🔎", description: "Tells a seeker that a new ad matches their saved search." },
  { id: "reminder", label: "Reminders", icon: "⏰", description: "Unfinished ad, ageing ad, Featured period ending." },
  { id: "ad_status", label: "Ad status", icon: "📋", description: "The owner's ad was posted, approved or flagged." },
  { id: "purchase", label: "Purchases", icon: "🧾", description: "Confirms something the user paid for." },
  { id: "other", label: "Other", icon: "•", description: "Kinds this page does not know yet." },
];

export const NOTIFICATION_CATEGORY_IDS: readonly NotificationCategory[] = NOTIFICATION_CATEGORIES.map((c) => c.id);

export interface NotificationKindInfo {
  category: NotificationCategory;
  label: string;
  description: string;
}

/** The kinds written with a fixed name. A new `kind` in the BFF needs a line here, or it shows under Other. */
const KIND_INFO: Readonly<Record<string, NotificationKindInfo>> = {
  welcome: { category: "welcome", label: "Welcome", description: "Greets a new user after their first login." },

  boost_promo: { category: "promotion", label: "Featured offer", description: "Offers the owner of a live ad to make it Featured. Includes the automatic follow-ups." },
  featured_ended_1d: { category: "promotion", label: "Featured ended, buy again", description: "The day after a Featured period ends, with a button to buy it again." },
  listing_posted_reminder: { category: "promotion", label: "Posted ad check-in", description: "3 days after posting: suggests Featured, or gives tips if the ad is already Featured." },

  post_feedback_request: { category: "request", label: "Posting feedback request", description: "Asks an owner how posting their ad went." },
  move_to_mobile: { category: "request", label: "Add your mobile number", description: "Asks an email-only owner to add a mobile number." },
  claim_verification: { category: "request", label: "Claim your ad", description: "Asks an outreach contact to claim the ad made for them." },

  new_message: { category: "activity", label: "New chat message", description: "Someone sent the owner a message." },
  liked: { category: "activity", label: "Ad saved as favourite", description: "Someone saved the owner's ad." },
  listing_interest: { category: "activity", label: "Interested view", description: "A logged-in seeker showed interest in the ad." },
  callback_request: { category: "activity", label: "Callback request", description: "A seeker asked the owner to call them back." },
  callback_reminder: { category: "activity", label: "Callback reminder", description: "The owner had not opened a callback request by the next day." },
  contact_revealed: { category: "activity", label: "Number viewed", description: "A seeker viewed the owner's contact number." },
  daily_activity_digest: { category: "activity", label: "Daily activity summary", description: "The last 24 hours of views, favourites and messages on an owner's Featured ads." },

  saved_search_match: { category: "search_alert", label: "Saved search match", description: "A new ad matches the seeker's saved search." },

  pending_checkout_reminder: { category: "reminder", label: "Unpublished ad, reminder 1", description: "The owner made an ad but did not publish it." },
  pending_checkout_reminder_2: { category: "reminder", label: "Unpublished ad, reminder 2", description: "Second reminder about an ad that is still not published." },
  pending_checkout_reminder_3: { category: "reminder", label: "Unpublished ad, reminder 3", description: "Last reminder about an ad that is still not published." },
  listing_stale_reminder: { category: "reminder", label: "Ageing ad reminder", description: "The ad has been live for 30 days: renew it or close it." },

  posted: { category: "ad_status", label: "Ad posted", description: "Confirms that the owner's ad was received or went live." },
  approved: { category: "ad_status", label: "Ad approved", description: "A moderator approved the ad." },
  flagged: { category: "ad_status", label: "Ad flagged", description: "A moderator flagged the ad and asked for a fix." },

  boost_activated: { category: "purchase", label: "Featured activated", description: "Confirms a Featured purchase." },
  instant_alerts_activated: { category: "purchase", label: "Instant Alerts activated", description: "Confirms an Instant Alerts purchase." },
  boost_and_instant_alerts_activated: { category: "purchase", label: "Featured + Instant Alerts activated", description: "Confirms both, bought together." },
  buyer_premium_activated: { category: "purchase", label: "Buyer Premium activated", description: "Confirms a Buyer Premium purchase." },
  seller_slot_pack_activated: { category: "purchase", label: "Seller slot pack activated", description: "Confirms a slot pack purchase." },
  agent_pro_activated: { category: "purchase", label: "Agent Pro activated", description: "Confirms an Agent Pro purchase." },
  contact_reveal_credits_activated: { category: "purchase", label: "Contact credits added", description: "Confirms a contact credits purchase." },
};

/** The readable name, group and meaning of a logged kind. The stage kinds (`featured_expiry_3d`, `boost_followup_4h`) carry a number an
 * admin can change in Settings, so they are matched by pattern; anything unknown falls under Other with its raw name tidied up. */
export function notificationKindInfo(kind: string): NotificationKindInfo {
  if (Object.prototype.hasOwnProperty.call(KIND_INFO, kind)) return KIND_INFO[kind];
  const expiry = /^featured_expiry_(\d+)d$/.exec(kind);
  if (expiry) {
    const days = `${expiry[1]} day${expiry[1] === "1" ? "" : "s"}`;
    return { category: "reminder", label: `Featured ends in ${days}`, description: `Sent ${days} before a paid Featured period ends, with a Renew button.` };
  }
  const followup = /^boost_followup_(\d+)([hd])$/.exec(kind);
  if (followup) {
    const unit = followup[2] === "h" ? "hour" : "day";
    const after = `${followup[1]} ${unit}${followup[1] === "1" ? "" : "s"}`;
    return { category: "promotion", label: `Featured offer, ${after} after posting`, description: "An automatic follow-up. Sent ones are logged as Featured offer; only the ones held back appear here." };
  }
  const words = kind.replace(/_/g, " ").trim();
  return { category: "other", label: words ? words[0].toUpperCase() + words.slice(1) : "Unknown", description: `Logged as "${kind}".` };
}

/** `channel` of a row that records a decision not to send (the ad was already Featured, the owner is a placeholder, ...). Never a message. */
export const NOT_SENT_CHANNEL = "skipped";

/** True for the row BoostFollowupJob adds after a follow-up went out, so that it is sent once. The message itself has its own `boost_promo`
 * row, so counting this one as well would report every follow-up twice. */
export function isDuplicateMarker(row: { kind: string; channel: string }): boolean {
  return row.kind.startsWith("boost_followup_") && row.channel !== NOT_SENT_CHANNEL;
}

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
