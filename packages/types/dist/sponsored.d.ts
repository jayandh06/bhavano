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
    images: {
        src: string;
        alt: string;
        isRender?: boolean;
    }[];
    floorPlans?: {
        src: string;
        alt: string;
    }[];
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
export declare const MAX_SPONSORS_PER_PLACE = 4;
/** Where a city has both kinds, the share of views its own sponsors get; Pan India gets the rest. */
export declare const CITY_SHARE = 0.75;
export declare const SPONSORED_PROJECTS: SponsoredProject[];
export type SponsorPlacement = "home" | "browse" | "locality" | "listing" | "project";
export declare const SPONSOR_PLACEMENTS: readonly SponsorPlacement[];
/** The sentence a person agrees to before their number goes to a builder. Stored with each enquiry. */
export declare function enquiryConsentText(project: Pick<SponsoredProject, "builder" | "name">): string;
/** Today's date in India as "YYYY-MM-DD". */
export declare function indiaDate(now: Date): string;
export declare function isCampaignRunning(project: SponsoredProject, now: Date): boolean;
/** The one sponsor to show on this page view, or null. `citySlug` is left out for pages that are not about one city.
 * `random` returns [0, 1): equal turns over many views. */
export declare function pickSponsor(projects: SponsoredProject[], { citySlug, now, random }: {
    citySlug?: string;
    now: Date;
    random: () => number;
}): SponsoredProject | null;
/** An invented project, so the card and page can be seen before a builder signs. Never shown in production. */
export declare const PREVIEW_PROJECT: SponsoredProject;
/** What an admin sees where no sponsor is running: a listed sponsor that has not started yet, so it can be checked before
 * it goes live, otherwise the sample. Placed as the real card would be. */
export declare function pickPreview(projects: SponsoredProject[], { citySlug, now }: {
    citySlug?: string;
    now: Date;
}): SponsoredProject | null;
/** Real sponsors, plus the sample one when a developer asks for it (`SPONSORED_PREVIEW=1`, outside production). */
export declare function sponsoredProjects(env: {
    SPONSORED_PREVIEW?: string;
    NODE_ENV?: string;
}): SponsoredProject[];
