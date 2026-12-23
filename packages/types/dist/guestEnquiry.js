"use strict";
/** Enquiries from a visitor without an account (US, docs/plans/us-fix-first.md): a name, an email confirmed by a code, and for a rental the
 * move-in date. The same questions for everyone, on purpose: nothing here may ask about a protected characteristic. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ENQUIRY_NAME_MAX = exports.ENQUIRY_MESSAGE_MAX = void 0;
exports.moveInDateProblem = moveInDateProblem;
exports.ENQUIRY_MESSAGE_MAX = 1000;
exports.ENQUIRY_NAME_MAX = 80;
const MOVE_IN_MAX_DAYS = 730;
/** What is wrong with a move-in date, or null. `today` is the market's own date, YYYY-MM-DD. */
function moveInDateProblem(value, today) {
    if (!value)
        return "Choose when you would like to move in.";
    const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
    // A date like 2027-02-31 rolls over, so it must read back as typed.
    if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
        return "Enter a valid move-in date.";
    if (value < today)
        return "The move-in date has passed.";
    if (date.getTime() - Date.parse(`${today}T00:00:00Z`) > MOVE_IN_MAX_DAYS * 86_400_000)
        return "Choose a move-in date within two years.";
    return null;
}
