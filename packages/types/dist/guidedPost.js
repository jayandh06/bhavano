"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NEW_GUIDED_PROGRESS = exports.GUIDED_SUMMARY = void 0;
exports.guidedStep = guidedStep;
exports.guidedNext = guidedNext;
exports.optionalAnswerText = optionalAnswerText;
exports.countChoices = countChoices;
exports.noteIdeas = noteIdeas;
exports.addNoteIdea = addNoteIdea;
exports.normalizeRolloutPercent = normalizeRolloutPercent;
exports.inGuidedShare = inGuidedShare;
const loginNudge_1 = require("./loginNudge");
const postQuestions_1 = require("./postQuestions");
exports.GUIDED_SUMMARY = "summary";
exports.NEW_GUIDED_PROGRESS = { answered: [], deferred: [], current: null, fullForm: false };
/** What to show. A question stays up while it is being answered (typing the third bedroom digit must not move on), and the summary
 * only shows once nothing required is open and every optional question has been offered. */
function guidedStep(input) {
    const { progress, required, optional, isDone } = input;
    const onScreen = [...required, ...optional].find((q) => q.id === progress.current);
    if (onScreen)
        return onScreen;
    const open = (0, postQuestions_1.nextPostQuestion)(required, isDone, progress.deferred);
    if (open)
        return open;
    // Already on the summary (a change link from Preview leads there): not sent back into the optional ones.
    if (progress.current === exports.GUIDED_SUMMARY)
        return exports.GUIDED_SUMMARY;
    return optional.find((q) => !progress.answered.includes(q.id)) ?? exports.GUIDED_SUMMARY;
}
/** Where Next or Skip goes from `from`: the first unfinished question, then each optional one not offered yet, then the summary. Sellers
 * used to reach Preview without ever seeing the optional ones; now each is shown once, and can be skipped. */
function guidedNext(input) {
    const { from, deferred, answered, required, optional, isDone } = input;
    const open = (0, postQuestions_1.nextPostQuestion)(required, (q) => (q.id === from.id && !deferred.includes(q.id)) || isDone(q), deferred);
    if (open)
        return open.id;
    return optional.find((q) => q.id !== from.id && !answered.includes(q.id))?.id ?? exports.GUIDED_SUMMARY;
}
/** What the seller said to an optional question, in a few words, or "" when nothing. A counter still at its starting 0 is not an answer. */
function optionalAnswerText(question, attributes, marketId) {
    const said = { ...attributes };
    for (const field of question.fields)
        if (said[field.key] === field.defaultValue)
            delete said[field.key];
    const any = question.fields.some((f) => said[f.key] !== undefined && said[f.key].length > 0);
    // Only "no" answers have no words of their own.
    return any ? (0, postQuestions_1.questionAnswerText)(question, said, marketId) || "Added" : "";
}
/** Room counts as one-tap answers. "More" opens a number box, for anything not listed. */
function countChoices(field, category, marketId) {
    if (field.type !== "number" || (field.key !== "bedrooms" && field.key !== "bathrooms"))
        return null;
    const numbers = field.decimal ? ["1", "1.5", "2", "2.5", "3", "3.5"] : ["1", "2", "3", "4", "5"];
    const out = numbers.map((value) => ({ value, label: value }));
    // Only where a home without a separate bedroom is a thing. Anywhere else a 0 would be a mistake.
    if (field.key === "bedrooms" && (category === "apartment" || category === "condo")) {
        out.unshift({ value: "0", label: marketId === "us" ? "Studio" : "1 RK / studio" });
    }
    return out;
}
/** Starters for "What would a visitor love about it?". Facts about the place only, never about who should live there (US fair housing,
 * and good practice everywhere), and nothing we would be vouching for, such as a clear title. */
function noteIdeas(category, marketId) {
    const transit = marketId === "us" ? "Close to public transit" : "Close to the metro or bus stop";
    switch (category) {
        case "plot":
            return ["Corner plot", "Wide road in front", "Level land", "Water and power nearby", "Close to the highway"];
        case "commercial":
            return ["On the main road", "Ready to move in", "Plenty of parking", transit, "Lots of natural light"];
        case "coworking":
            return ["Fast internet", "Meeting rooms on site", transit, "Plenty of parking", "Open late"];
        case "storage":
            return ["Dry and clean", "Easy to load and unload", "Drive-up access", "Open late"];
        case "furniture":
            return ["Barely used", "Solid wood", "Easy to take apart", "Bought recently"];
        case "interiors":
            return ["Free first visit", "Work finished on time", "Photos of past work to show", "Clear written quote"];
        default:
            return ["Bright and airy", "On a quiet street", "Recently renovated", transit, "Close to shops", "Good view"];
    }
}
/** Adds an idea to the note as the next item in the sentence. */
function addNoteIdea(note, idea) {
    const text = note.trim();
    if (!text)
        return idea;
    return /[.!?,]$/.test(text) ? `${text} ${idea}` : `${text}, ${idea.charAt(0).toLowerCase()}${idea.slice(1)}`;
}
/** A rollout share from the admin setting: a whole number from 0 to 100, and 0 (nobody) for anything else, so a bad value can never switch
 * a new form on for everyone. */
function normalizeRolloutPercent(value) {
    if (typeof value !== "number" || !Number.isInteger(value))
        return 0;
    return Math.min(100, Math.max(0, value));
}
/** Whether this visitor or app install is in the guided share. Cut from the top of the 0-99 range (the website's v2 form takes the bottom).
 * Without a key there is no fixed place in the range, so only 100 includes them. */
function inGuidedShare(percent, viewerKey) {
    if (percent >= 100)
        return true;
    return percent > 0 && viewerKey !== "" && (0, loginNudge_1.rolloutBucket)(viewerKey) >= 100 - percent;
}
