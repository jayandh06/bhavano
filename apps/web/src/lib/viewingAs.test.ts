import { describe, expect, it } from "vitest";
import { formatViewingAs, parseViewingAs, readViewingAsCookie, VIEWING_AS_COOKIE } from "./viewingAs";

describe("viewingAs cookie", () => {
  it("round-trips a name with spaces and separators", () => {
    const value = { expiresAt: 1_800_000_000_000, name: "Asha ~ Rao; Jr" };
    expect(parseViewingAs(formatViewingAs(value))).toEqual(value);
  });

  it("rejects malformed values", () => {
    expect(parseViewingAs(undefined)).toBeNull();
    expect(parseViewingAs("")).toBeNull();
    expect(parseViewingAs("abc~x")).toBeNull();
    expect(parseViewingAs("~x")).toBeNull();
    expect(parseViewingAs("123~%E0%A4%A")).toBeNull();
  });

  it("finds the cookie among others", () => {
    const raw = `a=1; ${VIEWING_AS_COOKIE}=${formatViewingAs({ expiresAt: 5, name: "Ravi" })}; b=2`;
    expect(readViewingAsCookie(raw)).toEqual({ expiresAt: 5, name: "Ravi" });
    expect(readViewingAsCookie("a=1")).toBeNull();
  });
});
