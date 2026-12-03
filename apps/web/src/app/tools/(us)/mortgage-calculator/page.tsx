import { MortgageForm } from "@/components/tools/us/MortgageForm";
import { UsToolPage } from "@/components/tools/us/UsToolPage";

export const metadata = {
  title: "Mortgage Calculator",
  description: "Estimate a monthly mortgage payment with principal, interest, property tax, homeowners insurance, HOA dues and PMI.",
};

const FAQS = [
  { q: "What is included in a monthly mortgage payment?", a: "Usually principal and interest, plus property tax and homeowners insurance, often collected through escrow. HOA dues and private mortgage insurance (PMI) add to the cost where they apply." },
  { q: "What is PMI?", a: "Private mortgage insurance protects the lender on a conventional loan when the down payment is under 20%. It can usually be removed once you have built enough equity." },
  { q: "Where do I find my interest rate and property tax rate?", a: "Ask lenders for a Loan Estimate to compare rates and fees. Property tax rates are published by your county or local assessor." },
];

export default function MortgageCalculatorPage() {
  return (
    <UsToolPage
      title="Mortgage Calculator"
      heading="Estimate your monthly payment"
      calculator={<MortgageForm />}
      how="Principal and interest follow the standard fixed-rate amortization formula on the price minus your down payment. Property tax, insurance and PMI are the yearly figures divided by twelve. PMI is added only when the loan is more than 80% of the price."
      faqs={FAQS}
    />
  );
}
