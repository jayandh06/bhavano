import type { ListingCategory, TransactionType } from "./index";
/** "Request a callback" on an ad: a seeker leaves a name and a mobile number confirmed by a code, no account needed, and the owner calls them. India only
 * (the US has the email version, guestEnquiry.ts). Free for both sides. See docs/plans/callback-requests.md. */
/** What the ad offers, which decides the admin switch and the optional question. */
export declare const CALLBACK_KINDS: readonly ["pg", "rent", "sell"];
export type CallbackKind = (typeof CALLBACK_KINDS)[number];
export type CallbackRequestSettingsDto = Record<CallbackKind, boolean>;
/** Off until an admin turns a type on. */
export declare const DEFAULT_CALLBACK_REQUEST_SETTINGS: CallbackRequestSettingsDto;
/** Null for goods and services (furniture, interiors): there is nothing to visit. */
export declare function callbackKindFor(category: ListingCategory, transactionType: TransactionType): CallbackKind | null;
export declare const VISIT_SLOTS: readonly ["morning", "afternoon", "evening"];
export type VisitSlot = (typeof VISIT_SLOTS)[number];
export declare const VISIT_SLOT_LABELS: Record<VisitSlot, string>;
export declare const CALLBACK_SHARING_TYPES: readonly ["single", "double", "triple", "dormitory"];
export type CallbackSharingType = (typeof CALLBACK_SHARING_TYPES)[number];
export declare const CALLBACK_SHARING_LABELS: Record<CallbackSharingType, string>;
export declare const BUY_TIMELINES: readonly ["now", "three_months", "looking"];
export type BuyTimeline = (typeof BUY_TIMELINES)[number];
export declare const BUY_TIMELINE_LABELS: Record<BuyTimeline, string>;
export declare const CALLBACK_NAME_MAX = 60;
/** A visit further out than this is not a plan. */
export declare const VISIT_MAX_DAYS = 60;
/** Everything but the name and number is optional. */
export interface CallbackDetails {
    /** YYYY-MM-DD. A wish, not a booking: the owner calls to agree the time. */
    visitDate?: string;
    visitSlot?: VisitSlot;
    moveInDate?: string;
    sharingType?: CallbackSharingType;
    buyTimeline?: BuyTimeline;
}
export interface CallbackRequestInput extends CallbackDetails {
    listingId: string;
    name: string;
    /** National number, 10 digits. */
    phone: string;
}
export interface CallbackRequestCreatedDto {
    id: string;
    /** True when no code is needed: a signed-in person using their own verified number. The owner has been told. */
    confirmed: boolean;
    /** Where the code went. */
    channel?: "whatsapp" | "sms";
}
/** One confirmed request, as the ad's owner sees it. */
export interface CallbackRequestDto extends CallbackDetails {
    id: string;
    name: string;
    phone: string;
    requestedAt: string;
    /** When the owner first tapped Call or WhatsApp, or null. */
    contactedAt: string | null;
}
/** Admin: the last 30 days for one kind of ad. */
export interface CallbackRequestStatsDto {
    kind: CallbackKind;
    codesSent: number;
    confirmed: number;
    opened: number;
    contacted: number;
}
export interface CallbackRequestAdminDto {
    settings: CallbackRequestSettingsDto;
    stats: CallbackRequestStatsDto[];
}
/** What is wrong with the optional answers, or null. `today` is the market's own date, YYYY-MM-DD. */
export declare function callbackDetailsProblem(d: CallbackDetails, today: string): string | null;
/** Keeps only the answers that belong to this kind of ad. */
export declare function callbackDetailsFor(kind: CallbackKind, d: CallbackDetails): CallbackDetails;
/** The answers in words, for the owner: ["Wants to visit Sat, 26 Dec, morning", "Double sharing"]. */
export declare function callbackDetailLines(d: CallbackDetails): string[];
