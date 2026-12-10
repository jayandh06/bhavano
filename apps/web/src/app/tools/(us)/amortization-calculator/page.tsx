import { AmortizationForm } from "@/components/tools/us/AmortizationForm";
import { UsToolPage } from "@/components/tools/us/UsToolPage";

export const metadata = {
  title: "Mortgage Amortization and Extra Payment Calculator",
  description: "See your mortgage paid down year by year, and how much time and interest an extra monthly payment saves.",
};

const FAQS = [
  { q: "What is an amortization schedule?", a: "A table of how each payment splits between interest and principal over the life of the loan. Early payments are mostly interest; later ones are mostly principal." },
  { q: "Do extra payments really shorten the loan?", a: "Yes. Extra money goes straight to principal, so less interest builds up every month after, and the loan ends sooner. Ask your servicer to apply it to principal." },
  { q: "Is there a penalty for paying early?", a: "Most US home loans made today have no prepayment penalty, but check your loan documents or ask your servicer." },
];

export default function AmortizationCalculatorPage() {
  return (
    <UsToolPage
      title="Mortgage Amortization and Extra Payment Calculator"
      heading="How fast will your mortgage be paid off?"
      calculator={<AmortizationForm />}
      how="The monthly payment is the fixed principal and interest on the loan. Each month, interest is charged on the balance left and the rest of the payment, plus any extra, reduces the balance. Taxes, insurance and PMI are left out."
      faqs={FAQS}
    />
  );
}
