import type { ListingCategory, TransactionType } from "./index";
import { formatArea, type AreaUnit } from "./areaUnit";
import {
  categoryFieldsFor,
  fieldIsVisible,
  formatFieldLabel,
  formatFieldValue,
  groupFieldsBySection,
  type FieldDef,
  type FieldSection,
} from "./categoryFields";
import type { MarketId } from "./market";
import { attributeTarget, type DetailsIssue } from "./postDetailsIssues";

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

interface FieldQuestionDef {
  id: string;
  /** The question is asked when at least one of these is a required, visible field; the others ride along. */
  keys: string[];
  label: string;
  prompt: string;
  hint?: string;
}

/** Quick taps first, typing later. Price, poster, location, photos and the text come after these: the ones that take effort
 * are met once the ad is half built (plan, section 4). */
const FIELD_QUESTIONS: FieldQuestionDef[] = [
  { id: "sharing", keys: ["sharingType"], label: "Sharing", prompt: "Which kinds of sharing do you offer?", hint: "Choose all that apply." },
  { id: "gender", keys: ["gender"], label: "For", prompt: "Who is it for?", hint: "Choose all that apply." },
  { id: "room_type", keys: ["roomType"], label: "Room type", prompt: "What kind of room is it?" },
  { id: "bathroom", keys: ["bathroom"], label: "Bathroom", prompt: "Is the bathroom private or shared?" },
  { id: "seats", keys: ["seatType"], label: "Seats", prompt: "What kind of seats do you offer?", hint: "Choose all that apply." },
  { id: "service", keys: ["serviceType"], label: "Service", prompt: "Which service do you offer?" },
  { id: "condition", keys: ["condition"], label: "Condition", prompt: "Is it new or used?" },
  { id: "purpose", keys: ["purpose"], label: "Use", prompt: "What is the space best suited for?" },
  { id: "units", keys: ["unitCount"], label: "Units", prompt: "How many units does it have?" },
  { id: "rooms", keys: ["bedrooms", "bathrooms"], label: "Rooms", prompt: "How many bedrooms and bathrooms?" },
  { id: "furnishing", keys: ["furnished"], label: "Furnishing", prompt: "How furnished is it?" },
  { id: "size", keys: ["carpetAreaSqft", "plotAreaSqft", "sqft", "sizeSqft"], label: "Size", prompt: "How big is it?", hint: "A close figure is fine. You can correct it later." },
  { id: "floor", keys: ["floor", "totalFloors"], label: "Floor", prompt: "Which floor is it on, and how many floors are there?" },
  { id: "facing", keys: ["entranceFacing"], label: "Facing", prompt: "Which way does the main door face?" },
];

const US_FIRST_QUESTIONS = ["location", "price", "rooms", "photos"];

const POSTER_KEY = "fromBroker";

const EXTRA_PROMPTS: Partial<Record<FieldSection | "other", string>> = {
  pricing: "Anything else about money and terms?",
  basics: "More about the place",
  roomDetails: "More about the rooms",
  workspaceDetails: "More about the workspace",
  spaceDetails: "More about the space",
  plotDetails: "More about the plot",
  itemDetails: "More about the item",
  serviceDetails: "More about the service",
  preferences: "Who would you like to rent to?",
  furnishing: "What comes with it?",
  amenities: "Which amenities does it have?",
};

/** A field and every visible field its answer opens, however deep. */
function withFollowUps(root: FieldDef[], visible: FieldDef[]): FieldDef[] {
  const keys = new Set(root.map((f) => f.key));
  for (let grew = true; grew; ) {
    grew = false;
    for (const field of visible) {
      if (!keys.has(field.key) && field.dependsOn && keys.has(field.dependsOn.key)) {
        keys.add(field.key);
        grew = true;
      }
    }
  }
  return visible.filter((f) => keys.has(f.key));
}

const targetsOf = (fields: FieldDef[]) => fields.map((f) => attributeTarget(f.key));

function priceQuestion(category: ListingCategory, transactionType: TransactionType): Pick<PostQuestion, "prompt" | "hint"> {
  if (category === "interiors") return { prompt: "What do you charge?", hint: "A starting price is fine." };
  if (category === "pg") return { prompt: "What is the rent for one bed?", hint: "The lowest rent you offer, or leave it empty to show \"Contact for price\"." };
  if (category === "coworking") return { prompt: "What does a seat cost?", hint: "The lowest price, or leave it empty to show \"Contact for price\"." };
  if (transactionType === "sell") return { prompt: "What price are you asking for?" };
  return { prompt: transactionType === "lease" ? "What is the lease amount?" : "What is the rent?" };
}

/** Every required question for this ad, in the order to ask them. */
export function requiredPostQuestions(input: PostQuestionInput): PostQuestion[] {
  const { category, transactionType, attributes, marketId = "in" } = input;
  const visible = categoryFieldsFor(category, marketId).filter((f) => fieldIsVisible(f, transactionType, attributes, marketId));
  const out: PostQuestion[] = [];
  const used = new Set<string>();

  const add = (q: Omit<PostQuestion, "required" | "targets"> & { targets?: string[] }) => {
    q.fields.forEach((f) => used.add(f.key));
    out.push({ ...q, targets: [...targetsOf(q.fields), ...(q.targets ?? [])], required: true });
  };

  // The poster question owns "Posted by" and its brokerage follow-ups, some of which are required fields themselves.
  const posterFields = withFollowUps(visible.filter((f) => f.key === POSTER_KEY), visible);
  posterFields.forEach((f) => used.add(f.key));

  for (const def of FIELD_QUESTIONS) {
    const fields = def.keys.flatMap((key) => visible.filter((f) => f.key === key));
    if (!fields.some((f) => f.required)) continue;
    add({ id: def.id, kind: "fields", label: def.label, prompt: def.prompt, hint: def.hint, fields });
  }
  // Anything required this file has no wording for. A required field that only exists because of an optional answer is
  // asked beside that answer instead (see optionalPostQuestions).
  for (const field of visible) {
    if (!field.required || used.has(field.key)) continue;
    if (field.dependsOn && !used.has(field.dependsOn.key)) continue;
    add({ id: `field_${field.key}`, kind: "fields", label: field.label, prompt: field.label, fields: [field] });
  }

  add({ id: "price", kind: "price", label: "Price", ...priceQuestion(category, transactionType), fields: [], targets: ["price"] });
  if (posterFields.length > 0) {
    add({
      id: "poster",
      kind: "fields",
      label: "Posted by",
      prompt: "Are you the owner or an agent?",
      hint: "Shown on your ad, so people know who they are talking to.",
      fields: posterFields,
      targets: ["posted_by", "brokerage"],
    });
  } else if (input.askSellerType) {
    add({
      id: "poster",
      kind: "owner_type",
      label: "Posted by",
      prompt: "Are you the owner or an agent?",
      hint: "Shown on your ads, so people know who they are talking to.",
      fields: [],
      targets: ["owner_type"],
    });
  }
  add({
    id: "location",
    kind: "location",
    label: "Location",
    prompt: "Where is it?",
    hint: "Search for the address, the building or the locality. City and area are filled in from the pin.",
    fields: [],
    targets: ["location"],
  });
  add({
    id: "photos",
    kind: "photos",
    label: "Photos",
    prompt: "Add some photos",
    hint: "Clear photos bring the most enquiries. A short video is optional.",
    fields: [],
    targets: ["photos"],
  });
  add({
    id: "copy",
    kind: "copy",
    label: "Title and description",
    prompt: "What would a visitor love about it?",
    hint: "Say it in a few words and we write the ad around it. You can change every word.",
    fields: [],
    targets: ["title", "description"],
  });
  if (marketId !== "us") return out;
  // US: address, price, rooms and photos first, so the ad already looks like an ad before the smaller questions (docs/plans/us-fix-first.md).
  const first = US_FIRST_QUESTIONS.flatMap((id) => out.filter((q) => q.id === id));
  return [...first, ...out.filter((q) => !US_FIRST_QUESTIONS.includes(q.id))];
}

/** The optional questions, one per section, for whatever the required ones did not cover. Never one per field: an apartment
 * for rent has more than twenty. School fields are left to the full form, which looks them up from the pin. */
export function optionalPostQuestions(input: PostQuestionInput): PostQuestion[] {
  const { category, transactionType, attributes, marketId = "in" } = input;
  const used = new Set(requiredPostQuestions(input).flatMap((q) => q.fields.map((f) => f.key)));
  const left = categoryFieldsFor(category, marketId).filter(
    (f) => !used.has(f.key) && f.section !== "schools" && fieldIsVisible(f, transactionType, attributes, marketId),
  );
  return groupFieldsBySection(left, marketId).map(({ section, label, fields }) => ({
    id: `extra_${section}`,
    kind: "fields" as const,
    label,
    prompt: EXTRA_PROMPTS[section] ?? label,
    hint: "All optional. Fill in what applies.",
    fields,
    targets: targetsOf(fields),
    required: false,
  }));
}

/** What is still wrong with one question's answers. */
export function questionIssues(question: PostQuestion, issues: DetailsIssue[]): DetailsIssue[] {
  return issues.filter((issue) => question.targets.includes(issue.target));
}

/** The question to go to for a problem found elsewhere (a blocked Preview), or null when no question covers it. */
export function questionForTarget(questions: PostQuestion[], target: string): PostQuestion | null {
  return questions.find((q) => q.targets.includes(target)) ?? null;
}

/** The first unfinished question. Ones the seller put off ("I'll add photos later") come after the rest. */
export function nextPostQuestion(
  questions: PostQuestion[],
  isDone: (question: PostQuestion) => boolean,
  deferred: readonly string[] = [],
): PostQuestion | null {
  const open = questions.filter((q) => !isDone(q));
  return open.find((q) => !deferred.includes(q.id)) ?? open[0] ?? null;
}

/** Required counters (bedrooms, bathrooms) used to start the full form at 0, which passed its checks untouched: an ad could go out with 0
 * bedrooms because nobody was asked. They start blank now; this drops the zeros from a draft saved before that, so the form asks once.
 * Not for newer drafts, where a 0 is the seller's own answer ("Studio"). */
export function withoutUnaskedDefaults(
  category: ListingCategory,
  attributes: Record<string, string | string[]>,
  marketId: MarketId = "in",
): Record<string, string | string[]> {
  const out = { ...attributes };
  for (const field of categoryFieldsFor(category, marketId)) {
    if (field.required && field.startsBlank && out[field.key] === "0") delete out[field.key];
  }
  return out;
}

/** The answer to a question about category fields, in a few words ("2 bedrooms, 2 bathrooms"), or "" when nothing is answered.
 * The wizard's own questions (price, location, photos, text) are worded by the form that holds them. */
export function questionAnswerText(
  question: PostQuestion,
  attributes: Record<string, string | string[]>,
  marketId: MarketId = "in",
): string {
  const parts: string[] = [];
  for (const field of question.fields) {
    const value = attributes[field.key];
    if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) continue;
    if (field.key === "bedrooms" && value === "0") parts.push("Studio");
    else if (field.type === "area" || (field.type === "number" && /sqft$/i.test(field.key))) {
      const area = formatArea(Number(value), (attributes[`${field.key}Unit`] as AreaUnit | undefined) ?? "sqft", marketId);
      // A villa gives two: "2,400 sq ft, plot 3,000 sq ft".
      parts.push(parts.length > 0 && field.key.startsWith("plot") ? `plot ${area}` : area);
    } else if (field.key === "fromBroker") parts.push(value === "yes" ? "Agent" : "Owner");
    // "Agent, brokerage ₹2,000": the amount says there is a fee, and which kind it is.
    else if (field.key === "brokerageFeeApplicable" || field.key === "brokerageFeeType") {
      if (value === "yes" && !attributes.brokerageFee && !attributes.brokerageCommissionPercent) parts.push("brokerage charged");
    } else if (field.key === "brokerageFee" || field.key === "brokerageCommissionPercent") {
      parts.push(`brokerage ${formatFieldValue(field, value, marketId)}${field.key === "brokerageCommissionPercent" ? "%" : ""}`);
    } else if (value === "yes") parts.push(field.label);
    else if (value === "no") continue;
    else if (field.key === "totalFloors") parts.push(`${value} ${value === "1" ? "floor" : "floors"} in all`);
    else if (field.type === "number" && /^(Full |Number of )?[A-Za-z]+s$/.test(field.label)) {
      // "2 bedrooms", "1 bathroom", "6 units".
      const label = field.label.replace(/^(Full|Number of) /, "").toLowerCase();
      parts.push(`${value} ${value === "1" ? label.slice(0, -1) : label}`);
    } else if (field.type === "number") {
      parts.push(`${formatFieldLabel(field)}: ${formatFieldValue(field, value, marketId)}`);
    } else if (field.key === "floor" && !/floor|basement|studio/i.test(formatFieldValue(field, value, marketId))) {
      parts.push(`${formatFieldValue(field, value, marketId)} floor`);
    } else parts.push(formatFieldValue(field, value, marketId));
  }
  return parts.join(", ");
}
