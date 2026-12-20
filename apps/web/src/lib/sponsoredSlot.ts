import { pickPreview, pickSponsor, sponsoredProjects, PREVIEW_PROJECT, type SponsoredProject } from "@bhavano/types/sponsored";
import { auth } from "@/auth";
import { buildMarket } from "@/lib/marketRobots";
import { isAdminAccessToken } from "@/lib/session";

/** Builder sponsorships are India's alone (their rules are RERA's). */
export function marketSponsors(): SponsoredProject[] {
  return buildMarket().id === "in" ? sponsoredProjects(process.env) : [];
}

async function isAdminViewer(): Promise<boolean> {
  return isAdminAccessToken((await auth())?.accessToken);
}

/** The sponsor for this page view. Called while rendering a page that is built per request, so views take turns. A signed-in
 * admin also gets a preview where nobody is sponsoring; `preview` marks it so it is labelled and not counted. */
export async function currentSponsor(citySlug?: string): Promise<{ project: SponsoredProject; preview: boolean } | null> {
  const now = new Date();
  const project = pickSponsor(marketSponsors(), { citySlug, now, random: Math.random });
  if (project) return { project, preview: false };
  if (buildMarket().id !== "in" || !(await isAdminViewer())) return null;
  const preview = pickPreview(marketSponsors(), { citySlug, now });
  return preview ? { project: preview, preview: true } : null;
}

/** The project behind /projects/<slug>. The sample exists only for an admin. */
export async function findSponsorPage(slug: string): Promise<{ project: SponsoredProject; preview: boolean } | null> {
  const listed = marketSponsors().find((p) => p.slug === slug);
  if (listed && slug !== PREVIEW_PROJECT.slug) return { project: listed, preview: false };
  if (slug !== PREVIEW_PROJECT.slug || buildMarket().id !== "in") return null;
  // `listed` here means a developer's SPONSORED_PREVIEW.
  return listed || (await isAdminViewer()) ? { project: PREVIEW_PROJECT, preview: true } : null;
}
