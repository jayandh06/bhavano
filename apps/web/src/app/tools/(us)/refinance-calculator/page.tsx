import { RefinanceForm } from "@/components/tools/us/RefinanceForm";
import { UsToolPage } from "@/components/tools/us/UsToolPage";

export const metadata = {
  title: "Mortgage Refinance Calculator",
  description: "Compare your current mortgage with a new rate and term: monthly savings, break-even point and lifetime cost.",
};

const FAQS = [
  { q: "What is the break-even point?", a: "The number of months of lower payments it takes to recover the closing costs. If you may sell or refinance again before then, refinancing is likely not worth it." },
  { q: "How can a lower payment cost more?", a: "Starting a new, longer term spreads the balance over more months, so you can pay more interest in total even at a lower rate." },
  { q: "What do closing costs include?", a: "Lender, appraisal, title and recording fees, among others. A lender's Loan Estimate lists them." },
];

export default function RefinanceCalculatorPage() {
  return (
    <UsToolPage
      title="Mortgage Refinance Calculator"
      heading="Is refinancing worth it?"
      calculator={<RefinanceForm />}
      how="Both payments are principal and interest on today's balance. Break-even is the closing costs divided by the monthly saving. The lifetime figure compares everything left to pay on each loan, with closing costs added to the new one."
      faqs={FAQS}
    />
  );
}
