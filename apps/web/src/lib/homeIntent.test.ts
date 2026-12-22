import { describe, expect, it } from "vitest";
import { homeIntents } from "./homeIntent";

describe("homeIntents", () => {
  it("links India's choices to the clean browse pages and the post form", () => {
    expect(homeIntents("in").map((i) => [i.key, i.href])).toEqual([
      ["buy", "/buy"],
      ["rent", "/rent-lease"],
      ["post", "/post?from=home_intent"],
    ]);
  });

  it("puts Rent first in the US", () => {
    expect(homeIntents("us").map((i) => i.key)).toEqual(["rent", "buy", "post"]);
  });
});
