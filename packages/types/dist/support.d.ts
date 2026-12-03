/** Shared contract for the Contact Us support form — see
 * docs/plans/contact-us-support-form.md.
 *
 * Everything the form, the BFF DTO, and the Prisma enum need to agree on lives here, so a
 * topic or a size cap can't drift between the client-side check and the server that enforces
 * it. */
export declare const CONTACT_TOPICS: readonly ["posting", "posting_feedback", "subscription", "account", "listing_report", "user_report", "website", "other"];
export type ContactTopic = (typeof CONTACT_TOPICS)[number];
export declare const CONTACT_TOPIC_LABELS: Record<ContactTopic, string>;
/** "Stuck? Let us post it for you": the Contact form with the posting topic chosen and the message started, so a seller who gives up
 * on the form can hand the ad to support instead (staff post it with admin-assisted posting). Photos go as attachments. See
 * docs/plans/recover-sellers-who-leave-without-posting.md, item 2b. */
export declare const POST_FOR_ME_PATH = "/contact?topic=posting&help=post-for-me";
export declare const POST_FOR_ME_MESSAGE = "Please help me post my ad on Bhavano. What I want to list (type, sell or rent, city and area, price): ";
/** Topics where a link to the listing in question is the single most useful thing support can
 * be given — the form reveals the field only for these. */
export declare const TOPICS_WITH_LISTING_URL: ReadonlySet<ContactTopic>;
/** Likewise for the Razorpay payment id, which turns a payment complaint into a lookup. */
export declare const TOPICS_WITH_PAYMENT_ID: ReadonlySet<ContactTopic>;
export declare const MESSAGE_MIN_LENGTH = 20;
export declare const MESSAGE_MAX_LENGTH = 4000;
export declare const MAX_ATTACHMENTS = 3;
export declare const MAX_ATTACHMENT_BYTES: number;
export declare const MAX_ATTACHMENTS_TOTAL_BYTES: number;
/** What the contact form's picker offers; the browser turns AVIF and BMP into JPEG before sending. HEIC is not offered, because the
 * server cannot decode it. Images only, and every one is re-encoded server-side (see the plan's step 7.3): that strips
 * EXIF the sender didn't know was there and makes polyglot files structurally impossible. A
 * format that can't be neutralised that way — PDF especially — is deliberately not here. */
export declare const ACCEPTED_ATTACHMENT_MIME_TYPES: readonly ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/bmp"];
/** Bots fill every input they find; this one is hidden from people, so a non-empty value is a
 * reliable bot signal. Named to look worth filling in. */
export declare const HONEYPOT_FIELD = "website";
/** Guards against scripted posts without a CAPTCHA — a human cannot read the page, choose a
 * topic and write 20+ characters this fast. */
export declare const MIN_DWELL_MS = 3000;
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
