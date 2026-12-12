import type { ListingCategory } from "./index";
import type { FieldDef } from "./categoryFields";
import type { MarketId } from "./market";
import { type PostQuestion } from "./postQuestions";
/** The rules of the guided posting flow that are not about any one screen, shared by the website and the apps so both ask in the same order
 * and say the same things. */
/** Where a seller is in the guided questions (docs/plans/post-ad-guided-conversation.md). Saved with the draft; the answers themselves
 * are the form's own fields, so switching to the full form and back loses nothing. */
export interface GuidedProgress {
    /** Questions gone through, where an empty answer is allowed: the price ("Contact for price") and the optional ones, skipped or not. */
    answered: string[];
    /** Put off until the end ("I'll add photos later"). */
    deferred: string[];
    /** The question on screen, `GUIDED_SUMMARY`, or null to go to the first unfinished one. */
    current: string | null;
    /** Chose the full form instead. */
    fullForm: boolean;
}
export declare const GUIDED_SUMMARY = "summary";
export declare const NEW_GUIDED_PROGRESS: GuidedProgress;
/** What to show. A question stays up while it is being answered (typing the third bedroom digit must not move on), and the summary
 * only shows once nothing required is open and every optional question has been offered. */
export declare function guidedStep(input: {
    progress: GuidedProgress;
    required: PostQuestion[];
    optional: PostQuestion[];
    isDone: (question: PostQuestion) => boolean;
}): PostQuestion | typeof GUIDED_SUMMARY;
/** Where Next or Skip goes from `from`: the first unfinished question, then each optional one not offered yet, then the summary. Sellers
 * used to reach Preview without ever seeing the optional ones; now each is shown once, and can be skipped. */
export declare function guidedNext(input: {
    from: PostQuestion;
    deferred: readonly string[];
    answered: readonly string[];
    required: PostQuestion[];
    optional: PostQuestion[];
    isDone: (question: PostQuestion) => boolean;
}): string;
/** What the seller said to an optional question, in a few words, or "" when nothing. A counter still at its starting 0 is not an answer. */
export declare function optionalAnswerText(question: PostQuestion, attributes: Record<string, string | string[]>, marketId: MarketId): string;
/** Room counts as one-tap answers. "More" opens a number box, for anything not listed. */
export declare function countChoices(field: FieldDef, category: ListingCategory, marketId: MarketId): {
    value: string;
    label: string;
}[] | null;
/** Starters for "What would a visitor love about it?". Facts about the place only, never about who should live there (US fair housing,
 * and good practice everywhere), and nothing we would be vouching for, such as a clear title. */
export declare function noteIdeas(category: ListingCategory, marketId: MarketId): string[];
/** Adds an idea to the note as the next item in the sentence. */
export declare function addNoteIdea(note: string, idea: string): string;
/** A rollout share from the admin setting: a whole number from 0 to 100, and 0 (nobody) for anything else, so a bad value can never switch
 * a new form on for everyone. */
export declare function normalizeRolloutPercent(value: unknown): number;
/** Whether this visitor or app install is in the guided share. Cut from the top of the 0-99 range (the website's v2 form takes the bottom).
 * Without a key there is no fixed place in the range, so only 100 includes them. */
export declare function inGuidedShare(percent: number, viewerKey: string): boolean;
