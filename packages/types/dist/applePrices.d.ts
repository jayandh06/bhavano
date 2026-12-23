/** iPhone prices of the platform fee, kept at Apple and set from the admin's fee (docs/plans/iphone-prices-follow-admin.md). */
export interface ApplePriceRow {
    productId: string;
    tier: "property" | "other";
    /** Featured days sold together with the fee; null for the fee alone. */
    boostDays: number | null;
    /** What Apple charges now in this market. Null when Apple has no price. */
    current: number | null;
    /** The fee from the admin, plus Apple's own Featured price where the product includes it. Null when it cannot be worked out. */
    wanted: number | null;
    /** The nearest price Apple allows. */
    target: number | null;
    /** `no_fee`: the category owes no fee, so the product is not used and is left alone. `unavailable`: see `note`. */
    state: "same" | "different" | "no_fee" | "unavailable";
    note?: string;
    /** Whether Apple sells the product in this market. Setting a price does not put it on sale. */
    onSale: boolean | null;
}
export interface ApplePrices {
    /** False until the server has an App Store Connect key. */
    configured: boolean;
    rows: ApplePriceRow[];
}
