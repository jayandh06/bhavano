"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.POST_FIELD_PATH_PREFIX = exports.START_TAPS_SINCE = exports.PIN_SHIFT_BANDS = exports.PIN_SET_METHODS = exports.POST_FIELD_EVENTS = void 0;
exports.pinShiftBand = pinShiftBand;
exports.pinShiftLabel = pinShiftLabel;
exports.postFieldEventPath = postFieldEventPath;
exports.parsePostFieldEventPath = parsePostFieldEventPath;
exports.startChoiceLabel = startChoiceLabel;
exports.postFieldTargetLabel = postFieldTargetLabel;
/** Field-level events on the posting wizard's Details step, recorded as synthetic page visits so they show up
 * in admin's Page visits trail and feed the post-funnel "blocked at Preview" table (Phase 0 of
 * docs/plans/post-details-step-experience.md). Same trick as `/post/action` and `/post/error`.
 *
 * Path: `/post/field?event=<name>&field=<target>&category=<category>[&ms=<n>][&left=<n>]`. Deliberately not under
 * `/post/details` or `/post/category`: the funnel counts sessions by path prefix, and an event must not read as
 * another arrival at a step. Only a target name and a category travel, never what the seller typed. */
exports.POST_FIELD_EVENTS = [
    /** First time the seller touched a field on Details. `ms` is the time since the step opened. */
    "first_touch",
    /** Tapped Preview with things left. `field` is the first thing blocking, `left` how many remain. */
    "preview_blocked",
    /** Tapped the "N left" chip. */
    "chip_tapped",
    /** Left the step by any route other than Preview. `field` is the last thing touched (focused or tapped), `ms` how long
     * they stayed, `left` how many problems were still left. */
    "details_exit",
    /** A picked photo was refused before upload, on posting or editing. `field` is the reason (PhotoRejectReason); an unreadable
     * one from the website also says why since 2026-12-23: `unreadable:read_NotReadableError`, `unreadable:empty`, `unreadable:not_image`. */
    "photo_rejected",
    /** Tapped "Choose from Files instead", offered on Android after an unreadable photo. */
    "photo_files_opened",
    /** Picked photos through it. `field` is `worked` when at least one was usable, else `failed`. */
    "photo_files_used",
    /** The map pin was set or moved. `field` is how: `search` (a suggestion), `tap` (the map), `drag` (the pin), `map` (the map moved under the pin), `link` (a pasted
     * Google Maps link or coordinates) or `gps`
     * ("Use my current location"). `ms` is the time since Details opened. Sent once per way per visit to the step. */
    "pin_set",
    /** Moved on from the location with a pin placed in this visit. `field` is how far the final pin is from the first one (a
     * `PIN_SHIFT_BANDS` name, never a coordinate), `left` how many times it was placed or moved, `ms` the time since the first pin. */
    "pin_settled",
    /** The city and area of a pin could not be looked up; the seller was offered "Try again". */
    "pin_lookup_failed",
    /** Guided questions (docs/plans/post-ad-guided-conversation.md). `field` is the question's id (`rooms`, `price`, `extra_amenities`),
     * never the answer. Finished one: `ms` is the time spent on it, `left` how many required questions remain. */
    "question_done",
    /** Skipped an optional question, or put photos off until later. */
    "question_skipped",
    /** Went back to an earlier question, by Back or by "change". `field` is the question gone to. */
    "question_back",
    /** The first screen (what to do, what to list). `field` is the choice tapped: `intent:rent`, `category:apartment`, `draft:continue` or
     * `draft:new`; `ms` is the time since the screen opened. */
    "start_tap",
    /** Closed or left the site from the first screen. `field` is the last choice tapped, none when nothing was. */
    "start_exit",
    /** Left the guided questions for the full form, from question `field`. */
    "switched_to_form",
    /** Saved the ad to add photos later (docs/plans/save-ad-add-photos-later.md). `field` is always `photos`. */
    "saved_without_photos",
];
/** How a pin was placed, for `pin_set`. */
exports.PIN_SET_METHODS = ["search", "tap", "drag", "gps", "map", "link"];
/** How far a pin ended up from where it first landed, for `pin_settled`: `maxMeters` is exclusive. */
exports.PIN_SHIFT_BANDS = [
    { band: "none", maxMeters: 1, label: "Not moved" },
    { band: "under_50m", maxMeters: 50, label: "Under 50 m" },
    { band: "50_200m", maxMeters: 200, label: "50 to 200 m" },
    { band: "200m_1km", maxMeters: 1000, label: "200 m to 1 km" },
    { band: "1_5km", maxMeters: 5000, label: "1 to 5 km" },
    { band: "over_5km", maxMeters: Infinity, label: "Over 5 km" },
];
function pinShiftBand(meters) {
    return (exports.PIN_SHIFT_BANDS.find((b) => meters < b.maxMeters) ?? exports.PIN_SHIFT_BANDS[exports.PIN_SHIFT_BANDS.length - 1]).band;
}
function pinShiftLabel(band) {
    return exports.PIN_SHIFT_BANDS.find((b) => b.band === band)?.label ?? "Unknown";
}
/** When the website first recorded `start_tap`, per market. Earlier visits have no taps, which is not the same as tapping nothing. */
exports.START_TAPS_SINCE = { in: "2026-12-23T02:19:00Z", us: "2026-12-22T12:50:00Z" };
exports.POST_FIELD_PATH_PREFIX = "/post/field";
const SAFE = /^[A-Za-z0-9:_.-]{1,60}$/;
function postFieldEventPath(event, detail = {}) {
    const parts = [`event=${event}`];
    if (detail.field && SAFE.test(detail.field))
        parts.push(`field=${encodeURIComponent(detail.field)}`);
    if (detail.category && SAFE.test(detail.category))
        parts.push(`category=${encodeURIComponent(detail.category)}`);
    if (detail.ms !== undefined && Number.isFinite(detail.ms))
        parts.push(`ms=${Math.max(0, Math.round(detail.ms))}`);
    if (detail.left !== undefined && Number.isFinite(detail.left))
        parts.push(`left=${Math.max(0, Math.round(detail.left))}`);
    return `${exports.POST_FIELD_PATH_PREFIX}?${parts.join("&")}`;
}
/** Reads a `/post/field` path back, or null when it is not a well-formed one. */
function parsePostFieldEventPath(path) {
    if (!path.startsWith(exports.POST_FIELD_PATH_PREFIX))
        return null;
    const query = path.includes("?") ? path.slice(path.indexOf("?") + 1) : "";
    const params = {};
    for (const pair of query.split("&")) {
        const eq = pair.indexOf("=");
        if (eq <= 0)
            continue;
        try {
            params[pair.slice(0, eq)] = decodeURIComponent(pair.slice(eq + 1));
        }
        catch {
            return null;
        }
    }
    const event = params.event;
    if (!event || !exports.POST_FIELD_EVENTS.includes(event))
        return null;
    const num = (name) => (params[name] !== undefined && /^\d{1,9}$/.test(params[name]) ? Number(params[name]) : null);
    return {
        event: event,
        field: params.field ?? null,
        category: params.category ?? null,
        ms: num("ms"),
        left: num("left"),
    };
}
/** A first-screen choice as a readable label for admin: "intent:rent" becomes "Rent". */
function startChoiceLabel(choice) {
    if (!choice)
        return "nothing";
    if (choice === "draft:continue")
        return "Continue this ad";
    if (choice === "draft:new")
        return "Start a new ad";
    const words = choice.slice(choice.indexOf(":") + 1).replace(/_/g, " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
}
/** A target as a readable label for admin: "attr:carpetAreaSqft" becomes "carpetAreaSqft", "photos" stays. */
function postFieldTargetLabel(target) {
    if (!target)
        return "(none)";
    return target.startsWith("attr:") ? target.slice("attr:".length) : target;
}
