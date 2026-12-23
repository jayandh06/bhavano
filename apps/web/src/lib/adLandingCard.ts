import type { ListingCategory, TransactionType } from "@bhavano/types";
import type { MarketId } from "@bhavano/types/market";

/**
 * The posting-first card shown above the homepage grid to a visitor who has just landed from a
 * Google Ads click. See docs/plans/google-ads-performance-analysis-2026-09.md, "Why ~60% of ad
 * clicks leave from the home page": 40% of paid visitors loaded "All Listings in India" and did
 * nothing, because the only way to act on an ad that promised "post your property free" was
 * the small header button.
 *
 * Keyed by ad group, from the `adgroupid` the account's Final URL suffix appends to every click
 * (the same param middleware.ts records on the Visit). A category preset is set only where the
 * ad group names one asset unambiguously — "House/Apartment" or "Villa/Independent House" would
 * send half their clickers into the wrong form, so those open at the category step instead.
 */
export type AdLandingIntentKey =
  | "generic"
  | "sell_property"
  | "sell_apartment"
  | "sell_villa"
  | "sell_plot"
  | "sell_commercial"
  | "rent_home"
  | "rent_pg"
  | "rent_coworking"
  | "rent_commercial"
  | "rent_furniture"
  | "lease_commercial"
  | "lease_home";

export interface AdLandingIntent {
  headline: string;
  button: string;
  category?: ListingCategory;
  transactionType?: TransactionType;
}

export const AD_LANDING_INTENTS: Record<AdLandingIntentKey, AdLandingIntent> = {
  generic: { headline: "Post your property — no brokerage", button: "Post ad" },
  sell_property: { headline: "Sell your property — no brokerage", button: "Post my property" },
  sell_apartment: {
    headline: "Sell your flat — post it in 2 minutes",
    button: "Post my flat",
    category: "apartment",
    transactionType: "sell",
  },
  sell_villa: {
    headline: "Sell your villa — post it in 2 minutes",
    button: "Post my villa",
    category: "villa",
    transactionType: "sell",
  },
  sell_plot: {
    headline: "Sell your plot or land directly",
    button: "Post my plot",
    category: "plot",
    transactionType: "sell",
  },
  sell_commercial: {
    headline: "Sell your shop or office directly",
    button: "Post my property",
    category: "commercial",
    transactionType: "sell",
  },
  rent_home: { headline: "Rent out your home — tenants contact you", button: "Post for rent" },
  rent_pg: { headline: "Fill your PG beds faster", button: "Post my PG", category: "pg", transactionType: "rent" },
  rent_coworking: {
    headline: "Fill your coworking seats",
    button: "Post my space",
    category: "coworking",
    transactionType: "rent",
  },
  rent_commercial: {
    headline: "Rent out your shop or office",
    button: "Post my space",
    category: "commercial",
    transactionType: "rent",
  },
  rent_furniture: {
    headline: "Rent out your furniture",
    button: "Post my furniture",
    category: "furniture",
    transactionType: "rent",
  },
  lease_commercial: {
    headline: "Lease out your shop or office",
    button: "Post my space",
    category: "commercial",
    transactionType: "lease",
  },
  lease_home: { headline: "Lease out your home long-term", button: "Post for lease" },
};

/** Ad group id → card. Ids from apps/bff/src/ads/campaign-names.ts; an ad group missing here
 * (a new one, or Generic Post Ad Intent) gets the generic card, never no card. */
const AD_GROUP_INTENTS: Record<string, AdLandingIntentKey> = {
  // Metro
  "200702632978": "sell_property",
  "205333958048": "sell_apartment",
  "202583649071": "sell_villa",
  "201190284913": "sell_plot",
  "196651916541": "sell_commercial",
  "199595834373": "rent_home",
  "201241143962": "rent_pg",
  "202031070856": "rent_coworking", // Metro-Rent Out, Ad Group 2.6 - Rent Out Coworking (ads_create_coworking_rent_out_group.py, 2026-10-29)
  "201241519122": "rent_home",
  "199363402229": "rent_commercial",
  "201629875084": "rent_furniture",
  "198411059486": "lease_commercial",
  "202586212471": "lease_home",
  // Other-Metro
  "200422013973": "sell_property",
  "200422014173": "sell_apartment",
  "200422013933": "sell_villa",
  "200422013893": "sell_plot",
  "200422014133": "sell_commercial",
  "198875640405": "rent_home",
  "198875640685": "rent_pg",
  "198875640445": "rent_home",
  "198875640645": "rent_commercial",
  "198875640605": "rent_furniture",
  "203420143351": "lease_commercial",
  "203420143191": "lease_home",
  // Tier 3A, 12 more cities (ads_create_t3a_campaigns.py, docs/plans/india-ads-city-tier-expansion.md)
  "202849940773": "rent_home",
  "211402804748": "rent_pg",
  "206554643681": "rent_commercial",
  "206554643721": "sell_property",
  // Other-Metro-Lease Property-MaxConv, the active replacement for the paused campaign above. Its
  // ad groups have their own ids, so without these a lease click got the generic "post your
  // property" card instead of the lease one. Found in the 2026-10-19 final-URL audit.
  "201054972699": "lease_commercial",
  "201054972659": "lease_home",
  // Star ad groups (ads_star_keyword_groups.py, 2026-10-27): one keyword each, copied from the group whose card they keep.
  // "free property ads posting sites" (Generic) keeps the generic card, so it is not listed.
  "196844821410": "sell_property", // Metro-Sell, free property listing site
  "201226778629": "sell_property", // Other-Metro-Sell, free property listing site
  "201226780789": "rent_home", // Metro-Rent Out, post rental property for free
  "201736871659": "rent_home", // Other-Metro-Rent Out, post rental property for free
  "202274622940": "rent_home", // Metro-Rent Out, best place to list apartment for rent
  "201226790829": "rent_home", // Metro-Generic, post free ad for rent
  // Owner groups split by intent (ads_owner_intent_groups_2026_12_23.py)
  "206861993470": "rent_home", // Metro-Rent Out, Ad Group 2.7 - Post Property For Rent
  "204040170178": "rent_home", // Metro-Rent Out, Ad Group 2.8 - Rent Out My Property
  "202385847825": "rent_home", // Metro-Rent Out, Ad Group 2.9 - Find Tenants
  "203345964455": "rent_home", // Metro-Rent Out, Ad Group 2.10 - Post Property For Rent Bangalore
  "203726589115": "rent_home", // Other-Metro-Rent Out, Ad Group 2.7 - Post Property For Rent
  "203726589355": "rent_home", // Other-Metro-Rent Out, Ad Group 2.8 - Rent Out My Property
  "203463452776": "sell_property", // Metro-Sell, Ad Group 1.6 - List Property For Sale
  "203103266396": "sell_property", // Other-Metro-Sell, Ad Group 1.6 - List Property For Sale
  "203463453736": "sell_apartment", // Metro-Sell, Ad Group 1.7 - Sell Flat Bangalore
  "200251911102": "rent_home", // Metro-Generic Post Ad Intent, Ad group 2 - Post Property For Rent
};

/** The US account's ad groups (all "Rent Out" or "Sell"), so the US card says what the clicker searched for. */
const US_RENT_AD_GROUPS = [
  "202706172717", "201337134654", "201337139014", "201965027905", "201965029905", "202301898229", "202301900069",
  "202503130733", "205338284569", "205338290289", "205686075547", "205686088027", "205686093347", "206226501001",
  "206226503241", "206226511601",
];
const US_SELL_AD_GROUPS = [
  "202706173117", "197906962530", "201337128654", "201965024825", "201965025825", "201965026465", "202301894589",
  "202301897749", "202301902029", "202301903469", "202301905589", "205338299449", "205686076467", "205686088787",
  "206226501761", "206226519081",
];
const US_AD_GROUP_INTENTS: Record<string, AdLandingIntentKey> = Object.fromEntries([
  ...US_RENT_AD_GROUPS.map((id) => [id, "rent_home" as const]),
  ...US_SELL_AD_GROUPS.map((id) => [id, "sell_property" as const]),
]);

/** US wording. Only these three cards exist there; India's flats, PGs and "brokerage" are not US words. */
const US_AD_LANDING_COPY: Partial<Record<AdLandingIntentKey, AdLandingIntent>> = {
  generic: { headline: "List your property yourself", button: "Post ad" },
  sell_property: { headline: "Sell your home by owner", button: "Post my property" },
  rent_home: { headline: "Rent out your property — renters message you", button: "Post my rental" },
};

export function adLandingCopy(intent: AdLandingIntentKey, marketId: MarketId): AdLandingIntent {
  if (marketId !== "us") return AD_LANDING_INTENTS[intent];
  return US_AD_LANDING_COPY[intent] ?? US_AD_LANDING_COPY.generic!;
}

/** `?adcard=<intent>` shows the card without an ad click — for checking the copy. Kept apart
 * from `gclid`/`utm_*` so a preview never writes a paid Visit or a Google Ads attribution. */
export const AD_CARD_PREVIEW_PARAM = "adcard";

function param(sp: Record<string, string | string[] | undefined>, name: string): string | undefined {
  const value = sp[name];
  return typeof value === "string" ? value : undefined;
}

function isIntentKey(value: string): value is AdLandingIntentKey {
  return Object.hasOwn(AD_LANDING_INTENTS, value);
}

export function resolveAdLandingIntent(
  sp: Record<string, string | string[] | undefined>,
  marketId: MarketId = "in",
): { intent: AdLandingIntentKey; preview: boolean } | null {
  const preview = param(sp, AD_CARD_PREVIEW_PARAM);
  if (preview !== undefined) return { intent: isIntentKey(preview) ? preview : "generic", preview: true };

  const paid = param(sp, "gclid") !== undefined || param(sp, "utm_medium") === "cpc";
  if (!paid) return null;
  const adGroupId = param(sp, "adgroupid");
  const groups = marketId === "us" ? US_AD_GROUP_INTENTS : AD_GROUP_INTENTS;
  return { intent: (adGroupId && groups[adGroupId]) || "generic", preview: false };
}

export function adLandingPostHref(intent: AdLandingIntentKey, city?: string): string {
  const card = AD_LANDING_INTENTS[intent];
  const params = new URLSearchParams({ from: "ad_landing_card" });
  if (card.category) params.set("category", card.category);
  if (card.transactionType) params.set("transactionType", card.transactionType);
  // A city ad lands on `/?city=<slug>`; the form should open on that city too.
  if (city) params.set("city", city);
  return `/post?${params.toString()}`;
}
