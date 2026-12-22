import Image from "next/image";
import Link from "next/link";
import type { SponsoredProject, SponsorPlacement } from "@bhavano/types/sponsored";
import { currentSponsor } from "@/lib/sponsoredSlot";
import { ReraDetails } from "./ReraDetails";
import { SponsorLink, SponsorView } from "./SponsorTracking";

const viewClass = "mt-3 inline-block rounded-lg bg-green px-5 py-2.5 text-sm font-bold text-on-green no-underline";

/** The sponsored place on a page: one builder's project per view, or nothing at all when nobody is sponsoring. Server
 * rendered at a fixed shape, so the page does not move when it loads. */
export async function SponsoredSlot({ citySlug, placement, className = "" }: { citySlug?: string; placement: SponsorPlacement; className?: string }) {
  const sponsor = await currentSponsor(citySlug);
  if (!sponsor) return null;
  return <SponsoredCard {...sponsor} placement={placement} className={className} />;
}

function SponsoredCard({
  project,
  preview,
  placement,
  className,
}: {
  project: SponsoredProject;
  preview: boolean;
  placement: SponsorPlacement;
  className: string;
}) {
  const image = project.images[0];
  return (
    <aside aria-label="Sponsored project" className={`rounded-2xl border-[1.5px] border-gold bg-surface shadow-card overflow-hidden ${className}`}>
      {preview ? (
        <p className="m-0 bg-surface-alt px-4 py-1.5 text-[12px] font-bold text-text">Preview: only admins see this card.</p>
      ) : (
        <SponsorView slug={project.slug} placement={placement} />
      )}
      <div className="flex flex-col sm:flex-row">
        <div className="relative h-[120px] sm:h-auto sm:min-h-[170px] sm:w-[320px] shrink-0 bg-green">
          {image && <Image src={image.src} alt={image.alt} fill sizes="(max-width: 639px) 100vw, 320px" className="object-cover" />}
          <span className="absolute left-3 top-3 rounded bg-surface px-2 py-0.5 text-[11px] font-bold text-text">Sponsored</span>
          {image?.isRender && <span className="absolute left-3 bottom-3 rounded bg-surface px-2 py-0.5 text-[10.5px] text-text-soft">Artist&apos;s impression</span>}
        </div>
        <div className="flex flex-1 flex-col gap-3 p-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <div className="font-lora text-[18px] font-semibold text-text">
              {project.name}, {project.locality}
            </div>
            <div className="text-[13.5px] text-text-soft">
              {project.configurations} by {project.builder}
            </div>
            <div className="mt-1 text-[15px] font-bold text-green">{project.priceText}</div>
            {preview ? (
              <Link href={`/projects/${project.slug}`} prefetch={false} className={viewClass}>
                View project
              </Link>
            ) : (
              <SponsorLink slug={project.slug} placement={placement} className={viewClass}>
                View project
              </SponsorLink>
            )}
          </div>
          <div className="md:max-w-[260px]">
            <ReraDetails rera={project.rera} />
          </div>
        </div>
      </div>
    </aside>
  );
}
