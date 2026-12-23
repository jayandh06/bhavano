import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ApplePriceRow, ApplePrices } from "@bhavano/types/applePrices";
import { ApplePricesPanel } from "./ApplePricesPanel";

const row = (extra: Partial<ApplePriceRow>): ApplePriceRow => ({
  productId: "p", tier: "property", boostDays: null, current: 49, wanted: 99, target: 99, state: "different", onSale: true, ...extra,
});
const render = (prices: ApplePrices | null, unsaved = false) =>
  renderToStaticMarkup(
    createElement(ApplePricesPanel, {
      prices, error: null, busy: false, unsaved, currency: "₹", labels: { property: "House", middle: "Storage" },
      onCheck: () => {}, checkDisabled: false, onUpdate: () => {},
    }),
  );

describe("iPhone prices", () => {
  it("offers to update what differs", () => {
    const html = render({ configured: true, rows: [row({}), row({ productId: "q", state: "same" })] });
    expect(html).toContain("₹49");
    expect(html).toContain("Update all 1 at Apple");
    expect(html).toContain("Matches");
  });
  it("only previews a fee that is not saved", () => {
    const html = render({ configured: true, rows: [row({})] }, true);
    expect(html).toContain("Preview iPhone prices for this fee");
    expect(html).toContain("Changes when saved");
    expect(html).not.toContain("Update all");
  });
  it("says when the server has no key, when a product is not on sale, and why Apple refused", () => {
    expect(render({ configured: false, rows: [] })).toContain("no App Store Connect key");
    const html = render({ configured: true, rows: [row({ onSale: false, note: "Apple answered 409" })] });
    expect(html).toContain("Not on sale in this country");
    expect(html).toContain("Apple answered 409");
  });
});
