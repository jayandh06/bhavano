import { HomeAffordabilityForm } from "@/components/tools/us/HomeAffordabilityForm";
import { UsToolPage } from "@/components/tools/us/UsToolPage";

export const metadata = {
  title: "Home Affordability Calculator",
  description: "See how much house you could afford from your income, debts and down payment, using debt-to-income limits.",
};

const FAQS = [
  { q: "What is the 28/36 rule?", a: "A common guideline: housing costs up to 28% of gross monthly income, and all debt payments together up to 36%. Some loan programs allow more, so you can change both limits." },
  { q: "Is this the amount a lender will approve?", a: "No. A lender also looks at your credit, assets, employment, the property and the loan program. A preapproval gives you their figure." },
  { q: "What costs are not included?", a: "Closing costs, moving costs, upkeep and utilities. Keep savings for these beyond the down payment." },
];

export default function HomeAffordabilityCalculatorPage() {
  return (
    <UsToolPage
      title="Home Affordability Calculator"
      heading="How much house can you afford?"
      calculator={<HomeAffordabilityForm />}
      how="Your monthly budget is the smaller of two limits: a share of income for housing, and a share for all debts minus the debts you already pay. The price is the highest whose full monthly payment, with tax, insurance, HOA dues and PMI, fits that budget."
      faqs={FAQS}
    />
  );
}
