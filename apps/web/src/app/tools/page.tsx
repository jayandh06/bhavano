import { StaticPageLayout } from "@/components/home/StaticPageLayout";
import { ToolCard } from "@/components/tools/ToolCard";
import type { IconName } from "@/components/home/Icon";
import { marketCopy } from "@/lib/marketCopy";

export const metadata = marketCopy().indiaContent
  ? {
      title: "Free Property Calculators",
      description:
        "Free calculators for home buyers and renters: EMI, home loan eligibility, area unit conversion, rent affordability, rent vs. buy, and down payment.",
    }
  : {
      title: "Mortgage and Real Estate Calculators",
      description:
        "Free calculators for US buyers, renters and sellers: mortgage payment, home affordability, rent affordability, rent vs. buy, refinance and sale proceeds.",
    };

type Tool = { href: string; icon: IconName; title: string; description: string };

const INDIA_TOOLS: Tool[] = [
  {
    href: "/tools/emi-calculator",
    icon: "calculator",
    title: "EMI Calculator",
    description: "Estimate your monthly home loan installment from the loan amount, interest rate, and tenure.",
  },
  {
    href: "/tools/home-loan-eligibility-calculator",
    icon: "chart",
    title: "Home Loan Eligibility",
    description: "See roughly how large a home loan you could qualify for, based on your income and existing EMIs.",
  },
  {
    href: "/tools/area-unit-converter",
    icon: "ruler",
    title: "Area Unit Converter",
    description: "Convert property area between square feet, square metres, acres, hectares, and cents.",
  },
  {
    href: "/tools/rent-affordability-calculator",
    icon: "home",
    title: "Rent Affordability",
    description: "Get a suggested maximum monthly rent based on your income and comfort level.",
  },
  {
    href: "/tools/rent-vs-buy-calculator",
    icon: "scale",
    title: "Rent vs. Buy",
    description: "Compare the total cost of renting against buying a home over a horizon you choose.",
  },
  {
    href: "/tools/down-payment-calculator",
    icon: "rupee",
    title: "Down Payment Calculator",
    description: "Work out the down payment you'll need from either a target loan-to-value % or a desired loan amount.",
  },
];

const US_TOOLS: Tool[] = [
  { href: "/tools/mortgage-calculator", icon: "calculator", title: "Mortgage Calculator", description: "Monthly payment with principal, interest, property tax, insurance, HOA dues and PMI." },
  { href: "/tools/home-affordability-calculator", icon: "chart", title: "Home Affordability", description: "How much house your income, debts and down payment support." },
  { href: "/tools/rent-affordability-calculator", icon: "home", title: "Rent Affordability", description: "A maximum monthly rent from your income, and what landlords often ask for." },
  { href: "/tools/rent-vs-buy-calculator", icon: "scale", title: "Rent vs. Buy", description: "Compare renting with buying over the years you expect to stay." },
  { href: "/tools/refinance-calculator", icon: "calculator", title: "Refinance", description: "Monthly savings, break-even point and lifetime cost of a new rate and term." },
  { href: "/tools/home-sale-proceeds-calculator", icon: "chart", title: "Home Sale Proceeds", description: "What you keep after the mortgage payoff, commission and closing costs." },
];

export default function ToolsIndexPage() {
  const india = marketCopy().indiaContent;
  return (
    <StaticPageLayout title={india ? "Free property calculators" : "Mortgage and real estate calculators"}>
      <p className="m-0">
        Quick, free calculators to help you plan a purchase or rental — every result here is an estimate, not
        financial advice.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {(india ? INDIA_TOOLS : US_TOOLS).map((tool) => (
          <ToolCard key={tool.href} {...tool} />
        ))}
      </div>
    </StaticPageLayout>
  );
}
