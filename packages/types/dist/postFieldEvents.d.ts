/** Field-level events on the posting wizard's Details step, recorded as synthetic page visits so they show up
 * in admin's Page visits trail and feed the post-funnel "blocked at Preview" table (Phase 0 of
 * docs/plans/post-details-step-experience.md). Same trick as `/post/action` and `/post/error`.
 *
 * Path: `/post/field?event=<name>&field=<target>&category=<category>[&ms=<n>][&left=<n>]`. Deliberately not under
 * `/post/details` or `/post/category`: the funnel counts sessions by path prefix, and an event must not read as
 * another arrival at a step. Only a target name and a category travel, never what the seller typed. */
export declare const POST_FIELD_EVENTS: readonly ["first_touch", "preview_blocked", "chip_tapped", "details_exit", "photo_rejected", "photo_files_opened", "photo_files_used", "pin_set", "pin_settled", "pin_lookup_failed", "question_done", "question_skipped", "question_back", "start_tap", "start_exit", "switched_to_form", "saved_without_photos"];
/** How a pin was placed, for `pin_set`. */
export declare const PIN_SET_METHODS: readonly ["search", "tap", "drag", "gps", "map", "link"];
export type PinSetMethod = (typeof PIN_SET_METHODS)[number];
/** How far a pin ended up from where it first landed, for `pin_settled`: `maxMeters` is exclusive. */
export declare const PIN_SHIFT_BANDS: readonly [{
    readonly band: "none";
    readonly maxMeters: 1;
    readonly label: "Not moved";
}, {
    readonly band: "under_50m";
    readonly maxMeters: 50;
    readonly label: "Under 50 m";
}, {
    readonly band: "50_200m";
    readonly maxMeters: 200;
    readonly label: "50 to 200 m";
}, {
    readonly band: "200m_1km";
    readonly maxMeters: 1000;
    readonly label: "200 m to 1 km";
}, {
    readonly band: "1_5km";
    readonly maxMeters: 5000;
    readonly label: "1 to 5 km";
}, {
    readonly band: "over_5km";
    readonly maxMeters: number;
    readonly label: "Over 5 km";
}];
export declare function pinShiftBand(meters: number): string;
export declare function pinShiftLabel(band: string | null): string;
export type PostFieldEvent = (typeof POST_FIELD_EVENTS)[number];
/** When the website first recorded `start_tap`, per market. Earlier visits have no taps, which is not the same as tapping nothing. */
export declare const START_TAPS_SINCE: {
    readonly in: "2026-12-23T02:19:00Z";
    readonly us: "2026-12-22T12:50:00Z";
};
export declare const POST_FIELD_PATH_PREFIX = "/post/field";
export declare function postFieldEventPath(event: PostFieldEvent, detail?: {
    field?: string | null;
    category?: string | null;
    ms?: number;
    left?: number;
}): string;
export interface ParsedPostFieldEvent {
    event: PostFieldEvent;
    field: string | null;
    category: string | null;
    ms: number | null;
    left: number | null;
}
/** Reads a `/post/field` path back, or null when it is not a well-formed one. */
export declare function parsePostFieldEventPath(path: string): ParsedPostFieldEvent | null;
/** A first-screen choice as a readable label for admin: "intent:rent" becomes "Rent". */
export declare function startChoiceLabel(choice: string | null): string;
/** A target as a readable label for admin: "attr:carpetAreaSqft" becomes "carpetAreaSqft", "photos" stays. */
export declare function postFieldTargetLabel(target: string | null): string;
