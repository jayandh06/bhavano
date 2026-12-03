import { describe, expect, it } from "vitest";
import { categoryFieldsFor, defaultAttributesFor } from "@bhavano/types/categoryFields";

/** Parking given as a whole number is a counter, like bedrooms. */
describe("parking counters", () => {
  const parkingNumbers = (market: "in" | "us") =>
    (["house", "apartment", "villa", "condo", "townhouse", "manufactured", "multifamily", "commercial", "coworking"] as const).flatMap((category) =>
      categoryFieldsFor(category, market)
        .filter((f) => f.type === "number" && /parking/i.test(f.key))
        .map((f) => ({ category, field: f })),
    );

  it("every whole-number parking field is a counter, in both countries", () => {
    for (const market of ["in", "us"] as const) {
      const fields = parkingNumbers(market);
      expect(fields.length).toBeGreaterThan(0);
      for (const { category, field } of fields) expect(field.stepper, `${market} ${category} ${field.key}`).toBe(true);
    }
  });

  it("the US one starts empty, so an ad never claims 0 spaces by itself", () => {
    for (const { category, field } of parkingNumbers("us").filter((p) => p.field.key === "parkingSpaces")) {
      expect(field.startsBlank, category).toBe(true);
      expect(defaultAttributesFor(category, "us").parkingSpaces, category).toBeUndefined();
    }
  });
});
