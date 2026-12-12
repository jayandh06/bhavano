import type { ListingCategory, TransactionType } from "./index";
import type { AreaUnit } from "./areaUnit";
import { type MarketId } from "./market";
export interface FieldOption {
    value: string;
    label: string;
}
/** Section a field is grouped under in the posting/editing UI — each renders as its own
 * accordion with a header from `SECTION_LABELS`. Order of display follows `SECTION_ORDER`,
 * not declaration order in a category's field list. */
export type FieldSection = "basics" | "pricing" | "preferences" | "furnishing" | "amenities" | "roomDetails" | "spaceDetails" | "workspaceDetails" | "itemDetails" | "serviceDetails" | "plotDetails" | "schools";
export declare const SECTION_LABELS: Record<FieldSection, string>;
/** Fixed display order for sections — independent of the order fields are declared in a
 * category's array, so a field can be added anywhere without reshuffling its section's
 * position in the UI. */
export declare const SECTION_ORDER: FieldSection[];
/** The display order in a market. The US asks about a space (its area) before its price, because a US commercial rent is
 * worked out from the area. India's order is `SECTION_ORDER`. */
export declare function sectionOrderFor(marketId?: MarketId): FieldSection[];
export interface FieldDef {
    key: string;
    label: string;
    type: "text" | "number" | "select" | "multi-select" | "area";
    options?: FieldOption[];
    placeholder?: string;
    min?: number;
    /** Upper bound for a `number` field, checked by the BFF and the forms alike (a percentage). */
    max?: number;
    /** `number` only: accepts up to 2 decimal places instead of whole numbers only (a percentage
     * like 1.5). Such a field shouldn't set `maxDigits`, which counts the "." as a digit. */
    decimal?: boolean;
    /** `type: "area"` only — which units this field's number can be entered in. A single-entry
     * list (or omitted entirely) renders as a plain sqft number input, visually identical to every
     * other numeric field; more than one renders a unit dropdown alongside the number. Only Plot
     * and Commercial get more than `["sqft"]` — carpet/size areas for the other categories are
     * never measured in acres/cents/hectares in practice. The chosen unit is stored in a sibling
     * attribute key, `${key}Unit` (absent = "sqft", covering every pre-existing listing with no
     * backfill — see docs/plans/multiple-area-units-price-per-unit.md). */
    units?: AreaUnit[];
    /** `type: "text"` only — renders in a normal grid cell instead of spanning the full row.
     * Text fields default to full width (room for a website URL, an amenities list, etc.); set
     * this on short fields like plot dimensions ("30 x 40 ft") that read fine at half width and
     * pair naturally alongside the field before/after them. */
    compact?: boolean;
    /** `text` only: the longest answer the forms and the server accept. */
    maxLength?: number;
    /** `text` only: what the answer must look like, checked by the forms and the server (`schoolNameIssue`). */
    format?: "schoolName";
    /** A single emoji shown next to the label in both the posting form and the listing detail
     * page — set on amenity/furnishing fields, where a quick visual scan matters more than for a
     * plain count or select. Not required elsewhere. */
    /** Emoji. Still here because the app renders this field as text and has no SVG support —
     * see `iconName`, which the web app uses instead. */
    icon?: string;
    /** A key into the web app's outlined icon set. String, not a union: the icon set is a web
     * concern and this package must not depend on it. */
    iconName?: string;
    /** Caps a `number` field's input to this many digits — e.g. a bedroom/bathroom/appliance
     * count never needs more than 2 (max 99), unlike a currency amount or an area in sqft, which
     * are left unrestricted (`undefined`). Enforced by truncating keystrokes past the limit, not
     * just `<input max>`, since browsers don't stop someone typing a 3rd digit on their own. */
    maxDigits?: number;
    /** Render as a −/+ stepper rather than a bare number box. For small counts the buttons are
     * faster than a keyboard and they are visible on every device, unlike `<input type=number>`
     * spinners, which browsers show only on hover on desktop and not at all on a phone. */
    stepper?: boolean;
    /** A counter that stays empty until the poster sets it, where a pre-filled 0 would state something they never said. Every
     * required counter needs this: a pre-filled 0 passes the checks, so nobody is ever asked (ads went out with 0 bedrooms). */
    startsBlank?: boolean;
    /** Seeded into a new listing's attributes when its category is chosen. Only optional counts use this:
     * "how many balconies" starting at 0 is a fair answer and lets the stepper work from a number,
     * whereas a pre-filled price, area or required count would be a guess presented as fact. */
    defaultValue?: string;
    transactionTypes?: TransactionType[];
    section?: FieldSection;
    /** Field is only shown once `attributes[dependsOn.key] === dependsOn.value` — e.g. a
     * broker-fee amount only makes sense once "brokerage fee applicable" is answered "yes".
     * Chains are supported (A gates B gates C); `pruneHiddenAttributes` below keeps a
     * hidden link's stale value from leaking into a still-visible descendant. */
    dependsOn?: {
        key: string;
        value: string;
    };
    /** A second gate that only applies on the listed transaction types — e.g. the brokerage ₹
     * amount waits for "Fixed amount" on a sale, but on rent/lease (fixed amount only, no type
     * question) it follows "Has brokerage fee" alone. */
    alsoDependsOn?: {
        key: string;
        value: string;
        transactionTypes: TransactionType[];
    };
    /** Must be filled in before the listing can be posted/saved — enforced in both the
     * posting wizard/edit form (disables submit) and the BFF (`ListingsService`). */
    required?: boolean;
    /** `number` only: an amount in rupees, shown on the listing page as "₹50,000" (grouped the
     * Indian way) instead of the bare digits. A trailing "(₹)" in the label is dropped there, since
     * the value already carries the symbol. */
    rupees?: boolean;
    /** `number` only: a suffix for the value on the listing page ("ft", "kW", "%"). */
    unit?: string;
}
/** Single source of truth for whether a field should be shown, given the current transaction
 * type and in-progress attribute values — used by the posting wizard, the edit form, and the
 * listing detail page so all three agree on what's visible. */
export declare function fieldIsVisible(field: FieldDef, transactionType: TransactionType, attributes: Record<string, unknown>, marketId?: MarketId): boolean;
/** A stored attribute as the listing page prints it: the option's label for a select ("North-East"
 * rather than "north-east"), "Yes"/"No", money in the market's currency and grouping, a unit suffix.
 * Shared by the web and mobile detail pages so they cannot word the same value differently. */
export declare function formatFieldValue(field: FieldDef, value: unknown, marketId?: MarketId): string;
/** The label to show beside `formatFieldValue`'s output — a money field drops its "(₹)" or "($)". */
export declare function formatFieldLabel(field: FieldDef): string;
/** Groups an already-visibility-filtered field list into sections, ordered per
 * `SECTION_ORDER` (fields without a `section` land in a trailing "other" bucket). Generic so
 * it works over plain `FieldDef`s (the forms) or `{ section, ... }` display tuples (the
 * listing detail page). */
export declare function groupFieldsBySection<F extends {
    section?: FieldSection;
}>(fields: F[], marketId?: MarketId): {
    section: FieldSection | "other";
    label: string;
    fields: F[];
}[];
/** A labelled sub-group of fields inside one section of the post and edit forms. A key that a category doesn't have, or that is
 * hidden right now, is simply skipped, so one list serves every category that shares the section. */
export interface FieldGroupDef {
    id: string;
    label: string;
    keys: string[];
}
/** Sub-groups for the long sections, in display order. A `dependsOn` chain (a toggle and the amount it reveals) must stay inside
 * one group, so the follow-up field always sits next to the question that opened it. Sections not listed here, and any field a
 * section's list doesn't name, are handled by `groupSectionFields`: no field is ever dropped. See docs/plans/post-ad-simpler-form.md. */
export declare const SECTION_FIELD_GROUPS: Partial<Record<FieldSection, FieldGroupDef[]>>;
/** One sub-group of a section's fields as the forms draw it. `label` is null when the section has a single group, since a
 * heading that repeats the section's own heading adds nothing. */
export interface SectionFieldGroup<F> {
    id: string;
    label: string | null;
    fields: F[];
}
/** Splits one section's already-visible fields into `SECTION_FIELD_GROUPS`' sub-groups, in that list's order; empty groups are
 * dropped. Inside a group, fields follow the group's own key order (each list puts a question before its follow-up). A field the
 * list doesn't name goes into a trailing "More details" group, in category order, so a field added later can't vanish from the
 * form. When only one group is left it is returned unlabelled. */
export declare function groupSectionFields<F extends {
    key: string;
}>(section: FieldSection | "other", fields: F[], marketId?: MarketId): SectionFieldGroup<F>[];
/** Strips any attribute whose field is no longer visible (its `dependsOn` condition broke,
 * possibly several links back in a chain) — run after every attribute/transaction-type change
 * so a hidden field's stale value can't linger and reappear if a descendant field depends on
 * it. Iterates to a fixpoint since hiding one field can cascade to hide the next. */
export declare function pruneHiddenAttributes(category: ListingCategory, transactionType: TransactionType, attributes: Record<string, string | string[]>, marketId?: MarketId): Record<string, string | string[]>;
/**
 * Why a filled-in `number` / `area` value is invalid, or null. Shared by the BFF's
 * `assertValidAttributes` and `listingAttributesIssue` so the forms and the server word and draw
 * the line identically. Accepts the raw form string or the BFF's already-normalized number.
 */
export declare function numberFieldIssue(field: FieldDef, value: unknown): string | null;
/**
 * The first reason the BFF's `assertValidAttributes` would reject these attributes, in its own
 * words, or null. The post-ad forms use it to keep Preview disabled instead of letting the seller
 * reach Post ad and fail there ("Total floors in building must be a whole number of at least 1").
 * Only visible fields are checked; hidden ones are pruned before submit. `price` (the total, or
 * the monthly rent) adds the brokerage-against-price limits. Keep in step with
 * ListingsService.assertValidAttributes / assertConditionalFee / assertBrokerageFitsPrice.
 */
export declare function listingAttributesIssue(category: ListingCategory, transactionType: TransactionType, attributes: Record<string, string | string[]>, price?: number | null, marketId?: MarketId): string | null;
/** One problem with the attributes, and which field it belongs to (null for the brokerage-against-price check,
 * which is about the price rather than one field). */
export interface AttributeIssue {
    key: string | null;
    text: string;
}
/**
 * Every problem `listingAttributesIssue` would report, in the same order, instead of only the first. The first
 * entry's text is exactly what `listingAttributesIssue` returns. Lets the post forms say how many things are
 * left and jump to each one.
 */
export declare function listingAttributeIssues(category: ListingCategory, transactionType: TransactionType, attributes: Record<string, string | string[]>, price?: number | null, marketId?: MarketId): AttributeIssue[];
export interface ListingCompleteness {
    filled: number;
    total: number;
    /** Whole percent, 100 when there is nothing optional to add. */
    percent: number;
    /** Labels of the optional details still blank, in form order. */
    missing: string[];
}
/**
 * How many of the optional details a listing has filled in — what the posting forms show as "Add 3
 * more details". Required fields are not counted (the form already blocks on them), and neither
 * are the ones whose blank is not "unanswered": Yes/No switches (they read "No" until touched),
 * pre-filled counts, brokerage terms, the website and amenities/furnishing inventories. What is
 * left is the specifics a buyer actually filters and decides on.
 */
export declare function listingCompleteness(category: ListingCategory, transactionType: TransactionType, attributes: Record<string, string | string[]>, marketId?: MarketId): ListingCompleteness;
/** The attributes a freshly-chosen category starts with — the optional counts, at zero. Called instead
 * of resetting to an empty object so a stepper has a number to increment from and the form opens
 * with honest answers rather than blanks the poster has to fill in to say "none". Required counts
 * (bedrooms, bathrooms) start blank instead, so the form asks for them. */
export declare function defaultAttributesFor(category: ListingCategory, marketId?: MarketId): Record<string, string>;
/** A draft saved while required counters still started at "0" can hold one its seller never chose. Drops those, so the form
 * asks once; only for such old drafts, since in a newer one a 0 is the seller's own answer. */
export declare function withoutSeededZeros(category: ListingCategory, attributes: Record<string, string | string[]>, marketId?: MarketId): Record<string, string | string[]>;
export declare const BROKERAGE_FEE_FIXED = "fixed";
export declare const BROKERAGE_FEE_PERCENT = "percent";
/**
 * Brokerage in the shape the fields above expect. A sale payload from before the type question
 * (an old app build, or a listing stored before it) gets `brokerageFeeType` from whichever amount
 * it holds; rent/lease drops the type, since those are always a ₹ amount now.
 */
export declare function normalizeBrokerageAttributes(transactionType: TransactionType, attributes: Record<string, unknown>): Record<string, unknown>;
/**
 * Why the fixed brokerage amount is out of line with the listing's price, or null. Sits on top of the
 * fields' own min/max (which already hold the % to 0.25–5): a sale's fee is up to 5% of the price (and
 * in India at least ₹1,000), a rent/lease fee up to 2 months' rent. `price` is the listing's total —
 * the monthly rent for rent/lease — and a missing or zero price skips the ceiling. Shared by the forms
 * and the BFF. See docs/plans/residential-rent-buy-details.md and docs/plans/us-price-limits.md.
 */
export declare function brokerageFeeIssue(transactionType: TransactionType, price: number | null | undefined, attributes: Record<string, unknown>, marketId?: MarketId): string | null;
/**
 * A line shown under the brokerage amount while it is being typed: what a % comes to in money
 * ("≈ ₹1,30,000 of ₹65,00,000"), or the most a fixed amount may be. Null with no price to go on.
 */
export declare function brokerageFeeNote(transactionType: TransactionType, price: number | null | undefined, attributes: Record<string, unknown>, marketId?: MarketId): {
    key: string;
    text: string;
} | null;
/** Fills in `brokerageFeeType` for a sale payload from before the type question — picked from
 * whichever amount is present. Leaves the attributes untouched when the type is already set or
 * can't be told. */
export declare function inferBrokerageFeeType(attributes: Record<string, unknown>): Record<string, unknown>;
export declare const CATEGORY_FIELD_CONFIG: Record<ListingCategory, FieldDef[]>;
/**
 * Every amenity key any category declares, and the categories that declare each.
 *
 * Derived rather than listed: amenities are per property type — a flat's amenities are lift, gym,
 * pool, clubhouse; a PG's are an attached bathroom, AC, laundry; a coworking desk's are a meeting
 * room, printer, pantry; a plot has none — and the config is already the place that says so. The
 * filter row, the BFF's accepted values and the posting form therefore cannot disagree about which
 * amenity belongs to which asset.
 */
export declare const AMENITY_KEYS: string[];
/** The amenity fields of one category, in the order the config declares them — empty for the
 * categories that have none (plot, commercial, furniture, interiors, storage). */
export declare function amenityFieldsFor(category: ListingCategory, marketId?: MarketId): FieldDef[];
/** What a listing page's amenity badge says: the amenity's name, or "Private pool" / "Community pool" where the pool's type
 * was given. */
export declare function amenityBadgeLabel(field: {
    key: string;
    label: string;
}, attributes: Record<string, unknown>): string;
/** The fields of one market: what a form or a listing page shows and what its checks say. India gets
 * `CATEGORY_FIELD_CONFIG` itself; the US gets its own list (`US_CATEGORY_FIELDS`), and for a category without one the
 * shared list worded in dollars. Which fields a market offers is still decided by `fieldIsVisible`. */
export declare function categoryFieldsFor(category: ListingCategory, marketId?: MarketId): FieldDef[];
