"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VISIT_MAX_DAYS = exports.CALLBACK_NAME_MAX = exports.BUY_TIMELINE_LABELS = exports.BUY_TIMELINES = exports.CALLBACK_SHARING_LABELS = exports.CALLBACK_SHARING_TYPES = exports.VISIT_SLOT_LABELS = exports.VISIT_SLOTS = exports.DEFAULT_CALLBACK_REQUEST_SETTINGS = exports.CALLBACK_KINDS = void 0;
exports.callbackKindFor = callbackKindFor;
exports.callbackDetailsProblem = callbackDetailsProblem;
exports.callbackDetailsFor = callbackDetailsFor;
exports.callbackDetailLines = callbackDetailLines;
/** "Request a callback" on an ad: a seeker leaves a name and a mobile number confirmed by a code, no account needed, and the owner calls them. India only
 * (the US has the email version, guestEnquiry.ts). Free for both sides. See docs/plans/callback-requests.md. */
/** What the ad offers, which decides the admin switch and the optional question. */
exports.CALLBACK_KINDS = ["pg", "rent", "sell"];
/** Off until an admin turns a type on. */
exports.DEFAULT_CALLBACK_REQUEST_SETTINGS = { pg: false, rent: false, sell: false };
/** Null for goods and services (furniture, interiors): there is nothing to visit. */
function callbackKindFor(category, transactionType) {
    if (category === "furniture" || category === "interiors")
        return null;
    if (category === "pg")
        return "pg";
    return transactionType === "sell" ? "sell" : "rent";
}
exports.VISIT_SLOTS = ["morning", "afternoon", "evening"];
exports.VISIT_SLOT_LABELS = { morning: "Morning", afternoon: "Afternoon", evening: "Evening" };
exports.CALLBACK_SHARING_TYPES = ["single", "double", "triple", "dormitory"];
exports.CALLBACK_SHARING_LABELS = {
    single: "Single",
    double: "Double sharing",
    triple: "Triple sharing",
    dormitory: "Dormitory",
};
exports.BUY_TIMELINES = ["now", "three_months", "looking"];
exports.BUY_TIMELINE_LABELS = {
    now: "Ready to buy",
    three_months: "Within 3 months",
    looking: "Just looking",
};
exports.CALLBACK_NAME_MAX = 60;
/** A visit further out than this is not a plan. */
exports.VISIT_MAX_DAYS = 60;
const MOVE_IN_MAX_DAYS = 365;
function dateProblem(value, today, maxDays, what) {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
    // A date like 2027-02-31 rolls over, so it must read back as typed.
    if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
        return `Enter a valid ${what} date.`;
    if (value < today)
        return `The ${what} date has passed.`;
    if (date.getTime() - Date.parse(`${today}T00:00:00Z`) > maxDays * 86_400_000)
        return `Choose a ${what} date within ${maxDays} days.`;
    return null;
}
/** What is wrong with the optional answers, or null. `today` is the market's own date, YYYY-MM-DD. */
function callbackDetailsProblem(d, today) {
    if (d.visitSlot && !d.visitDate)
        return "Choose a day for the visit.";
    return ((d.visitDate ? dateProblem(d.visitDate, today, exports.VISIT_MAX_DAYS, "visit") : null) ??
        (d.moveInDate ? dateProblem(d.moveInDate, today, MOVE_IN_MAX_DAYS, "move-in") : null));
}
/** Keeps only the answers that belong to this kind of ad. */
function callbackDetailsFor(kind, d) {
    return {
        ...(d.visitDate ? { visitDate: d.visitDate } : {}),
        ...(d.visitDate && d.visitSlot ? { visitSlot: d.visitSlot } : {}),
        ...(kind !== "sell" && d.moveInDate ? { moveInDate: d.moveInDate } : {}),
        ...(kind === "pg" && d.sharingType ? { sharingType: d.sharingType } : {}),
        ...(kind === "sell" && d.buyTimeline ? { buyTimeline: d.buyTimeline } : {}),
    };
}
function dayText(value) {
    return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}
/** The answers in words, for the owner: ["Wants to visit Sat, 26 Dec, morning", "Double sharing"]. */
function callbackDetailLines(d) {
    const lines = [];
    if (d.visitDate)
        lines.push(`Wants to visit ${dayText(d.visitDate)}${d.visitSlot ? `, ${exports.VISIT_SLOT_LABELS[d.visitSlot].toLowerCase()}` : ""}`);
    if (d.moveInDate)
        lines.push(`Move-in ${dayText(d.moveInDate)}`);
    if (d.sharingType)
        lines.push(exports.CALLBACK_SHARING_LABELS[d.sharingType]);
    if (d.buyTimeline)
        lines.push(exports.BUY_TIMELINE_LABELS[d.buyTimeline]);
    return lines;
}
