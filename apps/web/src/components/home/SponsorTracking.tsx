"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import type { SponsorPlacement } from "@bhavano/types/sponsored";
import { pushDataLayerEvent } from "@/lib/gtm";

function record(slug: string, placement: SponsorPlacement, type: "view" | "click") {
  const body = new Blob([JSON.stringify({ slug, placement, type })], { type: "application/json" });
  navigator.sendBeacon?.("/api/projects/events", body);
}

/** Counted in the browser, so a crawler that runs no script is not billed to the builder as a view. */
export function SponsorView({ slug, placement }: { slug: string; placement: SponsorPlacement }) {
  useEffect(() => record(slug, placement, "view"), [slug, placement]);
  return null;
}

export function SponsorLink({
  slug,
  placement,
  className,
  children,
}: {
  slug: string;
  placement: SponsorPlacement;
  className: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={`/projects/${slug}`}
      prefetch={false}
      className={className}
      onClick={() => {
        record(slug, placement, "click");
        pushDataLayerEvent("sponsor_click", { project: slug, placement });
      }}
    >
      {children}
    </Link>
  );
}
