/** Shared contract for the Contact Us support form — see
 * docs/plans/contact-us-support-form.md.
 *
 * Everything the form, the BFF DTO, and the Prisma enum need to agree on lives here, so a
 * topic or a size cap can't drift between the client-side check and the server that enforces
 * it. */

export const CONTACT_TOPICS = [
  "posting",
  "posting_feedback",
  "subscription",
  "account",
  "listing_report",
  // Reporting a message/sender in a conversation rather than a listing — same ticket pipeline,
  // no listingUrl context; the conversation/other party goes in the free-text message instead,
  // same as every other topic here with no dedicated structured target column.
  "user_report",
  "website",
  "other",
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export const CONTACT_TOPIC_LABELS: Record<ContactTopic, string> = {
  posting: "Trouble posting or editing an ad",
  // Deliberately distinct from "posting" above — that one is "something's broken", this one is
  // "it worked, but here's what would make it better" (e.g. a missing attribute for the
  // category just posted). Reached from the "Feedback" link on the post-ad success screen,
  // pre-selected there — see PostAdWizard.tsx.
  posting_feedback: "Feedback about posting an ad",
  subscription: "Subscription, boost, or payment",
  account: "Login, OTP, or profile",
  listing_report: "Report a listing",
  user_report: "Report a user or message",
  website: "Website bug or something looks wrong",
  other: "Something else",
};

/** "Stuck? Let us post it for you": the Contact form with the posting topic chosen and the message started, so a seller who gives up
 * on the form can hand the ad to support instead (staff post it with admin-assisted posting). Photos go as attachments. See
 * docs/plans/recover-sellers-who-leave-without-posting.md, item 2b. */
export const POST_FOR_ME_PATH = "/contact?topic=posting&help=post-for-me";
export const POST_FOR_ME_MESSAGE =
  "Please help me post my ad on Bhavano. What I want to list (type, sell or rent, city and area, price): ";

/** Topics where a link to the listing in question is the single most useful thing support can
 * be given — the form reveals the field only for these. */
export const TOPICS_WITH_LISTING_URL: ReadonlySet<ContactTopic> = new Set<ContactTopic>([
  "posting",
  "posting_feedback",
  "listing_report",
]);

/** Likewise for the Razorpay payment id, which turns a payment complaint into a lookup. */
export const TOPICS_WITH_PAYMENT_ID: ReadonlySet<ContactTopic> = new Set<ContactTopic>(["subscription"]);

export const MESSAGE_MIN_LENGTH = 20;
export const MESSAGE_MAX_LENGTH = 4000;

export const MAX_ATTACHMENTS = 3;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const MAX_ATTACHMENTS_TOTAL_BYTES = 10 * 1024 * 1024;

/** What the contact form's picker offers; the browser turns AVIF and BMP into JPEG before sending. HEIC is not offered, because the
 * server cannot decode it. Images only, and every one is re-encoded server-side (see the plan's step 7.3): that strips
 * EXIF the sender didn't know was there and makes polyglot files structurally impossible. A
 * format that can't be neutralised that way — PDF especially — is deliberately not here. */
export const ACCEPTED_ATTACHMENT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/bmp",
] as const;

/** Bots fill every input they find; this one is hidden from people, so a non-empty value is a
 * reliable bot signal. Named to look worth filling in. */
export const HONEYPOT_FIELD = "website";

/** Guards against scripted posts without a CAPTCHA — a human cannot read the page, choose a
 * topic and write 20+ characters this fast. */
export const MIN_DWELL_MS = 3000;

export interface SupportAttachmentInput {
  filename: string;
  mimeType: string;
  bytes: number;
}

export interface CreateSupportTicketInput {
  topic: ContactTopic;
  name: string;
  email: string;
  phone?: string;
  listingUrl?: string;
  paymentId?: string;
  message: string;
}

export interface CreateSupportTicketResponse {
  ticketId: string;
}
