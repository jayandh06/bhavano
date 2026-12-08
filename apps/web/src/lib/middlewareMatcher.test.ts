import { describe, expect, it } from "vitest";
import { config } from "../middleware";

describe("middleware matcher", () => {
  it("names the home page on its own, which a base-path build (the US, under /us) needs", () => {
    expect(config.matcher).toContain("/");
  });
});
