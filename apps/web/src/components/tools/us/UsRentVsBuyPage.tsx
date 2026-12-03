import { UsRentVsBuyForm } from "./UsRentVsBuyForm";
import { UsToolPage } from "./UsToolPage";

const FAQS = [
  { q: "What does the net cost of buying include?", a: "The down payment, closing costs, loan payments, yearly tax, insurance and upkeep, and the cost of selling, minus the equity you would hold at the end." },
  { q: "What is left out?", a: "Income tax effects, what the down payment could earn if invested, HOA dues and renters insurance." },
  { q: "Why does the number of years matter so much?", a: "Buying and selling costs are paid once, so the longer you stay, the more years they are spread over." },
];

export function UsRentVsBuyPage() {
  return (
    <UsToolPage
      title="Rent vs. Buy Calculator"
      heading="Compare renting and buying"
      calculator={<UsRentVsBuyForm />}
      how="It adds up the rent you would pay over the period and compares it with the net cost of owning for the same period. Totals are not adjusted for the time value of money."
      faqs={FAQS}
    />
  );
}
