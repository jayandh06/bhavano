import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BUILDER_CONTACT_EMAIL } from "@bhavano/types/builderLead";
import { buildMarket } from "@/lib/marketRobots";
import { BuilderLeadForm } from "@/components/home/BuilderLeadForm";
import { PageSection, StaticPageLayout } from "@/components/home/StaticPageLayout";

/** Where our invitation email to builders sends them. Reached by that link, so it is kept out of search. */
export const metadata: Metadata = {
  title: "Promote your project on Bhavano",
  description: "Builders and layout promoters: show your homes or plots to buyers in your city on Bhavano. Tell us about them and we will write back.",
  alternates: { canonical: "/builders" },
  robots: { index: false, follow: true },
};

export default function BuildersPage() {
  if (buildMarket().id !== "in") notFound();

  return (
    <StaticPageLayout title="Promote your project on Bhavano">
      <p className="m-0">
        Show your apartments, villas or plotted layout to people looking to buy in your city. Tell us about it and we will write back.
      </p>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
        <div className="flex flex-col gap-[22px]">
          <PageSection heading="What you get">
            <ul className="list-disc m-0 pl-5">
              <li>A card marked Sponsored on buy and listing pages in your city, or across India.</li>
              <li>A page for your project with photos, floor plans or the layout plan, price, approvals and RERA details.</li>
              <li>Enquiries from people who agree to be contacted about your project.</li>
              <li>A monthly count of views and clicks.</li>
            </ul>
          </PageSection>
          <PageSection heading="What we need">
            <p className="m-0">
              Your project or layout must be registered with the state RERA authority. We will ask for the registration number, its
              QR code, photos and a starting price. For a layout, also the layout plan, plot sizes and the planning approval
              (for example DTCP, CMDA or BMRDA).
            </p>
          </PageSection>
          <p className="m-0 text-[13px] text-muted">
            Prefer email? Write to{" "}
            <a href={`mailto:${BUILDER_CONTACT_EMAIL}`} className="text-green font-bold">
              {BUILDER_CONTACT_EMAIL}
            </a>
            .
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-card">
          <h2 className="m-0 mb-3 text-[15px] font-bold text-text">Tell us about your project</h2>
          <BuilderLeadForm />
        </div>
      </div>
    </StaticPageLayout>
  );
}
