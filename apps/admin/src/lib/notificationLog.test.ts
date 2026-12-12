import { describe, expect, it } from "vitest";
import { categoryAndKind, groupKinds, notificationLogHref, percent } from "./notificationLog";

describe("categoryAndKind", () => {
  it("lets a picked kind decide the category", () => {
    expect(categoryAndKind({ category: "welcome", kind: "boost_promo" })).toEqual({ category: "promotion", kind: "boost_promo" });
  });

  it("treats any, nothing and an unknown category as no filter", () => {
    expect(categoryAndKind({ category: "any", kind: "any" }).category).toBeUndefined();
    expect(categoryAndKind({ category: "nonsense" }).category).toBeUndefined();
    expect(categoryAndKind({ category: "request" })).toEqual({ category: "request" });
  });
});

describe("notificationLogHref", () => {
  it("keeps the other filters, including an emptied date range", () => {
    expect(notificationLogHref({ from: "", channel: "email", kind: "liked" }, { category: "welcome", kind: undefined })).toBe(
      "/notification-log?from=&channel=email&category=welcome",
    );
  });

  it("is never a bare address, which would restore the remembered filters", () => {
    expect(notificationLogHref({ category: "welcome" }, { category: undefined })).toBe("/notification-log?category=any");
  });
});

describe("groupKinds", () => {
  it("groups kinds under their category, in page order", () => {
    expect(groupKinds(["liked", "welcome", "new_message"])).toEqual([
      { label: "Welcome", kinds: [{ value: "welcome", label: "Welcome" }] },
      {
        label: "User activity",
        kinds: [
          { value: "liked", label: "Ad saved as favourite" },
          { value: "new_message", label: "New chat message" },
        ],
      },
    ]);
  });
});

describe("percent", () => {
  it("shows a tiny share as <1% and no share of nothing", () => {
    expect([percent(1, 400), percent(0, 10), percent(1, 3), percent(0, 0)]).toEqual(["<1%", "0%", "33%", null]);
  });
});
