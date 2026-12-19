/** One row of the admin campaign analytics table: how many visits a campaign, ad group, ad, source
 * or landing page brought, and how many of those sessions went on to each next step. Every count
 * is of sessions (a person who visits twice counts twice). See docs/plans/admin-campaign-analytics.md. */
export interface CampaignAnalyticsRowDto {
    /** Stable id of the group: a Google Ads id, `src:google / organic` for traffic that did not come
     * from an ad, or a landing path. */
    key: string;
    /** Campaign or ad group name when known, otherwise the id; the source for non-ad traffic. */
    label: string;
    /** True for a numbered Google Ads campaign, ad group or ad (so it can be drilled into). */
    fromAds: boolean;
    campaignId: string | null;
    campaignName: string | null;
    adGroupId: string | null;
    adGroupName: string | null;
    visits: number;
    /** Visits flagged as crawlers. Zero unless the Traffic filter lets bots in. */
    bots: number;
    /** Visited two or more pages. */
    engaged: number;
    /** Opened the /post page. */
    reachedPost: number;
    /** A new account was created in that session (within 24 hours of it starting). */
    signups: number;
    /** An ad was posted from that session. */
    posted: number;
    /** The signed-in person paid for something within 24 hours of the session starting. */
    paid: number;
    /** Money received from those payments, in rupees. */
    revenue: number;
    /** What Google Ads charged for this campaign, ad group or ad in the range, in the market's currency. Null for a row that is not
     * a Google ad, and whenever spend could not be read (see CampaignAnalyticsDto.adSpend). */
    spend: number | null;
}
/** Google Ads spend for the range. `not_configured`: no API access on this server. `unavailable`: Google did not answer.
 * `not_applicable`: the filters leave Google Ads out. `total` is null unless the status is `ok`. */
export interface CampaignAnalyticsAdSpend {
    status: "ok" | "not_configured" | "unavailable" | "not_applicable";
    /** Every Google Ads campaign in the range (or the campaign / ad group drilled into), whatever the other filters. */
    total: number | null;
    /** Days in the range so far, for the daily average. */
    days: number;
}
export interface CampaignAnalyticsTotals {
    visits: number;
    bots: number;
    engaged: number;
    reachedPost: number;
    signups: number;
    posted: number;
    paid: number;
    revenue: number;
    /** Spend of the matching rows; null when no row has any. */
    spend: number | null;
    /** Ads posted from the matching rows that have spend, so the total cost per ad leaves out visits that did not come from an ad. */
    adPosted: number;
}
export type CampaignAnalyticsGroupByDto = "campaign" | "adGroup" | "ad" | "source" | "landing";
export interface CampaignAnalyticsDto {
    from: string;
    to: string;
    groupBy: CampaignAnalyticsGroupByDto;
    /** How sign-ups, posted ads and payments were credited: to the visit they followed, or to the person's first landing. */
    attribution?: "visit" | "first_click";
    rows: CampaignAnalyticsRowDto[];
    /** True when more rows matched than the limit shown. */
    truncated: boolean;
    /** Over every matching row, not only the ones shown. */
    totals: CampaignAnalyticsTotals;
    adSpend: CampaignAnalyticsAdSpend;
}
