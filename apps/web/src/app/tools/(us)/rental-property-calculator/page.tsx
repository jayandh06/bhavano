import { RentalPropertyForm } from "@/components/tools/us/RentalPropertyForm";
import { UsToolPage } from "@/components/tools/us/UsToolPage";

export const metadata = {
  title: "Rental Property Calculator: Cash Flow and Cap Rate",
  description: "Estimate a rental property's monthly cash flow, cap rate and cash-on-cash return from the price, loan, rent and expenses.",
};

const FAQS = [
  { q: "What is a cap rate?", a: "Net operating income divided by the purchase price. It compares properties as if bought with cash, leaving the mortgage out." },
  { q: "What is cash-on-cash return?", a: "The year's cash flow after the mortgage, divided by the cash you put in: down payment plus closing and repair costs." },
  { q: "How much should I set aside for maintenance?", a: "Many investors set aside 5% to 10% of rent, more for older homes. Vacancy of 5% to 8% is a common starting assumption." },
];

export default function RentalPropertyCalculatorPage() {
  return (
    <UsToolPage
      title="Rental Property Calculator"
      heading="Will this rental pay for itself?"
      calculator={<RentalPropertyForm />}
      how="Collected rent is the rent less vacancy. Operating expenses are tax, insurance, HOA dues, maintenance (a share of rent) and management (a share of collected rent). Net operating income is collected rent less those expenses; cash flow then takes off the mortgage payment. Income tax and depreciation are left out."
      faqs={FAQS}
    />
  );
}
