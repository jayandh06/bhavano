import { HomeEquityForm } from "@/components/tools/us/HomeEquityForm";
import { UsToolPage } from "@/components/tools/us/UsToolPage";

export const metadata = {
  title: "Home Equity and HELOC Calculator",
  description: "See how much equity you have and how much a home equity loan or line of credit could let you borrow, with an estimated payment.",
};

const FAQS = [
  { q: "How much equity can I borrow?", a: "Lenders usually cap the mortgage plus the new loan at 80% to 90% of the home's value, the combined loan-to-value limit. What is left under that cap is what you may be able to borrow." },
  { q: "What is the difference between a home equity loan and a HELOC?", a: "A home equity loan is a lump sum, usually at a fixed rate. A HELOC is a line of credit you draw on as needed, usually at a variable rate, often with interest-only payments at first." },
  { q: "What else do lenders check?", a: "Your credit, income and debt-to-income ratio, and an appraisal of the home. Your home secures the loan, so missed payments can put it at risk." },
];

export default function HomeEquityCalculatorPage() {
  return (
    <UsToolPage
      title="Home Equity and HELOC Calculator"
      heading="How much can you borrow against your home?"
      calculator={<HomeEquityForm />}
      how="Equity is the home's value less the mortgage balance. The amount you may borrow is the value times the lender's combined loan-to-value limit, less the mortgage balance. The payment assumes the full amount is borrowed as a fixed-rate loan; a HELOC's payments vary."
      faqs={FAQS}
    />
  );
}
