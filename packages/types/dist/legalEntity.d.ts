/** The legal entity behind the Bhavano brand. Shared by web and mobile so the name can never
 * drift between the two — DLT/telco header verification (and payment-aggregator onboarding)
 * rejects a submission when the registered entity name on the form doesn't appear verbatim on
 * the site, so `legalName` must stay character-for-character identical to the MCA record.
 * See docs/plans/finfolia-entity-disclosure.md. */
export declare const LEGAL_ENTITY: {
    /** Registered name at the MCA. Rendered verbatim wherever the operator is named. */
    readonly legalName: "Finfolia Technologies LLP";
    readonly brand: "Bhavano";
    readonly supportEmail: "support@bhavano.com";
    /** Bhavano's WhatsApp Business number, the same one MSG91 sends OTPs and notifications from
     * (MSG91_WHATSAPP_INTEGRATED_NUMBER). India only: every consumer renders it behind the India
     * market check. Chats sent to it land in the WhatsApp Business app on the team's phone. See
     * docs/plans/whatsapp-support-link.md. */
    readonly supportWhatsApp: "+91 86674 96339";
    /** Optional fields below are omitted from the UI until they're filled in — every consumer
     * renders them conditionally, so a blank here ships as a missing line rather than a visible
     * placeholder. */
    readonly llpin: string | undefined;
    readonly gstin: string | undefined;
    readonly supportPhone: string | undefined;
    readonly registeredAddress: {
        line1: string;
        line2?: string;
        city: string;
        state: string;
        pincode: string;
        country: string;
    } | undefined;
};
/** "Bhavano is a product of Finfolia Technologies LLP" — the one-line brand/entity link that
 * satisfies the "entity name is not mentioned in the website" check. */
export declare const ENTITY_TAGLINE: string;
/** Copyright line for the site footer. Names the entity, not the brand — a brand-only copyright
 * is exactly what fails verification. */
export declare function entityCopyright(year?: number): string;
/** A wa.me link that opens a chat with Bhavano's WhatsApp number (the app when installed, WhatsApp
 * Web otherwise), with an optional message already typed. wa.me wants the number as bare digits
 * with the country code and no "+". */
export declare function supportWhatsAppUrl(text?: string): string;
/** The message a "Chat on WhatsApp" link starts with, so the first message isn't blank. */
export declare const SUPPORT_WHATSAPP_GREETING = "Hi Bhavano, I need help with ";
/** The registered office as renderable lines, or `[]` when the address hasn't been filled in. */
export declare function entityAddressLines(): string[];
/** Long-form operator sentence used in Terms and Privacy — appends the LLPIN and registered
 * office only once those are set. */
export declare function entityOperatorSentence(): string;
