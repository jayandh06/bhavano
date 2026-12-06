import { describe, expect, it } from "vitest";
import { adsPrivacyScript } from "./adsPrivacy";

function run(script: string): unknown[][] {
  const win: { dataLayer?: ArrayLike<unknown>[] } = {};
  new Function("window", script)(win);
  return (win.dataLayer ?? []).map((entry) => Array.from(entry));
}

describe("adsPrivacyScript", () => {
  it("restricts data processing and turns ad personalisation off outside India", () => {
    expect(run(adsPrivacyScript(false))).toEqual([
      ["set", "restricted_data_processing", true],
      ["set", "allow_ad_personalization_signals", false],
    ]);
  });

  it("adds nothing for India", () => {
    expect(adsPrivacyScript(true)).toBe("");
  });
});
