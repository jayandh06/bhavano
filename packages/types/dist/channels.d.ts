/** The admin "Channels" page: what each way of finding Bhavano brings. See docs/plans/admin-channels-analytics.md.
 * Money is in whole units of the market's currency. Days are `YYYY-MM-DD` in the market's time zone. */
import type { AdsAndSalesBucket } from "./adsAndSales";
/** In the order shown everywhere. */
export declare const CHANNELS: readonly ["google_ads", "meta_ads", "app", "search", "social", "ai", "direct", "other"];
export type Channel = (typeof CHANNELS)[number];
export declare const CHANNEL_MEASURES: readonly ["visits", "signups", "listings", "payments", "sales"];
export type ChannelMeasure = (typeof CHANNEL_MEASURES)[number];
/** `visits` is null where visits were not yet told apart from automated ones, so "unknown" is never shown as 0. */
export interface ChannelFigures {
    visits: number | null;
    /** New accounts, listings posted, payments and sales (before refunds) by people this channel first brought, however long ago. */
    signups: number;
    listings: number;
    payments: number;
    sales: number;
}
export interface ChannelRow extends ChannelFigures {
    channel: Channel;
    /** The two halves of `comparison`; null when there is none. */
    compared: {
        current: ChannelFigures;
        previous: ChannelFigures;
    } | null;
}
export interface ChannelPoint {
    start: string;
    end: string;
    /** Contains today, which is still counting. */
    partial: boolean;
    /** For each measure, one value per `rows`, in order. */
    values: Record<ChannelMeasure, (number | null)[]>;
}
export interface ChannelsDto {
    from: string;
    to: string;
    today: string;
    bucket: AdsAndSalesBucket;
    /** The first day visits are counted from. Later than `from` when the period starts before they could be. */
    visitsFrom: string;
    /** Visits left out of `visits` because they came from another country, apart from ad clicks. */
    visitsAbroad: number;
    comparison: {
        from: string;
        to: string;
        previousFrom: string;
        previousTo: string;
    } | null;
    totals: ChannelFigures;
    /** Channels with anything in the period or the one it is compared with. */
    rows: ChannelRow[];
    points: ChannelPoint[];
}
