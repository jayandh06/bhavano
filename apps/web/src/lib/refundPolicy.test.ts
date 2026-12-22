import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";

// The real layout pulls in the site header and footer (server-only code); only the page text is under test.
vi.mock("@/components/home/StaticPageLayout", () => ({
  StaticPageLayout: ({ title, children }: { title: string; children: unknown }) => [title, children],
  PageSection: ({ heading, children }: { heading: string; children: unknown }) => [heading, children],
}));
import { MARKETS } from "@bhavano/types/market";
import { DeliveryPolicy, RefundPolicy } from "@/components/legal/RefundPolicy";
import { UsTerms } from "@/components/legal/UsTerms";

const text = (node: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(node).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("the refund policy", () => {
  it("says what the owner approved", () => {
    const page = text(createElement(RefundPolicy, { marketId: "in" }));
    for (const part of ["Finfolia Technologies LLP", "not refundable", "charged more than once", "within 7 days", "within 7 working days", "do not renew automatically"]) {
      expect(page).toContain(part);
    }
  });

  it("names the apps and Apple only where the apps sell", () => {
    expect(text(createElement(RefundPolicy, { marketId: "in" }))).toMatch(/Android app.*iPhone app renew through Apple/);
    const us = text(createElement(RefundPolicy, { marketId: "us" }));
    expect(us).toContain("iPhone app renew through Apple");
    expect(us).toContain("website or Android app");
  });

  it("names the platform fee in both markets", () => {
    expect(text(createElement(RefundPolicy, { marketId: "in" }))).toContain("does not promise any enquiry, sale or rental");
    expect(text(createElement(RefundPolicy, { marketId: "us" }))).toContain("does not promise any inquiry, sale or rental");
  });

  it("promises delivery online, with nothing shipped", () => {
    const page = text(createElement(DeliveryPolicy));
    expect(page).toContain("Nothing is shipped");
    expect(page).toContain("within 24 hours");
  });
});

describe("the US terms on paid features", () => {
  const render = (selling: boolean) => {
    const was = MARKETS.us.paymentsEnabled;
    MARKETS.us.paymentsEnabled = selling;
    try {
      return text(createElement(UsTerms));
    } finally {
      MARKETS.us.paymentsEnabled = was;
    }
  };

  it("say the site is free while the US sells nothing", () => {
    expect(render(false)).toContain("free to use for now");
    expect(render(false)).not.toContain("Razorpay");
  });

  it("say who charges, in what currency, and link the refund policy once it sells", () => {
    const page = render(true);
    for (const part of ["US dollars", "Razorpay", "foreign transaction fee", "platform fee, a one-time payment for each ad", "do not renew automatically", "Refund and cancellation policy"]) {
      expect(page).toContain(part);
    }
    expect(page).not.toContain("free to use for now");
  });
});
