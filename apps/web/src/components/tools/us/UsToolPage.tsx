import type { ReactNode } from "react";
import { StaticPageLayout, PageSection } from "@/components/home/StaticPageLayout";
import { FaqGroup } from "@/components/home/FaqGroup";
import { JsonLd } from "@/components/JsonLd";
import { faqPageJsonLd } from "@/lib/faqJsonLd";

/** The shape every US calculator page shares: the calculator, how it works, and questions with matching structured data. Server-rendered; only
 * the calculator itself is a client component. */
export function UsToolPage({
  title,
  heading,
  calculator,
  how,
  faqs,
}: {
  title: string;
  heading: string;
  calculator: ReactNode;
  how: string;
  faqs: { q: string; a: string }[];
}) {
  return (
    <StaticPageLayout title={title}>
      <PageSection heading={heading}>{calculator}</PageSection>
      <PageSection heading="How this is calculated">
        <p className="m-0">{how}</p>
        <p className="m-0 mt-2">
          The starting figures are examples, not current rates or quotes. Results are estimates for planning, not a loan offer or financial
          advice.
        </p>
      </PageSection>
      <FaqGroup title="Frequently asked questions" items={faqs} />
      <JsonLd data={faqPageJsonLd(faqs)} />
    </StaticPageLayout>
  );
}
