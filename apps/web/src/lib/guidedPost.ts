import type { ListingCategory } from "@bhavano/types";
import type { FieldDef } from "@bhavano/types/categoryFields";
import type { MarketId } from "@bhavano/types/market";
import { nextPostQuestion, type PostQuestion } from "@bhavano/types/postQuestions";

/** Where a seller is in the guided questions (docs/plans/post-ad-guided-conversation.md). Saved with the draft; the answers themselves
 * are the form's own fields, so switching to the full form and back loses nothing. */
export interface GuidedProgress {
  /** Questions gone through with Next. Only matters where an empty answer is allowed ("Contact for price"). */
  answered: string[];
  /** Put off until the end ("I'll add photos later"). */
  deferred: string[];
  /** The question on screen, `GUIDED_SUMMARY`, or null to go to the first unfinished one. */
  current: string | null;
  /** Chose the full form instead. */
  fullForm: boolean;
}

export const GUIDED_SUMMARY = "summary";
export const NEW_GUIDED_PROGRESS: GuidedProgress = { answered: [], deferred: [], current: null, fullForm: false };

/** What to show. A question stays up while it is being answered (typing the third bedroom digit must not move on), and the summary
 * only shows once nothing required is open. */
export function guidedStep(input: {
  progress: GuidedProgress;
  required: PostQuestion[];
  optional: PostQuestion[];
  isDone: (question: PostQuestion) => boolean;
}): PostQuestion | typeof GUIDED_SUMMARY {
  const { progress, required, optional, isDone } = input;
  const onScreen = [...required, ...optional].find((q) => q.id === progress.current);
  if (onScreen) return onScreen;
  return nextPostQuestion(required, isDone, progress.deferred) ?? GUIDED_SUMMARY;
}

/** Where Next goes from `from`: the first unfinished question, or after the required ones the next optional one, then the summary. */
export function guidedNext(input: {
  from: PostQuestion;
  deferred: readonly string[];
  required: PostQuestion[];
  optional: PostQuestion[];
  isDone: (question: PostQuestion) => boolean;
}): string {
  const { from, deferred, required, optional, isDone } = input;
  const open = nextPostQuestion(required, (q) => (q.id === from.id && !deferred.includes(q.id)) || isDone(q), deferred);
  if (open) return open.id;
  if (from.required) return GUIDED_SUMMARY;
  return optional[optional.findIndex((q) => q.id === from.id) + 1]?.id ?? GUIDED_SUMMARY;
}

/** Room counts as one-tap answers. "More" opens a number box, for anything not listed. */
export function countChoices(field: FieldDef, category: ListingCategory, marketId: MarketId): { value: string; label: string }[] | null {
  if (field.type !== "number" || (field.key !== "bedrooms" && field.key !== "bathrooms")) return null;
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
export function noteIdeas(category: ListingCategory, marketId: MarketId): string[] {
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
export function addNoteIdea(note: string, idea: string): string {
  const text = note.trim();
  if (!text) return idea;
  return /[.!?,]$/.test(text) ? `${text} ${idea}` : `${text}, ${idea.charAt(0).toLowerCase()}${idea.slice(1)}`;
}
