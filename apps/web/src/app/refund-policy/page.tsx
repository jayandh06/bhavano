import { notFound } from "next/navigation";
import { RefundPolicy } from "@/components/legal/RefundPolicy";
import { buildMarket } from "@/lib/marketRobots";

export const metadata = {
  title: "Refund and cancellation policy",
  description: "When payments for Bhavano's paid features are refunded, how to ask, and how cancellation works.",
  alternates: { canonical: "/refund-policy" },
};

export default function RefundPolicyPage() {
  const market = buildMarket();
  // A market that sells nothing has nothing to refund, and its terms say the site is free.
  if (!market.paymentsEnabled) notFound();
  return <RefundPolicy marketId={market.id} />;
}
