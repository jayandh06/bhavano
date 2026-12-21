/** Who or what put an ad live. The server stores it as `by=<value>` in the query of the `/post/success` trail row, so admin's
 * Page visits can tell the seller's own publish from staff's. The path stays bare: the post funnel matches it exactly.
 * Rows written before this existed have no `by`. */
export declare const PUBLISHED_BY: readonly ["seller", "payment", "schedule", "staff", "auto"];
export type PublishedBy = (typeof PUBLISHED_BY)[number];
export declare function sanitizePageViewQuery(search: string | null | undefined): string | null;
/** The query as people read it: `bedrooms=2&area=HSR Layout`, undone from URL encoding where that is
 * safe. For display in admin only; the stored form stays encoded. */
export declare function readablePageViewQuery(query: string | null | undefined): string;
