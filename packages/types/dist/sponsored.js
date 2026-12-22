"use strict";
/** Sponsored builder projects (India only). Added by hand for the pilot: a builder is one entry in `SPONSORED_PROJECTS`,
 * then a web and BFF deploy. See docs/plans/builder-project-ads.md. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.PREVIEW_PROJECT = exports.SPONSOR_PLACEMENTS = exports.SPONSORED_PROJECTS = exports.CITY_SHARE = exports.MAX_SPONSORS_PER_PLACE = void 0;
exports.enquiryConsentText = enquiryConsentText;
exports.indiaDate = indiaDate;
exports.isCampaignRunning = isCampaignRunning;
exports.pickSponsor = pickSponsor;
exports.pickPreview = pickPreview;
exports.sponsoredProjects = sponsoredProjects;
/** Most sponsors that rotate in one city, or across India. */
exports.MAX_SPONSORS_PER_PLACE = 4;
/** Where a city has both kinds, the share of views its own sponsors get; Pan India gets the rest. */
exports.CITY_SHARE = 0.75;
exports.SPONSORED_PROJECTS = [];
exports.SPONSOR_PLACEMENTS = ["home", "browse", "locality", "listing", "project"];
/** The sentence a person agrees to before their number goes to a builder. Stored with each enquiry. */
function enquiryConsentText(project) {
    return `I agree that Bhavano may share my name and phone number with ${project.builder} so they can contact me about ${project.name}.`;
}
/** Today's date in India as "YYYY-MM-DD". */
function indiaDate(now) {
    return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}
function isCampaignRunning(project, now) {
    const today = indiaDate(now);
    return project.campaign.start <= today && today <= project.campaign.end;
}
/** The sponsors of one kind that are in rotation: an exclusive one alone, otherwise the first four listed. */
function rotation(projects) {
    const exclusive = projects.find((p) => p.campaign.exclusive);
    return exclusive ? [exclusive] : projects.slice(0, exports.MAX_SPONSORS_PER_PLACE);
}
/** The one sponsor to show on this page view, or null. `citySlug` is left out for pages that are not about one city.
 * `random` returns [0, 1): equal turns over many views. */
function pickSponsor(projects, { citySlug, now, random }) {
    const running = projects.filter((p) => isCampaignRunning(p, now));
    const city = rotation(running.filter((p) => p.campaign.reach === "city" && !!citySlug && p.citySlug === citySlug));
    const india = rotation(running.filter((p) => p.campaign.reach === "india"));
    const useCity = city.length > 0 && (india.length === 0 || random() < exports.CITY_SHARE);
    const group = useCity ? city : india;
    return group.length > 0 ? group[Math.floor(random() * group.length)] : null;
}
/** An invented project, so the card and page can be seen before a builder signs. Never shown in production. */
exports.PREVIEW_PROJECT = {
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
function pickPreview(projects, { citySlug, now }) {
    const here = (p) => p.campaign.reach === "india" || (!!citySlug && p.citySlug === citySlug);
    const upcoming = projects.filter((p) => p.campaign.start > indiaDate(now));
    return [...upcoming, exports.PREVIEW_PROJECT].find(here) ?? null;
}
/** Real sponsors, plus the sample one when a developer asks for it (`SPONSORED_PREVIEW=1`, outside production). */
function sponsoredProjects(env) {
    return env.SPONSORED_PREVIEW === "1" && env.NODE_ENV !== "production" ? [...exports.SPONSORED_PROJECTS, exports.PREVIEW_PROJECT] : exports.SPONSORED_PROJECTS;
}
