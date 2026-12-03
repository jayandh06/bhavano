import { UsRentAffordabilityForm } from "./UsRentAffordabilityForm";
import { UsToolPage } from "./UsToolPage";

const FAQS = [
  { q: "How much of my income should go to rent?", a: "30% of gross income is a common guideline. Go lower if you have large debts or other fixed costs." },
  { q: "What is the three-times-rent requirement?", a: "Many landlords ask for gross monthly income of at least three times the rent. Their rules vary, and some also check credit and rental history." },
  { q: "What else should I budget for?", a: "Utilities, renters insurance, parking, pet fees and the security deposit." },
];

export function UsRentAffordabilityPage() {
  return (
    <UsToolPage
      title="Rent Affordability Calculator"
      heading="How much rent can you afford?"
      calculator={<UsRentAffordabilityForm />}
      how="Your monthly income before tax, times the share you want to spend on rent."
      faqs={FAQS}
    />
  );
}
