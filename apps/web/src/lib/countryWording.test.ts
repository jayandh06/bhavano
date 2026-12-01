import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { marketCopy } from "./marketCopy";

/** The pages both markets share. A country written into one of them showed "in India" on the US site. */
const SHARED = [
  "app/page.tsx",
  "app/[city]/[[...rest]]/page.tsx",
  "components/home/BrowseListingsView.tsx",
  "components/home/MegaMenu.tsx",
  "components/home/RequirementsFeedPage.tsx",
];

describe("the country in shared pages", () => {
  it("comes from the market's wording, never typed into the page", () => {
    for (const file of SHARED) {
      const code = readFileSync(join(process.cwd(), "src", file), "utf8")
        // Comments may say it.
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      expect(code, file).not.toMatch(/"India"|across India|in India/);
    }
  });

  it("is India for India and the United States for the US", () => {
    expect(marketCopy("in").anywhere).toBe("India");
    expect(marketCopy("us").anywhere).toBe("the United States");
  });
});
