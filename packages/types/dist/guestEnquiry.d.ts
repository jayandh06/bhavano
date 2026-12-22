/** Enquiries from a visitor without an account (US, docs/plans/us-fix-first.md): a name, an email confirmed by a code, and for a rental the
 * move-in date. The same questions for everyone, on purpose: nothing here may ask about a protected characteristic. */
export declare const ENQUIRY_MESSAGE_MAX = 1000;
export declare const ENQUIRY_NAME_MAX = 80;
export interface GuestEnquiryInput {
    listingId: string;
    name: string;
    email: string;
    /** YYYY-MM-DD. Rentals only. */
    moveInDate?: string;
    message?: string;
}
/** What is wrong with a move-in date, or null. `today` is the market's own date, YYYY-MM-DD. */
export declare function moveInDateProblem(value: string | undefined, today: string): string | null;
