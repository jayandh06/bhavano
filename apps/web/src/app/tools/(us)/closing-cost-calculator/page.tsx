import { CashToCloseForm } from "@/components/tools/us/CashToCloseForm";
import { UsToolPage } from "@/components/tools/us/UsToolPage";

export const metadata = {
  title: "Closing Cost and Cash to Close Calculator",
  description: "Estimate a home buyer's closing costs and the total cash needed at closing: down payment, fees, prepaids, less credits.",
};

const FAQS = [
  { q: "How much are closing costs for a buyer?", a: "Often 2% to 5% of the price, depending on the state, the lender and title insurance. Your lender's Loan Estimate lists them within three business days of applying." },
  { q: "What are prepaids?", a: "Costs paid ahead at closing: the first year of homeowners insurance, interest up to the first payment, and a starting deposit into the escrow account for taxes and insurance." },
  { q: "Can the seller pay my closing costs?", a: "Often, as a seller credit agreed in the purchase contract. Loan programs cap how much the seller can contribute." },
];

export default function ClosingCostCalculatorPage() {
  return (
    <UsToolPage
      title="Closing Cost and Cash to Close Calculator"
      heading="How much cash do you need at closing?"
      calculator={<CashToCloseForm />}
      how="Cash to close is the down payment plus closing costs (a share of the price) plus prepaids, less any seller or lender credits and the earnest money you have already paid. It never goes below zero."
      faqs={FAQS}
    />
  );
}
