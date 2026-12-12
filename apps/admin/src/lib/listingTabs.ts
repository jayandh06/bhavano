import type { ListingCategory, ListingStatus, TransactionType } from "@bhavano/types";
import type { AdminListingSort, AdminListingsQuery } from "./bff";
import { bulkImportChoice, bulkImportQueryValue } from "./bulkImportFilter";
import { marketDayEnd, marketDayStart, marketDaysAgo, marketToday } from "./dateRangeDefaults";
import { carriedValue, str, type SearchParams } from "./searchParams";

export type FilterTab = "needsReview" | "flagged" | "awaitingClaim" | "awaitingPayment" | "scheduled" | "all";

export const TABS: { value: FilterTab; label: string }[] = [
  { value: "needsReview", label: "Needs review" },
  { value: "flagged", label: "Flagged" },
  { value: "awaitingClaim", label: "Awaiting claim" },
  { value: "awaitingPayment", label: "Awaiting payment" },
  { value: "scheduled", label: "Going live" },
  { value: "all", label: "All listings" },
];

export function parseTab(sp: SearchParams): FilterTab {
  const raw = str(sp.tab);
  return TABS.find((t) => t.value === raw)?.value ?? "needsReview";
}

/** The split inside Awaiting payment, as `?unpaid=`. */
export type UnpaidFilter = "payment" | "preview";
export const UNPAID_SPLIT: { value: UnpaidFilter | undefined; label: string }[] = [
  { value: undefined, label: "All" },
  { value: "payment", label: "Payment pending" },
  { value: "preview", label: "Saved at Preview" },
];

export function parseUnpaid(sp: SearchParams): UnpaidFilter | undefined {
  const raw = str(sp.unpaid);
  return raw === "payment" || raw === "preview" ? raw : undefined;
}

function tabToQuery(tab: FilterTab): Pick<AdminListingsQuery, "moderationState" | "adminReviewed" | "publishState"> {
  if (tab === "needsReview") return { adminReviewed: false };
  if (tab === "flagged") return { moderationState: "flagged" };
  if (tab === "awaitingClaim") return { publishState: "awaiting_claim" };
  // Unpaid ads, and ads their seller saw on Preview but never posted. Nothing deletes them; an admin decides.
  if (tab === "awaitingPayment") return { publishState: "pending_checkout" };
  // Free ads held off the site until their Posted confirmation time (Settings -> Posted confirmation).
  if (tab === "scheduled") return { publishState: "scheduled" };
  return {};
}

/** Awaiting payment starts with the ad that has waited longest, so nobody is forgotten. Everything else starts with the newest. */
export function defaultSortFor(tab: FilterTab): AdminListingSort {
  return tab === "awaitingPayment" ? "createdAt_asc" : "createdAt_desc";
}

/** Awaiting payment keeps its own column choice (`?payCols=`): it starts with different columns, and a choice saved for the
 * other tabs would otherwise hide them. */
export function columnsParamFor(tab: FilterTab): "cols" | "payCols" {
  return tab === "awaitingPayment" ? "payCols" : "cols";
}

/** The Created range a tab shows. The moderation queue silently defaults to the last day rather than unbounded history (the URL
 * isn't redirected to show it). Awaiting claim is a short list (unclaimed ads are deleted after 14 days) that staff need in full,
 * so it gets no default window. Neither do unpaid ads or the ones that are about to go live. */
export function createdRangeFor(sp: SearchParams, tab: FilterTab): { createdFrom?: string; createdTo?: string } {
  const noDefaultWindow = tab === "awaitingClaim" || tab === "awaitingPayment" || tab === "scheduled";
  return {
    createdFrom: str(sp.createdFrom) ?? (noDefaultWindow ? undefined : marketDaysAgo(1)),
    createdTo: str(sp.createdTo) ?? (noDefaultWindow ? undefined : marketToday()),
  };
}

/** Every filter a tab applies for these URL params. Both the list and the count on the tab use this, so they can't disagree. */
export function listingFiltersFor(sp: SearchParams, tab: FilterTab): AdminListingsQuery {
  const { createdFrom, createdTo } = createdRangeFor(sp, tab);
  const boosted = str(sp.boosted);
  return {
    ...tabToQuery(tab),
    unpaid: tab === "awaitingPayment" ? parseUnpaid(sp) : undefined,
    // Bulk imports are hidden unless the admin chose otherwise (see lib/bulkImportFilter.ts).
    bulkImport: bulkImportQueryValue(bulkImportChoice(str(sp.bulkImport))),
    boosted: boosted === "now" || boosted === "ended" || boosted === "ever" || boosted === "never" ? boosted : undefined,
    search: str(sp.search),
    category: str(sp.category) as ListingCategory | undefined,
    transactionType: str(sp.transactionType) as TransactionType | undefined,
    status: str(sp.status) as ListingStatus | undefined,
    cityId: str(sp.cityId),
    areaId: str(sp.areaId),
    userId: str(sp.userId),
    // Widened to full market-zone day instants here, same as page-visits/page.tsx already does for from/to: the BFF does
    // `new Date(createdFrom)` directly on whatever it's given, and a bare "YYYY-MM-DD" parses as UTC midnight. For a single-day
    // range (the "1 day" preset sends the *same* date string for both ends) that made gte and lte the exact same instant, a
    // zero-width window that could only ever match a listing created at that literal millisecond, i.e. none.
    createdFrom: marketDayStart(createdFrom),
    createdTo: marketDayEnd(createdTo),
    updatedFrom: marketDayStart(str(sp.updatedFrom)),
    updatedTo: marketDayEnd(str(sp.updatedTo)),
  };
}

/** Every other filter field survives a tab switch by carrying the full current query string forward. `tab` is overwritten, and
 * `page` is dropped because a page number from the old tab can easily be out of range for the new one. `unpaid` belongs to one
 * tab only, so it is dropped too, and the Awaiting payment tab always opens on (and counts) all of them. */
export function hrefForTab(sp: SearchParams, tab: FilterTab, unpaid?: UnpaidFilter): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (key === "page" || key === "unpaid") continue;
    const v = carriedValue(key, value);
    if (v !== undefined) params.set(key, v);
  }
  params.set("tab", tab);
  if (unpaid) params.set("unpaid", unpaid);
  return `/?${params.toString()}`;
}

/** "6 h", "2 d 3 h": how long an ad has waited. */
export function waitingText(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const rest = hours % 24;
  return rest === 0 ? `${Math.floor(hours / 24)} d` : `${Math.floor(hours / 24)} d ${rest} h`;
}
