import { describe, expect, it } from "vitest";
import { categoryFieldsFor } from "@bhavano/types/categoryFields";
import { optionalPostQuestions, questionAnswerText, requiredPostQuestions, type PostQuestion } from "@bhavano/types/postQuestions";
import { addNoteIdea, countChoices, GUIDED_SUMMARY, guidedNext, guidedStep, NEW_GUIDED_PROGRESS, noteIdeas } from "./guidedPost";

const input = { category: "apartment", transactionType: "rent", attributes: {}, marketId: "in", askSellerType: false } as const;
const required = requiredPostQuestions({ ...input, attributes: {} });
const optional = optionalPostQuestions({ ...input, attributes: {} });
const q = (id: string) => [...required, ...optional].find((x) => x.id === id)!;
const doneWith = (...ids: string[]) => (x: PostQuestion) => ids.includes(x.id);
const everything = () => true;

describe("guidedStep", () => {
  const step = (progress: object, isDone: (x: PostQuestion) => boolean) =>
    guidedStep({ progress: { ...NEW_GUIDED_PROGRESS, ...progress }, required, optional, isDone });

  it("starts at the first unfinished question, so answers the seller already has are not asked again", () => {
    expect(step({}, doneWith())).toBe(required[0]);
    expect(step({}, doneWith(required[0].id, required[1].id))).toBe(required[2]);
  });

  it("stays on the question being answered, even once its answer is complete", () => {
    expect(step({ current: "price" }, doneWith("price"))).toBe(q("price"));
  });

  it("never shows the summary while something required is open", () => {
    expect(step({ current: GUIDED_SUMMARY }, doneWith())).toBe(required[0]);
    expect(step({ current: GUIDED_SUMMARY }, everything)).toBe(GUIDED_SUMMARY);
  });

  it("moves on when the question on screen no longer applies", () => {
    expect(step({ current: "field_gone" }, doneWith())).toBe(required[0]);
  });
});

describe("guidedNext", () => {
  const next = (from: string, isDone: (x: PostQuestion) => boolean, deferred: string[] = []) =>
    guidedNext({ from: q(from), deferred, required, optional, isDone });

  it("goes to the next open question and then the summary", () => {
    expect(next("photos", (x) => x.id !== "copy")).toBe("copy");
    expect(next("copy", everything)).toBe(GUIDED_SUMMARY);
  });

  it("comes back to photos put off until later, last", () => {
    const open = (x: PostQuestion) => x.id !== "photos" && x.id !== "copy";
    expect(next("photos", open, ["photos"])).toBe("copy");
    expect(next("copy", (x) => x.id !== "photos", ["photos"])).toBe("photos");
  });

  it("accepts a question finished with nothing in it (a price on request)", () => {
    expect(next("price", (x) => x.id !== "price")).toBe(GUIDED_SUMMARY);
  });

  it("walks the optional questions one by one", () => {
    expect(optional.length).toBeGreaterThan(1);
    expect(next(optional[0].id, everything)).toBe(optional[1].id);
    expect(next(optional[optional.length - 1].id, everything)).toBe(GUIDED_SUMMARY);
  });
});

describe("countChoices", () => {
  const bedrooms = (category: Parameters<typeof categoryFieldsFor>[0], market: "in" | "us" = "in") =>
    categoryFieldsFor(category, market).find((f) => f.key === "bedrooms")!;

  it("offers a studio only where one exists, in the market's words", () => {
    expect(countChoices(bedrooms("apartment"), "apartment", "in")?.[0]).toEqual({ value: "0", label: "1 RK / studio" });
    expect(countChoices(bedrooms("apartment", "us"), "apartment", "us")?.[0]).toEqual({ value: "0", label: "Studio" });
    expect(countChoices(bedrooms("house"), "house", "in")?.[0].value).toBe("1");
  });

  it("leaves other numbers to their own box", () => {
    const floors = categoryFieldsFor("apartment", "in").find((f) => f.key === "totalFloors")!;
    expect(countChoices(floors, "apartment", "in")).toBeNull();
  });
});

describe("questionAnswerText", () => {
  const text = (id: string, attributes: Record<string, string | string[]>) => {
    const all = requiredPostQuestions({ ...input, attributes });
    return questionAnswerText(all.find((x) => x.id === id)!, attributes, "in");
  };
  it("says what was answered in a few words", () => {
    expect(text("rooms", { bedrooms: "2", bathrooms: "1" })).toBe("2 bedrooms, 1 bathroom");
    expect(text("rooms", { bedrooms: "0", bathrooms: "1" })).toBe("Studio, 1 bathroom");
    expect(text("size", { carpetAreaSqft: "850" })).toMatch(/^850 sq/i);
    expect(text("floor", { floor: "3", totalFloors: "9" })).toMatch(/ floor, 9 floors in all$/);
    expect(text("poster", { fromBroker: "no" })).toBe("Owner");
    expect(text("poster", { fromBroker: "yes", brokerageFeeApplicable: "yes", brokerageFee: "2000" })).toBe("Agent, brokerage ₹2,000");
    expect(text("poster", { fromBroker: "yes", brokerageFeeApplicable: "no" })).toBe("Agent");
    expect(text("rooms", {})).toBe("");
  });
  it("words an agent's share of a sale as a percentage", () => {
    const attributes = { fromBroker: "yes", brokerageFeeApplicable: "yes", brokerageFeeType: "percent", brokerageCommissionPercent: "1.5" };
    const poster = requiredPostQuestions({ ...input, transactionType: "sell", attributes }).find((q) => q.id === "poster")!;
    expect(questionAnswerText(poster, attributes, "in")).toBe("Agent, brokerage 1.5%");
  });
});

describe("note ideas", () => {
  it("joins onto what is already written", () => {
    expect(addNoteIdea("", "On a quiet street")).toBe("On a quiet street");
    expect(addNoteIdea("Bright and airy", "On a quiet street")).toBe("Bright and airy, on a quiet street");
    expect(addNoteIdea("Bright and airy.", "Good view")).toBe("Bright and airy. Good view");
  });

  it("says nothing about who should live there", () => {
    for (const category of ["apartment", "house", "room", "pg", "condo", "townhouse", "plot", "commercial"] as const) {
      for (const market of ["in", "us"] as const) {
        expect(noteIdeas(category, market).join(" ")).not.toMatch(/famil|couple|student|bachelor|safe|church|temple|school|women|men\b/i);
      }
    }
  });
});
