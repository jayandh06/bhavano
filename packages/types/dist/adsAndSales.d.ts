/** The admin "Ads and sales" page: Google Ads spend and sales over time. See docs/plans/admin-ads-and-sales-analytics.md.
 * Money is in whole units of the market's currency (rupees, dollars). Days are `YYYY-MM-DD` in the market's time zone. */
import type { ListingCategory } from "./index";
export type AdsAndSalesBucket = "day" | "week" | "month";
/** `spend` and `clicks` are null whenever Google's figures could not be read, so "unknown" is never shown as 0. */
export interface AdsAndSalesTotals {
    spend: number | null;
    clicks: number | null;
    /** Before refunds. A refunded sale stays on the day it was paid. */
    sales: number;
    payments: number;
    /** Money given back, on the day it was given back, which can be long after the sale. */
    refunds: number;
    /** New accounts and ads posted by people whose first ad click was a Google campaign (one of the chosen ones, if any). */
    signups: number;
    adsPosted: number;
}
export interface AdsAndSalesPoint {
    /** First and last day covered, cut to the period: the first week of a period can be shorter than seven days. */
    start: string;
    end: string;
    /** Contains today, which is still counting. */
    partial: boolean;
    spend: number | null;
    clicks: number | null;
    impressions: number | null;
    sales: number;
    payments: number;
    refunds: number;
    /** Spend by the campaigns in `chartCampaigns`, in that order, then every other campaign. Empty when spend is unknown. */
    spendByCampaign: number[];
}
export interface AdsAndSalesWeekday {
    /** 1 is Monday, 7 is Sunday. */
    weekday: number;
    /** How many such days the period holds, leaving out today and any before the first ad ran. The averages are 0 when it is 0. */
    days: number;
    avgSpend: number | null;
    avgSales: number;
}
export interface AdsAndSalesCampaignRow extends AdsAndSalesTotals {
    /** Null for sales, sign-ups and posts by people who did not come from a Google campaign. */
    id: string | null;
    name: string;
}
export interface AdsAndSalesComparison {
    /** The part of the period compared: today is left out, because it is incomplete. */
    from: string;
    to: string;
    previousFrom: string;
    previousTo: string;
    current: AdsAndSalesTotals;
    previous: AdsAndSalesTotals;
}
export interface AdsAndSalesListingRow {
    category: ListingCategory;
    count: number;
    /** Counts over the two halves of `comparison`; null when there is none. */
    compared: {
        current: number;
        previous: number;
    } | null;
    /** Average posted on a Monday, Tuesday … Sunday, over the same days as `weekdays`. */
    weekdayAverages: number[];
}
/** Ads users posted themselves, by property category. Imported ads and ones awaiting a claim are not counted. */
export interface AdsAndSalesListings {
    total: number;
    /** The categories with their own colour, and which colour (0 to 4) each has. */
    chartCategories: {
        category: ListingCategory;
        slot: number;
    }[];
    /** One entry per `points`: counts for `chartCategories` in order, then every other category. */
    byPoint: number[][];
    /** Monday to Sunday, the average day in the same layout. */
    byWeekday: number[][];
    /** Every category posted in the period or the one it is compared with, most posted first. */
    rows: AdsAndSalesListingRow[];
}
/** What was bought, in the order shown. A posting fee and Featured paid together are one payment, so they are a group of their own. */
export declare const SALES_TYPES: readonly ["fee_and_featured", "featured", "fee", "plan", "extras"];
/** Where the buyer first came from (their first landing, saved at sign-up). */
export declare const SALES_SOURCES: readonly ["google_ads", "meta_ads", "app_store", "other_link", "direct"];
/** Where they paid. Website orders do not record it and neither did old Android versions, so those two share a group. */
export declare const SALES_PLATFORMS: readonly ["web_or_unknown", "android", "ios"];
/** Whether it was the person's first payment ever, not just in the period. */
export declare const SALES_BUYERS: readonly ["new", "repeat"];
export type SalesType = (typeof SALES_TYPES)[number];
export type SalesSource = (typeof SALES_SOURCES)[number];
export type SalesPlatform = (typeof SALES_PLATFORMS)[number];
export type SalesBuyer = (typeof SALES_BUYERS)[number];
/** Total sales split one way. The groups add up to the total. */
export interface AdsAndSalesBreakdown<K extends string> {
    /** Groups with a payment in the period or the one it is compared with, in the fixed order above. */
    rows: {
        key: K;
        sales: number;
        payments: number;
        /** Sales over the two halves of `comparison`; null when there is none. */
        compared: {
            current: number;
            previous: number;
        } | null;
    }[];
    /** One entry per `points`: sales for `rows` in order. */
    byPoint: number[][];
}
/** By hour of the market's day, 0 to 23, over the same days as `weekdays`. Payments are by when they were paid, spend by when the ad was clicked. */
export interface AdsAndSalesHours {
    /** Averages per day; spend is null when it could not be read. */
    byHour: {
        hour: number;
        avgSpend: number | null;
        avgSales: number;
        payments: number;
    }[];
    /** Monday to Sunday, each with 24 hours: the average of that hour on that weekday. */
    spend: number[][] | null;
    sales: number[][];
}
export interface AdsAndSalesDevice {
    /** Google's name: MOBILE, DESKTOP, TABLET, CONNECTED_TV, OTHER. */
    device: string;
    spend: number;
    clicks: number;
    impressions: number;
}
export interface AdsAndSalesConversions {
    /** The three things both sides count. `ours` are people whose first ad click was a Google campaign. Amounts are for purchases only. */
    compared: {
        kind: "signup" | "post" | "purchase";
        google: number;
        ours: number;
        googleValue: number | null;
        oursValue: number | null;
    }[];
    /** Every action. `all` is what `primary` (used for bidding) leaves out as well. `imported`: copied by Google from Analytics, so it repeats others. */
    rows: {
        id: string;
        name: string;
        all: number;
        primary: number;
        value: number;
        imported: boolean;
    }[];
}
/** This month at its daily average so far: a sum, not a prediction. */
export interface AdsAndSalesForecast {
    /** The last day of the month. */
    monthEnd: string;
    /** Whole days averaged: from the 1st to yesterday. */
    days: number;
    spend: number | null;
    /** Before refunds. */
    sales: number;
}
export interface AdsAndSalesDto {
    from: string;
    to: string;
    today: string;
    bucket: AdsAndSalesBucket;
    spendStatus: "ok" | "not_configured" | "unavailable";
    totals: AdsAndSalesTotals;
    /** Null when switched off, when the period is only today, or when there is no history before it. */
    comparison: AdsAndSalesComparison | null;
    /** Null unless the period ends today, and for the first days of a month, when an average says little. */
    forecast: AdsAndSalesForecast | null;
    points: AdsAndSalesPoint[];
    /** The campaigns with their own colour in the spend by campaign chart, and which colour (0 to 4) each has. */
    chartCampaigns: {
        id: string;
        name: string;
        slot: number;
    }[];
    weekdays: AdsAndSalesWeekday[];
    /** Running totals from the start of the year to the last day of the period, whatever the period's first day. */
    yearToDate: {
        from: string;
        points: {
            day: string;
            spend: number | null;
            sales: number;
        }[];
    };
    campaigns: AdsAndSalesCampaignRow[];
    listings: AdsAndSalesListings;
    salesBy: {
        type: AdsAndSalesBreakdown<SalesType>;
        source: AdsAndSalesBreakdown<SalesSource>;
        platform: AdsAndSalesBreakdown<SalesPlatform>;
        buyer: AdsAndSalesBreakdown<SalesBuyer>;
    };
    hours: AdsAndSalesHours;
    /** Most spend first. Null when it could not be read. */
    devices: AdsAndSalesDevice[] | null;
    /** By the day the conversion happened, not the day of the click. Null when it could not be read. */
    conversions: AdsAndSalesConversions | null;
    /** Every campaign that can be chosen in the filter. */
    campaignOptions: {
        id: string;
        name: string;
    }[];
    /** Sales in the period in a currency other than the market's, not included in any figure above. */
    otherCurrencies: {
        currency: string;
        payments: number;
        amount: number;
    }[];
}
