import { SaleProceedsForm } from "@/components/tools/us/SaleProceedsForm";
import { UsToolPage } from "@/components/tools/us/UsToolPage";

export const metadata = {
  title: "Home Sale Proceeds Calculator",
  description: "Estimate what you keep from selling your home after the mortgage payoff, commission and closing costs.",
};

const FAQS = [
  { q: "Do I have to pay an agent commission?", a: "Only if you agree to one. Commissions are negotiable, and an owner selling without an agent may pay none. Set it to match your agreement." },
  { q: "What are seller closing costs?", a: "Items such as transfer taxes, title and escrow fees and attorney fees. They vary by state and county." },
  { q: "Are taxes on the gain included?", a: "No. Capital gains tax depends on your situation; a tax professional can tell you whether any applies." },
];

export default function HomeSaleProceedsCalculatorPage() {
  return (
    <UsToolPage
      title="Home Sale Proceeds Calculator"
      heading="What will you keep from the sale?"
      calculator={<SaleProceedsForm />}
      how="The sale price minus your mortgage payoff, agent commission, other seller closing costs, and any repairs or credits you give the buyer."
      faqs={FAQS}
    />
  );
}
