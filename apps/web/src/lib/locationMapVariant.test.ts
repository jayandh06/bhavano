import { describe, expect, it } from "vitest";
import { inGuidedShare } from "@bhavano/types/guidedPost";
import { parseLocationMapVariant, resolveLocationMapVariant } from "./locationMapVariant";

const base = { isAdmin: false, override: null, viewerKey: "a" };

describe("resolveLocationMapVariant", () => {
  it("is off at 0, on for everyone at 100, and never on without a stored key in between", () => {
    expect(resolveLocationMapVariant({ ...base, percent: 0 })).toBe("pin");
    expect(resolveLocationMapVariant({ ...base, percent: 100, viewerKey: "" })).toBe("move");
    expect(resolveLocationMapVariant({ ...base, percent: 99, viewerKey: "" })).toBe("pin");
  });

  it("lets ?map= win, and gives admins the new one", () => {
    expect(resolveLocationMapVariant({ ...base, percent: 100, override: "pin" })).toBe("pin");
    expect(resolveLocationMapVariant({ ...base, percent: 0, isAdmin: true })).toBe("move");
    expect(parseLocationMapVariant("drag")).toBeNull();
  });

  it("splits evenly, whichever form version the visitor has", () => {
    // Fixed keys, so the split is the same on every run.
    const keys = Array.from({ length: 4000 }, (_, i) => `${(i * 2654435761) % 4294967296}-${i}-key`);
    for (const guided of [true, false]) {
      const group = keys.filter((viewerKey) => inGuidedShare(50, viewerKey) === guided);
      const moved = group.filter((viewerKey) => resolveLocationMapVariant({ ...base, percent: 50, viewerKey }) === "move");
      expect(moved.length / group.length).toBeGreaterThan(0.45);
      expect(moved.length / group.length).toBeLessThan(0.55);
    }
  });
});
