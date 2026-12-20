/** Sponsored builder projects (India only). Added by hand for the pilot: a builder is one entry in `SPONSORED_PROJECTS`,
 * then a web and BFF deploy. See docs/plans/builder-project-ads.md. */

export interface SponsoredProject {
  /** In the URL: /projects/<slug>. Never change it once live. */
  slug: string;
  name: string;
  builder: string;
  /** Slug of the city the project is in, e.g. "bengaluru". */
  citySlug: string;
  cityName: string;
  locality: string;
  /** "2 and 3 BHK apartments" */
  /** For a layout, the plot sizes, e.g. "Plots of 1,200 to 2,400 sq ft". */
  configurations: string;
  /** A plotted layout; left out means apartments or villas. `floorPlans` then holds the layout plan. */
  isLayout?: boolean;
  /** Planning approvals as the seller states them, e.g. "DTCP approved, LP No. 12/2025". */
  approvals?: string[];
  /** As shown: "From ₹85 lakh". */
  priceText: string;
  possession?: string;
  description: string[];
  highlights: string[];
  /** Files under apps/web/public, e.g. "/projects/<slug>/1.webp". The first is the card's picture. */
  images: { src: string; alt: string; isRender?: boolean }[];
  floorPlans?: { src: string; alt: string }[];
  rera: {
    number: string;
    authority: string;
    website: string;
    /** The project's QR code from the state register, a file under apps/web/public. */
    qrImage?: string;
  };
  campaign: {
    /** "city": buy, locality and property pages of `citySlug`. "india": home and buy pages everywhere. */
    reach: "city" | "india";
    /** Takes its group's whole share: no other sponsor of the same reach rotates with it. */
    exclusive?: boolean;
    /** Calendar days in India, both included, "YYYY-MM-DD". */
    start: string;
    end: string;
  };
}

/** Most sponsors that rotate in one city, or across India. */
export const MAX_SPONSORS_PER_PLACE = 4;

/** Where a city has both kinds, the share of views its own sponsors get; Pan India gets the rest. */
export const CITY_SHARE = 0.75;

export const SPONSORED_PROJECTS: SponsoredProject[] = [];

export type SponsorPlacement = "home" | "browse" | "locality" | "listing" | "project";
export const SPONSOR_PLACEMENTS: readonly SponsorPlacement[] = ["home", "browse", "locality", "listing", "project"];

/** The sentence a person agrees to before their number goes to a builder. Stored with each enquiry. */
export function enquiryConsentText(project: Pick<SponsoredProject, "builder" | "name">): string {
  return `I agree that Bhavano may share my name and phone number with ${project.builder} so they can contact me about ${project.name}.`;
}

/** Today's date in India as "YYYY-MM-DD". */
export function indiaDate(now: Date): string {
  return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

export function isCampaignRunning(project: SponsoredProject, now: Date): boolean {
  const today = indiaDate(now);
  return project.campaign.start <= today && today <= project.campaign.end;
}

/** The sponsors of one kind that are in rotation: an exclusive one alone, otherwise the first four listed. */
function rotation(projects: SponsoredProject[]): SponsoredProject[] {
  const exclusive = projects.find((p) => p.campaign.exclusive);
  return exclusive ? [exclusive] : projects.slice(0, MAX_SPONSORS_PER_PLACE);
}

/** The one sponsor to show on this page view, or null. `citySlug` is left out for pages that are not about one city.
 * `random` returns [0, 1): equal turns over many views. */
export function pickSponsor(
  projects: SponsoredProject[],
  { citySlug, now, random }: { citySlug?: string; now: Date; random: () => number },
): SponsoredProject | null {
  const running = projects.filter((p) => isCampaignRunning(p, now));
  const city = rotation(running.filter((p) => p.campaign.reach === "city" && !!citySlug && p.citySlug === citySlug));
  const india = rotation(running.filter((p) => p.campaign.reach === "india"));
  const useCity = city.length > 0 && (india.length === 0 || random() < CITY_SHARE);
  const group = useCity ? city : india;
  return group.length > 0 ? group[Math.floor(random() * group.length)] : null;
}

/** An invented project, so the card and page can be seen before a builder signs. Never shown in production. */
export const PREVIEW_PROJECT: SponsoredProject = {
  slug: "sample-greens-whitefield",
  name: "Sample Greens",
  builder: "Example Builders",
  citySlug: "bengaluru",
  cityName: "Bengaluru",
  locality: "Whitefield",
  configurations: "2 and 3 BHK apartments",
  priceText: "From ₹85 lakh",
  possession: "December 2028",
  description: ["This is an invented project for previewing the page. It does not exist and nothing here is for sale."],
  highlights: ["Sample highlight one", "Sample highlight two", "Sample highlight three"],
  images: [],
  rera: { number: "SAMPLE - NOT REGISTERED", authority: "Karnataka RERA", website: "https://rera.karnataka.gov.in" },
  campaign: { reach: "city", start: "2026-01-01", end: "2099-12-31" },
};

/** What an admin sees where no sponsor is running: a listed sponsor that has not started yet, so it can be checked before
 * it goes live, otherwise the sample. Placed as the real card would be. */
export function pickPreview(
  projects: SponsoredProject[],
  { citySlug, now }: { citySlug?: string; now: Date },
): SponsoredProject | null {
  const here = (p: SponsoredProject) => p.campaign.reach === "india" || (!!citySlug && p.citySlug === citySlug);
  const upcoming = projects.filter((p) => p.campaign.start > indiaDate(now));
  return [...upcoming, PREVIEW_PROJECT].find(here) ?? null;
}

/** Real sponsors, plus the sample one when a developer asks for it (`SPONSORED_PREVIEW=1`, outside production). */
export function sponsoredProjects(env: { SPONSORED_PREVIEW?: string; NODE_ENV?: string }): SponsoredProject[] {
  return env.SPONSORED_PREVIEW === "1" && env.NODE_ENV !== "production" ? [...SPONSORED_PROJECTS, PREVIEW_PROJECT] : SPONSORED_PROJECTS;
}
