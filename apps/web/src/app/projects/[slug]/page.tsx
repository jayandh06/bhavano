import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { enquiryConsentText, isCampaignRunning } from "@bhavano/types/sponsored";
import { findSponsorPage } from "@/lib/sponsoredSlot";
import { ProjectEnquiryForm } from "@/components/home/ProjectEnquiryForm";
import { ReraDetails } from "@/components/home/ReraDetails";
import { PageSection, StaticPageLayout } from "@/components/home/StaticPageLayout";

type Props = { params: Promise<{ slug: string }> };

// Built per request: whether the campaign is still running changes by the day.
export const dynamic = "force-dynamic";

async function findProject(params: Props["params"]) {
  const { slug } = await params;
  return findSponsorPage(slug);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await findProject(params);
  if (!found) return {};
  const { project, preview } = found;
  const title = `${project.name}, ${project.locality}: ${project.configurations}`;
  const description = `${project.configurations} by ${project.builder} in ${project.locality}, ${project.cityName}. ${project.priceText}. RERA ${project.rera.number}.`;
  const image = project.images[0]?.src;
  return {
    title,
    description,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: { title, description, ...(image ? { images: [image] } : {}) },
    // A finished campaign keeps its address for people who saved it, but leaves search.
    ...(!isCampaignRunning(project, new Date()) || preview ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function ProjectPage({ params }: Props) {
  const found = await findProject(params);
  if (!found) notFound();
  const { project, preview } = found;
  const running = isCampaignRunning(project, new Date());

  return (
    <StaticPageLayout title={project.name}>
      {preview && <p className="m-0 rounded-lg bg-surface-alt px-4 py-2 text-[13px] font-bold text-text">Preview: only admins see this sample page.</p>}
      <p className="m-0">
        <span className="mr-2 rounded border border-gold px-2 py-0.5 text-[11px] font-bold text-text">Sponsored</span>
        {project.configurations} by {project.builder} in {project.locality},{" "}
        <Link href={`/${project.citySlug}`} className="text-green font-bold">
          {project.cityName}
        </Link>
      </p>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-[22px]">
          {project.images.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {project.images.map((image, index) => (
                <figure key={image.src} className={`m-0 ${index === 0 ? "sm:col-span-2" : ""}`}>
                  <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-surface-alt">
                    <Image src={image.src} alt={image.alt} fill preload={index === 0} sizes="(max-width: 1023px) 100vw, 860px" className="object-cover" />
                  </div>
                  {image.isRender && <figcaption className="mt-1 text-[11.5px] text-muted">Artist&apos;s impression</figcaption>}
                </figure>
              ))}
            </div>
          )}
          <div>
            <div className="text-[20px] font-bold text-green">{project.priceText}</div>
            {project.possession && <div>Possession: {project.possession}</div>}
          </div>
          <ReraDetails rera={project.rera} />
          {project.approvals && project.approvals.length > 0 && (
            <PageSection heading="Approvals">
              <ul className="list-disc m-0 pl-5">
                {project.approvals.map((approval) => (
                  <li key={approval}>{approval}</li>
                ))}
              </ul>
            </PageSection>
          )}
          <PageSection heading={project.isLayout ? "About the layout" : "About the project"}>
            {project.description.map((paragraph) => (
              <p key={paragraph} className="m-0 mb-2">
                {paragraph}
              </p>
            ))}
          </PageSection>
          {project.highlights.length > 0 && (
            <PageSection heading="Highlights">
              <ul className="list-disc m-0 pl-5">
                {project.highlights.map((highlight) => (
                  <li key={highlight}>{highlight}</li>
                ))}
              </ul>
            </PageSection>
          )}
          {project.floorPlans && project.floorPlans.length > 0 && (
            <PageSection heading={project.isLayout ? "Layout plan" : "Floor plans"}>
              <div className="grid gap-3 sm:grid-cols-2">
                {project.floorPlans.map((plan) => (
                  <div key={plan.src} className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-surface">
                    <Image src={plan.src} alt={plan.alt} fill sizes="(max-width: 639px) 100vw, 430px" className="object-contain" />
                  </div>
                ))}
              </div>
            </PageSection>
          )}
          <p className="m-0 text-[12.5px] text-muted">
            This is a paid advertisement. The details come from {project.builder}, and Bhavano has not verified the project. Check the
            registration on the{" "}
            <a href={project.rera.website} target="_blank" rel="sponsored noopener noreferrer" className="text-green font-bold">
              {project.rera.authority} website
            </a>{" "}
            before you pay anything.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-card lg:sticky lg:top-24">
          <h2 className="m-0 mb-3 text-[15px] font-bold text-text">Ask about {project.name}</h2>
          {preview ? (
            <p className="m-0 text-[13px] text-muted">The enquiry form appears here on a live sponsor’s page.</p>
          ) : running ? (
            <ProjectEnquiryForm slug={project.slug} builder={project.builder} consentText={enquiryConsentText(project)} />
          ) : (
            <p className="m-0 text-[13px] text-muted">This project is not taking enquiries through Bhavano now.</p>
          )}
        </div>
      </div>
    </StaticPageLayout>
  );
}
