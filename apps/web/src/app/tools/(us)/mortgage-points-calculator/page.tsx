import { MortgagePointsForm } from "@/components/tools/us/MortgagePointsForm";
import { UsToolPage } from "@/components/tools/us/UsToolPage";

export const metadata = {
  title: "Mortgage Points Calculator",
  description: "Is buying down your rate worth it? Compare the cost of discount points with the monthly savings and find the break-even point.",
};

const FAQS = [
  { q: "What are mortgage points?", a: "Discount points are fees paid at closing to lower the interest rate. One point costs 1% of the loan amount. How much a point lowers the rate varies by lender and day." },
  { q: "When are points worth buying?", a: "When you keep the loan past the break-even point. If you may sell or refinance sooner, the points cost more than they save." },
  { q: "Are points tax deductible?", a: "Points on a home purchase can be deductible for those who itemize. Ask a tax professional about your situation." },
];

export default function MortgagePointsCalculatorPage() {
  return (
    <UsToolPage
      title="Mortgage Points Calculator"
      heading="Should you buy down your rate?"
      calculator={<MortgagePointsForm />}
      how="The points cost the loan amount times the number of points, as a percentage. Both payments are principal and interest. Break-even is that cost divided by the monthly saving; the overall figure is the saving over the years you keep the loan, less the cost."
      faqs={FAQS}
    />
  );
}
