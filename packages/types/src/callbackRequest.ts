import type { ListingCategory, TransactionType } from "./index";

/** "Request a callback" on an ad: a seeker leaves a name and a mobile number confirmed by a code, no account needed, and the owner calls them. India only
 * (the US has the email version, guestEnquiry.ts). Free for both sides. See docs/plans/callback-requests.md. */

/** What the ad offers, which decides the admin switch and the optional question. */
export const CALLBACK_KINDS = ["pg", "rent", "sell"] as const;
export type CallbackKind = (typeof CALLBACK_KINDS)[number];

export type CallbackRequestSettingsDto = Record<CallbackKind, boolean>;

/** Off until an admin turns a type on. */
export const DEFAULT_CALLBACK_REQUEST_SETTINGS: CallbackRequestSettingsDto = { pg: false, rent: false, sell: false };

/** Null for goods and services (furniture, interiors): there is nothing to visit. */
export function callbackKindFor(category: ListingCategory, transactionType: TransactionType): CallbackKind | null {
  if (category === "furniture" || category === "interiors") return null;
  if (category === "pg") return "pg";
  return transactionType === "sell" ? "sell" : "rent";
}

export const VISIT_SLOTS = ["morning", "afternoon", "evening"] as const;
export type VisitSlot = (typeof VISIT_SLOTS)[number];
export const VISIT_SLOT_LABELS: Record<VisitSlot, string> = { morning: "Morning", afternoon: "Afternoon", evening: "Evening" };

export const CALLBACK_SHARING_TYPES = ["single", "double", "triple", "dormitory"] as const;
export type CallbackSharingType = (typeof CALLBACK_SHARING_TYPES)[number];
export const CALLBACK_SHARING_LABELS: Record<CallbackSharingType, string> = {
  single: "Single",
  double: "Double sharing",
  triple: "Triple sharing",
  dormitory: "Dormitory",
};

export const BUY_TIMELINES = ["now", "three_months", "looking"] as const;
export type BuyTimeline = (typeof BUY_TIMELINES)[number];
export const BUY_TIMELINE_LABELS: Record<BuyTimeline, string> = {
  now: "Ready to buy",
  three_months: "Within 3 months",
  looking: "Just looking",
};

export const CALLBACK_NAME_MAX = 60;
/** A visit further out than this is not a plan. */
export const VISIT_MAX_DAYS = 60;
const MOVE_IN_MAX_DAYS = 365;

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

function dateProblem(value: string, today: string, maxDays: number, what: string): string | null {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
  // A date like 2027-02-31 rolls over, so it must read back as typed.
  if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return `Enter a valid ${what} date.`;
  if (value < today) return `The ${what} date has passed.`;
  if (date.getTime() - Date.parse(`${today}T00:00:00Z`) > maxDays * 86_400_000) return `Choose a ${what} date within ${maxDays} days.`;
  return null;
}

/** What is wrong with the optional answers, or null. `today` is the market's own date, YYYY-MM-DD. */
export function callbackDetailsProblem(d: CallbackDetails, today: string): string | null {
  if (d.visitSlot && !d.visitDate) return "Choose a day for the visit.";
  return (
    (d.visitDate ? dateProblem(d.visitDate, today, VISIT_MAX_DAYS, "visit") : null) ??
    (d.moveInDate ? dateProblem(d.moveInDate, today, MOVE_IN_MAX_DAYS, "move-in") : null)
  );
}

/** Keeps only the answers that belong to this kind of ad. */
export function callbackDetailsFor(kind: CallbackKind, d: CallbackDetails): CallbackDetails {
  return {
    ...(d.visitDate ? { visitDate: d.visitDate } : {}),
    ...(d.visitDate && d.visitSlot ? { visitSlot: d.visitSlot } : {}),
    ...(kind !== "sell" && d.moveInDate ? { moveInDate: d.moveInDate } : {}),
    ...(kind === "pg" && d.sharingType ? { sharingType: d.sharingType } : {}),
    ...(kind === "sell" && d.buyTimeline ? { buyTimeline: d.buyTimeline } : {}),
  };
}

function dayText(value: string): string {
  return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** The answers in words, for the owner: ["Wants to visit Sat, 26 Dec, morning", "Double sharing"]. */
export function callbackDetailLines(d: CallbackDetails): string[] {
  const lines: string[] = [];
  if (d.visitDate) lines.push(`Wants to visit ${dayText(d.visitDate)}${d.visitSlot ? `, ${VISIT_SLOT_LABELS[d.visitSlot].toLowerCase()}` : ""}`);
  if (d.moveInDate) lines.push(`Move-in ${dayText(d.moveInDate)}`);
  if (d.sharingType) lines.push(CALLBACK_SHARING_LABELS[d.sharingType]);
  if (d.buyTimeline) lines.push(BUY_TIMELINE_LABELS[d.buyTimeline]);
  return lines;
}
