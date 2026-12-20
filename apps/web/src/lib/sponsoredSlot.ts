import { pickSponsor, sponsoredProjects, type SponsoredProject } from "@bhavano/types/sponsored";
import { buildMarket } from "@/lib/marketRobots";

/** Builder sponsorships are India's alone (their rules are RERA's). */
export function marketSponsors(): SponsoredProject[] {
  return buildMarket().id === "in" ? sponsoredProjects(process.env) : [];
}

/** The sponsor for this page view. Called while rendering a page that is built per request, so views take turns. */
export function currentSponsor(citySlug?: string): SponsoredProject | null {
  return pickSponsor(marketSponsors(), { citySlug, now: new Date(), random: Math.random });
}
