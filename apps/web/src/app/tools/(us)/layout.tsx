import { notFound } from "next/navigation";
import { marketCopy } from "@/lib/marketCopy";

/** The US calculators (dollars, US mortgage costs): India answers 404 for them. The route group adds nothing to the URL. */
export default function UsToolsLayout({ children }: { children: React.ReactNode }) {
  if (marketCopy().indiaContent) notFound();
  return children;
}
