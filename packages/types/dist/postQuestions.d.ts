import type { ListingCategory, TransactionType } from "./index";
import { type FieldDef } from "./categoryFields";
import type { MarketId } from "./market";
import { type DetailsIssue } from "./postDetailsIssues";
/** The questions of the guided posting flow (docs/plans/post-ad-guided-conversation.md): which to ask, in what order, and
 * which fields each one covers. Built from `CATEGORY_FIELD_CONFIG`, so a new required field is asked without touching
 * this file, and a question is finished exactly when `postDetailsIssues` has nothing left to say about its fields: the
 * same rules as the full form and the server. Pure and shared, so the apps and a WhatsApp flow can reuse it. */
export interface PostQuestion {
    /** Stable name, written to analytics and to the saved draft. */
    id: string;
    kind: "fields" | "price" | "owner_type" | "location" | "photos" | "copy";
    prompt: string;
    /** Two or three words for the checklist ("Rooms"). */
    label: string;
    hint?: string;
    /** The category fields it asks for, in order. Empty for the wizard's own questions (price, location, photos, ...). */
    fields: FieldDef[];
    /** The `postDetailsIssues` targets that belong to it. */
    targets: string[];
    /** False for the optional questions offered once everything required is in. */
    required: boolean;
}
export interface PostQuestionInput {
    category: ListingCategory;
    transactionType: TransactionType;
    attributes: Record<string, string | string[]>;
    marketId?: MarketId;
    /** The separate "Are you the owner or an agent?" question is due (no "Posted by" field, and the profile has no answer). */
    askSellerType: boolean;
}
/** Every required question for this ad, in the order to ask them. */
export declare function requiredPostQuestions(input: PostQuestionInput): PostQuestion[];
/** The optional questions, one per section, for whatever the required ones did not cover. Never one per field: an apartment
 * for rent has more than twenty. School fields are left to the full form, which looks them up from the pin. */
export declare function optionalPostQuestions(input: PostQuestionInput): PostQuestion[];
/** What is still wrong with one question's answers. */
export declare function questionIssues(question: PostQuestion, issues: DetailsIssue[]): DetailsIssue[];
/** The question to go to for a problem found elsewhere (a blocked Preview), or null when no question covers it. */
export declare function questionForTarget(questions: PostQuestion[], target: string): PostQuestion | null;
/** The first unfinished question. Ones the seller put off ("I'll add photos later") come after the rest. */
export declare function nextPostQuestion(questions: PostQuestion[], isDone: (question: PostQuestion) => boolean, deferred?: readonly string[]): PostQuestion | null;
/** Required counters (bedrooms, bathrooms) used to start the full form at 0, which passed its checks untouched: an ad could go out with 0
 * bedrooms because nobody was asked. They start blank now; this drops the zeros from a draft saved before that, so the form asks once.
 * Not for newer drafts, where a 0 is the seller's own answer ("Studio"). */
export declare function withoutUnaskedDefaults(category: ListingCategory, attributes: Record<string, string | string[]>, marketId?: MarketId): Record<string, string | string[]>;
/** The answer to a question about category fields, in a few words ("2 bedrooms, 2 bathrooms"), or "" when nothing is answered.
 * The wizard's own questions (price, location, photos, text) are worded by the form that holds them. */
export declare function questionAnswerText(question: PostQuestion, attributes: Record<string, string | string[]>, marketId?: MarketId): string;
