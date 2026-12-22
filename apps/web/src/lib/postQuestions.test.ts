import { describe, expect, it } from "vitest";
import type { ListingCategory, TransactionType } from "@bhavano/types";
import { categoryFieldsFor, defaultAttributesFor, fieldIsVisible, listingAttributeIssues } from "@bhavano/types/categoryFields";
import type { MarketId } from "@bhavano/types/market";
import { postDetailsIssues, type DetailsIssue } from "@bhavano/types/postDetailsIssues";
import { POSTABLE_TRANSACTION_TYPES, postableTransactionTypes } from "@bhavano/types/postingRules";
import { suggestListingDescription } from "@bhavano/types/listingDescriptionSuggestion";
import {
  nextPostQuestion,
  optionalPostQuestions,
  questionForTarget,
  questionIssues,
  requiredPostQuestions,
  withoutUnaskedDefaults,
} from "@bhavano/types/postQuestions";

type Attributes = Record<string, string | string[]>;

const CASES = (["in", "us"] as MarketId[]).flatMap((marketId) =>
  (Object.keys(POSTABLE_TRANSACTION_TYPES) as ListingCategory[]).flatMap((category) =>
    postableTransactionTypes(category, marketId).map((transactionType) => ({ marketId, category, transactionType })),
  ),
);

function issuesFor(c: { marketId: MarketId; category: ListingCategory; transactionType: TransactionType }, attributes: Attributes, filled = false) {
  return postDetailsIssues({
    hasPin: filled,
    pinLookingUp: false,
    hasCity: filled,
    areaText: filled ? "Indiranagar" : "",
    areaIsExisting: filled,
    areaMaxLength: 60,
    needsPostedBy: categoryFieldsFor(c.category, c.marketId).some((f) => f.key === "fromBroker"),
    postedByAnswered: attributes.fromBroker === "yes" || attributes.fromBroker === "no",
    category: c.category,
    transactionType: c.transactionType,
    attributes,
    priceMissing: !filled,
    priceIssue: null,
    totalPrice: null,
    photoCount: filled ? 3 : 0,
    minPhotos: 3,
    askSellerType: true,
    sellerTypeAnswered: filled,
    assistedProblem: null,
    title: filled ? "x".repeat(30) : "",
    titleMin: 20,
    description: filled ? "x".repeat(60) : "",
    descriptionMin: 50,
    marketId: c.marketId,
  });
}

/** Some valid answer for a field, as its control would store it. */
function answer(field: ReturnType<typeof categoryFieldsFor>[number]): string | string[] {
  if (field.type === "multi-select") return [field.options![0].value];
  if (field.key === "fromBroker") return "no";
  if (field.type === "select") return field.options![0].value;
  if (field.type === "number" || field.type === "area") return String(Math.max(field.min ?? 0, 2));
  return "Something";
}

const name = (c: (typeof CASES)[number]) => `${c.marketId} ${c.category} ${c.transactionType}`;

describe("guided questions", () => {
  it.each(CASES.map((c) => [name(c), c] as const))("%s: answering every required question leaves nothing to fix", (_, c) => {
    const attributes: Attributes = defaultAttributesFor(c.category, c.marketId);
    const questions = requiredPostQuestions({ ...c, attributes, askSellerType: !categoryFieldsFor(c.category, c.marketId).some((f) => f.key === "fromBroker") });
    for (const q of questions) for (const field of q.fields) if (field.required) attributes[field.key] = answer(field);
    expect(listingAttributeIssues(c.category, c.transactionType, attributes, undefined, c.marketId)).toEqual([]);
    expect(issuesFor(c, attributes, true)).toEqual([]);
  });

  it.each(CASES.map((c) => [name(c), c] as const))("%s: every problem belongs to exactly one question, so a seller is never stuck", (_, c) => {
    const attributes = defaultAttributesFor(c.category, c.marketId);
    const input = { ...c, attributes, askSellerType: !categoryFieldsFor(c.category, c.marketId).some((f) => f.key === "fromBroker") };
    const questions = requiredPostQuestions(input);
    for (const issue of issuesFor(c, attributes)) {
      if (issue.target === "owner_type" && !input.askSellerType) continue;
      expect(questions.filter((q) => q.targets.includes(issue.target)).map((q) => q.id), issue.target).toHaveLength(1);
    }
    expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length);
  });

  it.each(CASES.map((c) => [name(c), c] as const))("%s: required and optional questions together cover every field except schools", (_, c) => {
    const attributes = defaultAttributesFor(c.category, c.marketId);
    const input = { ...c, attributes, askSellerType: false };
    const asked = [...requiredPostQuestions(input), ...optionalPostQuestions(input)].flatMap((q) => q.fields.map((f) => f.key));
    const visible = categoryFieldsFor(c.category, c.marketId)
      .filter((f) => fieldIsVisible(f, c.transactionType, attributes, c.marketId) && f.section !== "schools")
      .map((f) => f.key);
    expect([...asked].sort()).toEqual([...visible].sort());
    expect(optionalPostQuestions(input).length).toBeLessThanOrEqual(6);
  });

  it("asks an apartment for rent in India in the planned order", () => {
    const ids = requiredPostQuestions({ category: "apartment", transactionType: "rent", attributes: {}, marketId: "in", askSellerType: false }).map((q) => q.id);
    expect(ids).toEqual(["rooms", "furnishing", "size", "floor", "facing", "price", "poster", "location", "photos", "copy"]);
  });

  it("asks for the address, price, rooms and photos first in the US", () => {
    const ids = requiredPostQuestions({ category: "apartment", transactionType: "rent", attributes: {}, marketId: "us", askSellerType: false }).map((q) => q.id);
    expect(ids.slice(0, 4)).toEqual(["location", "price", "rooms", "photos"]);
    expect(ids.at(-1)).toBe("copy");
  });

  it("uses no fallback wording for any field required today", () => {
    for (const c of CASES) {
      const ids = requiredPostQuestions({ ...c, attributes: {}, askSellerType: false }).map((q) => q.id);
      expect(ids.filter((id) => id.startsWith("field_")), name(c)).toEqual([]);
    }
  });

  it("brings the brokerage terms into the poster question once a broker answers", () => {
    const poster = (attributes: Attributes) =>
      requiredPostQuestions({ category: "apartment", transactionType: "sell", attributes, marketId: "in", askSellerType: false }).find((q) => q.id === "poster")!;
    expect(poster({ fromBroker: "no" }).fields.map((f) => f.key)).toEqual(["fromBroker"]);
    const broker = poster({ fromBroker: "yes", brokerageFeeApplicable: "yes", brokerageFeeType: "percent" });
    expect(broker.fields.map((f) => f.key)).toEqual(["fromBroker", "brokerageFeeApplicable", "brokerageFeeType", "brokerageCommissionPercent"]);
    expect(broker.targets).toContain("brokerage");
  });

  it("asks the owner question only when the category has no Posted by field and the profile has no answer", () => {
    const ids = (askSellerType: boolean) =>
      requiredPostQuestions({ category: "pg", transactionType: "rent", attributes: {}, marketId: "in", askSellerType }).map((q) => q.id);
    expect(ids(true)).toContain("poster");
    expect(ids(false)).not.toContain("poster");
  });

  it("goes to the first unfinished question, and leaves put-off ones until last", () => {
    const questions = requiredPostQuestions({ category: "plot", transactionType: "sell", attributes: {}, marketId: "in", askSellerType: false });
    const done = (ids: string[]) => (q: { id: string }) => ids.includes(q.id);
    expect(nextPostQuestion(questions, done([]))?.id).toBe("size");
    expect(nextPostQuestion(questions, done(["size", "price", "poster", "location"]), ["photos"])?.id).toBe("copy");
    expect(nextPostQuestion(questions, done(["size", "price", "poster", "location", "copy"]), ["photos"])?.id).toBe("photos");
    expect(nextPostQuestion(questions, () => true)).toBeNull();
  });

  it("finds the question and the problems for a target", () => {
    const questions = requiredPostQuestions({ category: "apartment", transactionType: "rent", attributes: {}, marketId: "in", askSellerType: false });
    expect(questionForTarget(questions, "attr:totalFloors")?.id).toBe("floor");
    expect(questionForTarget(questions, "title")?.id).toBe("copy");
    expect(questionForTarget(questions, "assisted")).toBeNull();
    const issues: DetailsIssue[] = [
      { target: "attr:floor", text: "Floor is required", missing: true, group: "other" },
      { target: "price", text: "Add a price", missing: true, group: "other" },
    ];
    expect(questionIssues(questions.find((q) => q.id === "floor")!, issues).map((i) => i.target)).toEqual(["attr:floor"]);
  });

  it("drops a starting 0 nobody chose from an older draft, so bedrooms are always asked, and keeps real answers", () => {
    const start = defaultAttributesFor("apartment", "in");
    expect(start.bedrooms).toBeUndefined();
    const out = withoutUnaskedDefaults("apartment", { ...start, bedrooms: "0", bathrooms: "2" }, "in");
    expect(out.bedrooms).toBeUndefined();
    expect(out.bathrooms).toBe("2");
    expect(out.balconyCount).toBe("0");
  });
});

describe("suggestListingDescription", () => {
  const base = {
    category: "apartment" as const,
    transactionType: "rent" as const,
    attributes: { bedrooms: "2", bathrooms: "2", furnished: "semi", carpetAreaSqft: "1050", floor: "3", totalFloors: "7", entranceFacing: "east" },
    area: "Whitefield",
    city: "Bengaluru",
    marketId: "in" as const,
  };

  it("leads with the seller's words, then the facts", () => {
    const text = suggestListingDescription({ ...base, note: "quiet street with a park view" })!;
    expect(text.startsWith("Quiet street with a park view.\n\n")).toBe(true);
    expect(text).toContain("Semi-Furnished 2 BHK Apartment for Rent in Whitefield, Bengaluru.");
    expect(text).toContain("3rd floor of 7");
    expect(text).toContain("East facing");
    expect(text.length).toBeGreaterThanOrEqual(50);
  });

  it("writes nothing without the seller's own words, so ads never share a template-only text", () => {
    expect(suggestListingDescription({ ...base, note: "" })).toBeNull();
    expect(suggestListingDescription({ ...base, note: " nice " })).toBeNull();
  });

  it("does not say floor twice", () => {
    expect(suggestListingDescription({ ...base, attributes: { ...base.attributes, floor: "top" }, note: "Quiet street, park view" })).toContain("Top floor of 7");
  });

  it("is long enough to pass for every category with a one-line note", () => {
    for (const c of CASES) {
      const attributes: Attributes = {};
      for (const q of requiredPostQuestions({ ...c, attributes: {}, askSellerType: false })) for (const f of q.fields) attributes[f.key] = answer(f);
      const text = suggestListingDescription({ ...c, attributes, area: "Whitefield", city: "Bengaluru", note: "Very well kept" });
      expect(text!.length, `${name(c)}: ${text}`).toBeGreaterThanOrEqual(c.category === "interiors" ? 20 : 50);
    }
  });
});
