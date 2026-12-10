import { DebtToIncomeForm } from "@/components/tools/us/DebtToIncomeForm";
import { UsToolPage } from "@/components/tools/us/UsToolPage";

export const metadata = {
  title: "Debt-to-Income (DTI) Ratio Calculator",
  description: "Work out the debt-to-income ratios mortgage lenders look at: housing alone, and housing plus all your other debts.",
};

const FAQS = [
  { q: "What is a debt-to-income ratio?", a: "Your monthly debt payments divided by your gross monthly income. Lenders use it to judge whether you can take on a mortgage payment." },
  { q: "What is a good DTI for a mortgage?", a: "Many lenders prefer 36% or less across all debts, with housing at about 28%. Some programs go to 43%, and a few up to 50%, usually with strong credit or savings." },
  { q: "What counts as debt?", a: "Payments that show on your credit report or are court-ordered: car and student loans, minimum card payments, personal loans, child support and the housing payment. Utilities, phone bills and groceries do not count." },
];

export default function DebtToIncomeCalculatorPage() {
  return (
    <UsToolPage
      title="Debt-to-Income (DTI) Ratio Calculator"
      heading="What is your debt-to-income ratio?"
      calculator={<DebtToIncomeForm />}
      how="The housing ratio is the housing payment divided by gross monthly income. The total ratio adds every other monthly debt payment before dividing. The bands shown are common reference points; each lender and loan program sets its own limits."
      faqs={FAQS}
    />
  );
}
