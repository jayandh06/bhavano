import type { MarketId } from "@bhavano/types/market";
import { buildMarket } from "@/lib/marketRobots";

/** Every calculator a market offers, for the sitemap and the links to them. */
const TOOLS: Record<MarketId, { href: string; label: string }[]> = {
  in: [
    { href: "/tools/emi-calculator", label: "EMI calculator" },
    { href: "/tools/down-payment-calculator", label: "Down payment calculator" },
    { href: "/tools/home-loan-eligibility-calculator", label: "Home loan eligibility calculator" },
    { href: "/tools/rent-vs-buy-calculator", label: "Rent vs buy calculator" },
    { href: "/tools/rent-affordability-calculator", label: "Rent affordability calculator" },
    { href: "/tools/area-unit-converter", label: "Area unit converter" },
  ],
  us: [
    { href: "/tools/mortgage-calculator", label: "Mortgage calculator" },
    { href: "/tools/home-affordability-calculator", label: "Home affordability calculator" },
    { href: "/tools/rent-affordability-calculator", label: "Rent affordability calculator" },
    { href: "/tools/rent-vs-buy-calculator", label: "Rent vs buy calculator" },
    { href: "/tools/refinance-calculator", label: "Refinance calculator" },
    { href: "/tools/home-sale-proceeds-calculator", label: "Home sale proceeds calculator" },
  ],
};

export function toolLinks(marketId?: MarketId | string): { href: string; label: string }[] {
  return TOOLS[buildMarket(marketId).id];
}
