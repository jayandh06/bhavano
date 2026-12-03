import { notFound } from "next/navigation";
import { marketCopy } from "@/lib/marketCopy";

/** India's calculators (rupees, Indian loan rules and area units): the US build answers 404 for them. The route group adds nothing to the URL. */
export default function IndiaToolsLayout({ children }: { children: React.ReactNode }) {
  if (!marketCopy().indiaContent) notFound();
  return children;
}
