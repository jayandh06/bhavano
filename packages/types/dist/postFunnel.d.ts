/** One step of the `/post` posting-wizard funnel — see AdminService.getPostFunnel and
 * docs/plans/post-ad-funnel-step-tracking-and-entry-attribution.md. Ordered: each step's
 * `sessions` is a subset of the previous one's (a session reaching Details necessarily reached
 * Category first), except `/post` itself, which can undercount slightly under an `entry`/
 * `loggedIn` filter — see that doc's own note on why. */
export interface PostFunnelStepDto {
    /** The real or synthetic PageView path this step counts — `/post`, `/post/category`, etc. */
    path: string;
    label: string;
    sessions: number;
    /** null for the first step, which has nothing to compare against. */
    pctOfPrevious: number | null;
}
export interface PostFunnelDto {
    steps: PostFunnelStepDto[];
}
/** One row of the "what blocks Preview" table: how often a field was the first thing in the way when a seller
 * tapped Preview with things left. */
export interface PostDetailsBlockerDto {
    /** The target name from `postDetailsIssues`: `location`, `price`, `photos`, `title`, ..., or `attr:<field key>`. */
    field: string;
    category: string | null;
    /** Distinct sessions this blocked at least once. */
    sessions: number;
    /** Total blocked Preview taps. */
    taps: number;
}
/** Where sellers stalled: the last field touched in sessions that left Details without going on to Preview. */
export interface PostDetailsExitDto {
    field: string | null;
    sessions: number;
    /** Median seconds spent on Details by those sessions. */
    medianSeconds: number | null;
    /** How many of those sessions had set the map pin (a `pin_set` event), so "location" exits can be told apart:
     * stuck on the map, or past it. Sessions from before the event existed count as without. */
    withPin: number;
    /** Median number of problems still left when they went (from the release that sends it; null before). */
    medianLeft: number | null;
}
/** One question of the guided flow: how many sessions finished it, skipped it or came back to change it. With the exits table
 * (`question` events and `details_exit` name the same question ids) it shows where the conversation loses people. */
export interface PostGuidedQuestionDto {
    question: string;
    doneSessions: number;
    skippedSessions: number;
    changedSessions: number;
    /** Sessions that left for the full form from this question. */
    switchedSessions: number;
    /** Median seconds spent on it by those who finished. */
    medianSeconds: number | null;
}
/** One choice on the first screen (docs/plans/us-fix-first.md). */
export interface PostStartChoiceDto {
    /** `intent:rent`, `category:apartment`, `draft:continue`, ... */
    choice: string;
    sessions: number;
}
/** Field-level view of the Details step (docs/plans/post-details-step-experience.md, Phase 0), built from the
 * `/post/field` events the wizards write. */
export interface PostDetailsBlockersDto {
    /** Sessions that opened Details / that went on to Preview, in the same window, for the conversion figure. */
    sessionsAtDetails: number;
    sessionsAtPreview: number;
    /** Sessions that touched any field on Details. */
    sessionsTouched: number;
    /** Sessions that tapped Preview while something was left. */
    sessionsBlocked: number;
    /** Median seconds from opening Details to the first field touched. */
    medianSecondsToFirstTouch: number | null;
    /** Sessions that set the map pin, and how: search, tap, drag or gps (a session can use more than one). */
    sessionsPinSet: number;
    pinMethods: {
        method: string;
        sessions: number;
    }[];
    /** Sessions that finished the location after placing the pin (docs/plans/faster-location-pin-step.md): times placed or moved, seconds
     * from the first pin to moving on, and how far the final pin was from the first (`PIN_SHIFT_BANDS`). */
    pinSettled: {
        sessions: number;
        medianMoves: number | null;
        medianSecondsAfterFirst: number | null;
        shifts: {
            band: string;
            sessions: number;
        }[];
    };
    /** Sessions in which the pin's city and area could not be looked up at least once. */
    sessionsPinLookupFailed: number;
    blockers: PostDetailsBlockerDto[];
    exits: PostDetailsExitDto[];
    /** Guided sessions only; empty for the two forms. In the order sellers met them (most finished first). */
    questions: PostGuidedQuestionDto[];
    /** The first screen: what was tapped, and sessions that left the site from it having tapped nothing / something. */
    startChoices: PostStartChoiceDto[];
    startExits: {
        nothingTapped: number;
        afterTapping: number;
        medianSeconds: number | null;
    };
    /** Website visits that saw the first screen since taps were first recorded, or null for the app, which does not record them. */
    startSeen: PostStartSeenDto | null;
}
/** Counted from having seen the screen, so it includes people whose leaving was never sent (a phone user who switched app and did not
 * return). The three outcomes add up to `sessions`. */
export interface PostStartSeenDto {
    sessions: number;
    tapped: number;
    /** Reached Details with no tap recorded: an ad blocker, a lost request or an automated browser. */
    wentOnWithoutTap: number;
    /** No tap, and never reached Details. */
    nothingTapped: number;
}
export declare function countStartSeen(seen: Iterable<string>, tapped: ReadonlySet<string>, wentOn: ReadonlySet<string>): PostStartSeenDto;
/** Turns raw `/post/field` events into the blockers and exits tables. `events` are the PageView rows (session id +
 * path); malformed paths are ignored. A session counts as having *exited* only if it sent `details_exit` and never
 * reached Preview (`previewSessionIds`). */
export declare function summarizePostFieldEvents(events: {
    sessionId: string;
    path: string;
}[], parse: (path: string) => {
    event: string;
    field: string | null;
    category: string | null;
    ms: number | null;
    left?: number | null;
} | null, previewSessionIds: ReadonlySet<string>): Pick<PostDetailsBlockersDto, "sessionsTouched" | "sessionsBlocked" | "medianSecondsToFirstTouch" | "sessionsPinSet" | "pinMethods" | "pinSettled" | "sessionsPinLookupFailed" | "blockers" | "exits" | "questions" | "startChoices" | "startExits">;
