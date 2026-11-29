import { notFound } from "next/navigation";
import { DeliveryPolicy } from "@/components/legal/RefundPolicy";
import { buildMarket } from "@/lib/marketRobots";

export const metadata = {
  title: "Delivery (shipping) policy",
  description: "Bhavano sells digital services only: how and when a paid feature is delivered.",
  alternates: { canonical: "/delivery-policy" },
};

export default function DeliveryPolicyPage() {
  if (!buildMarket().paymentsEnabled) notFound();
  return <DeliveryPolicy />;
}
