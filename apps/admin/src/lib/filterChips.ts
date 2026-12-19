import { CLEAR_FILTERS_PARAM } from "./rememberedFilters";
import { carriedValue, type SearchParams } from "./searchParams";

/** One filter that is on, with a link to the same screen without it. Drawn by ActiveFilterChips. */
export interface FilterChip {
  label: string;
  value: string;
  removeHref: string;
}

/** Every current param except `page` and `drop`, as a URL search string builder. */
export function carriedParams(sp: SearchParams, drop: string[]): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (key === "page" || drop.includes(key)) continue;
    const v = carriedValue(key, value);
    if (v !== undefined) params.set(key, v);
  }
  return params;
}

/** A href with nothing left in it would be a bare path, which the remembered-filters middleware treats as "bring back my last
 * filters". Removing a filter or resetting columns must never do that. */
export function filterHref(basePath: string, params: URLSearchParams): string {
  if ([...params.keys()].length === 0) params.set(CLEAR_FILTERS_PARAM, "1");
  return `${basePath}?${params.toString()}`;
}
