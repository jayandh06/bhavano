"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AMENITY_KEYS = exports.CATEGORY_FIELD_CONFIG = exports.BROKERAGE_FEE_PERCENT = exports.BROKERAGE_FEE_FIXED = exports.SECTION_FIELD_GROUPS = exports.SECTION_ORDER = exports.SECTION_LABELS = void 0;
exports.sectionOrderFor = sectionOrderFor;
exports.fieldIsVisible = fieldIsVisible;
exports.formatFieldValue = formatFieldValue;
exports.formatFieldLabel = formatFieldLabel;
exports.groupFieldsBySection = groupFieldsBySection;
exports.groupSectionFields = groupSectionFields;
exports.pruneHiddenAttributes = pruneHiddenAttributes;
exports.numberFieldIssue = numberFieldIssue;
exports.listingAttributesIssue = listingAttributesIssue;
exports.listingAttributeIssues = listingAttributeIssues;
exports.listingCompleteness = listingCompleteness;
exports.defaultAttributesFor = defaultAttributesFor;
exports.withoutSeededZeros = withoutSeededZeros;
exports.normalizeBrokerageAttributes = normalizeBrokerageAttributes;
exports.brokerageFeeIssue = brokerageFeeIssue;
exports.brokerageFeeNote = brokerageFeeNote;
exports.inferBrokerageFeeType = inferBrokerageFeeType;
exports.amenityFieldsFor = amenityFieldsFor;
exports.amenityBadgeLabel = amenityBadgeLabel;
exports.categoryFieldsFor = categoryFieldsFor;
const market_1 = require("./market");
const usCategoryFields_1 = require("./usCategoryFields");
const assignedSchools_1 = require("./assignedSchools");
exports.SECTION_LABELS = {
    basics: "Property details",
    pricing: "Pricing & fees",
    preferences: "Tenant preferences",
    furnishing: "Furnishing details",
    amenities: "Amenities",
    roomDetails: "Room details",
    spaceDetails: "Space details",
    workspaceDetails: "Workspace details",
    itemDetails: "Item details",
    serviceDetails: "Service details",
    plotDetails: "Plot details",
    schools: "Assigned schools (optional)",
};
/** Fixed display order for sections — independent of the order fields are declared in a
 * category's array, so a field can be added anywhere without reshuffling its section's
 * position in the UI. */
exports.SECTION_ORDER = [
    // "plotDetails" ahead of "pricing" is deliberate and only affects Plot (no other category has
    // a "plotDetails" field) — Plot's price-per-unit toggle reads the area unit chosen here, so the
    // seller needs to reach this section before the toggle's "Price per <unit>" label means anything.
    "plotDetails",
    "pricing",
    "basics",
    "schools",
    "roomDetails",
    "spaceDetails",
    "workspaceDetails",
    "itemDetails",
    "serviceDetails",
    "preferences",
    "furnishing",
    "amenities",
];
/** The display order in a market. The US asks about a space (its area) before its price, because a US commercial rent is
 * worked out from the area. India's order is `SECTION_ORDER`. */
function sectionOrderFor(marketId = "in") {
    if (marketId !== "us")
        return exports.SECTION_ORDER;
    const rest = exports.SECTION_ORDER.filter((section) => section !== "spaceDetails");
    const at = rest.indexOf("pricing");
    return [...rest.slice(0, at), "spaceDetails", ...rest.slice(at)];
}
/** `dependsOn` against a stored value: a single-select compares for equality, a multi-select
 * (stored as an array) matches when it contains the value — a PG's "Single room rent" shows once
 * "Single" is among the sharing types ticked. */
function gateMatches(stored, expected) {
    return Array.isArray(stored) ? stored.includes(expected) : stored === expected;
}
/** Single source of truth for whether a field should be shown, given the current transaction
 * type and in-progress attribute values — used by the posting wizard, the edit form, and the
 * listing detail page so all three agree on what's visible. */
function fieldIsVisible(field, transactionType, attributes, marketId) {
    return ((!marketId || (0, market_1.isMarketField)(marketId, field.key)) &&
        (!field.transactionTypes ||
            field.transactionTypes.includes(transactionType)) &&
        (!field.dependsOn ||
            gateMatches(attributes[field.dependsOn.key], field.dependsOn.value)) &&
        (!field.alsoDependsOn ||
            !field.alsoDependsOn.transactionTypes.includes(transactionType) ||
            gateMatches(attributes[field.alsoDependsOn.key], field.alsoDependsOn.value)));
}
/** A stored attribute as the listing page prints it: the option's label for a select ("North-East"
 * rather than "north-east"), "Yes"/"No", money in the market's currency and grouping, a unit suffix.
 * Shared by the web and mobile detail pages so they cannot word the same value differently. */
function formatFieldValue(field, value, marketId = "in") {
    const labelOf = (item) => field.options?.find((option) => option.value === item)?.label ?? String(item);
    if (Array.isArray(value))
        return value.map(labelOf).join(", ");
    if (value === "yes")
        return "Yes";
    if (value === "no")
        return "No";
    if (field.type === "select")
        return labelOf(value);
    if (field.type === "number" && field.rupees && Number.isFinite(Number(value))) {
        return (0, market_1.formatMoney)(marketId, Number(value));
    }
    if (field.type === "number" && field.unit && value !== "" && value !== undefined)
        return `${value} ${field.unit}`;
    return String(value);
}
/** The label to show beside `formatFieldValue`'s output — a money field drops its "(₹)" or "($)". */
function formatFieldLabel(field) {
    return field.rupees ? field.label.replace(/\s*\((?:₹|\$)\)/, "") : field.label;
}
/** Groups an already-visibility-filtered field list into sections, ordered per
 * `SECTION_ORDER` (fields without a `section` land in a trailing "other" bucket). Generic so
 * it works over plain `FieldDef`s (the forms) or `{ section, ... }` display tuples (the
 * listing detail page). */
function groupFieldsBySection(fields, marketId = "in") {
    const buckets = new Map();
    for (const field of fields) {
        const section = field.section ?? "other";
        const bucket = buckets.get(section);
        if (bucket)
            bucket.push(field);
        else
            buckets.set(section, [field]);
    }
    const ordered = [...sectionOrderFor(marketId), "other"];
    return ordered
        .filter((section) => buckets.has(section))
        .map((section) => ({
        section,
        label: section === "other" ? "Other details" : ((marketId === "us" ? US_SECTION_LABELS[section] : undefined) ?? exports.SECTION_LABELS[section]),
        fields: buckets.get(section),
    }));
}
/** Sub-groups for the long sections, in display order. A `dependsOn` chain (a toggle and the amount it reveals) must stay inside
 * one group, so the follow-up field always sits next to the question that opened it. Sections not listed here, and any field a
 * section's list doesn't name, are handled by `groupSectionFields`: no field is ever dropped. See docs/plans/post-ad-simpler-form.md. */
exports.SECTION_FIELD_GROUPS = {
    pricing: [
        {
            id: "fees",
            label: "Fees & deposit",
            keys: [
                "priceNegotiable",
                "securityDeposit",
                "maintenanceFeeApplicable",
                "monthlyMaintenanceFee",
                "applicationFee",
                "hoaFee",
                "propertyTaxYearly",
                "yearlyGrossRent",
                "rentEscalationPercent",
                "dayPassPrice",
                "singleSharingRent",
                "doubleSharingRent",
                "tripleSharingRent",
                "dormitorySharingRent",
            ],
        },
        {
            id: "postedBy",
            label: "Posted by & brokerage",
            keys: ["fromBroker", "brokerageFeeApplicable", "brokerageFeeType", "brokerageFee", "brokerageCommissionPercent"],
        },
    ],
    basics: [
        { id: "rooms", label: "Rooms", keys: ["bedrooms", "bathrooms", "halfBathrooms", "balconyCount"] },
        { id: "size", label: "Size & floor", keys: ["unitCount", "occupiedUnits", "carpetAreaSqft", "plotAreaSqft", "lotSizeAcres", "yearBuilt", "floor", "totalFloors", "entranceFacing"] },
        { id: "parking", label: "Parking", keys: ["openParkingCount", "closedParkingCount", "parkingType", "parkingSpaces"] },
        { id: "furnishing", label: "Furnishing & utilities", keys: ["furnished", "laundry", "heating", "cooling", "utilitiesIncluded", "waterSource", "gasPipeline"] },
        { id: "society", label: "Society & outdoor space", keys: ["societyName", "gatedCommunity", "privateGarden", "privateTerrace"] },
        { id: "manufactured", label: "Home and land", keys: ["homeWidth", "lotOwnership", "lotRent"] },
        { id: "availability", label: "Availability", keys: ["availableFrom", "leaseTerm", "lockInPeriod", "petPolicy", "newConstruction", "possessionStatus", "propertyAge"] },
        { id: "legal", label: "Ownership & legal", keys: ["ownership", "loanAvailable", "reraRegistered", "reraNumber"] },
    ],
    roomDetails: [
        // roomType and bathroom are the US room-for-rent fields (docs/plans/us-categories-condo-townhouse-room.md); PG has neither, so its grouping is unchanged.
        { id: "rooms", label: "Rooms & occupants", keys: ["sharingType", "gender", "roomsAvailable", "roomType", "bathroom"] },
        { id: "utilities", label: "Utilities", keys: ["utilitiesIncluded"] },
        { id: "food", label: "Food", keys: ["meals", "foodType", "mealTimings"] },
        { id: "rules", label: "House rules & availability", keys: ["petsAllowed", "gateTimings", "visitorsAllowed", "noticePeriod", "availableFrom"] },
        { id: "contact", label: "Website", keys: ["website"] },
    ],
    workspaceDetails: [
        { id: "seats", label: "Seats", keys: ["seatType", "totalSeats", "hotDeskCount", "dedicatedDeskCount", "privateCabinCount"] },
        { id: "timings", label: "Timings & availability", keys: ["accessHours", "operatingDays", "availableFrom"] },
        { id: "more", label: "Amenities & website", keys: ["amenities", "website"] },
    ],
    spaceDetails: [
        { id: "space", label: "Space", keys: ["sqft", "sizeSqft", "purpose", "storageType", "floor", "furnished", "yearBuilt", "ceilingHeightFt"] },
        {
            id: "facilities",
            label: "Facilities & access",
            keys: [
                "washroomCount",
                "carParkingCount",
                "workstationCapacity",
                "powerLoadKw",
                "lift",
                "pantry",
                "fireNoc",
                "accessHours",
                "vehicleAccess",
                "driveUp",
                "loadingDock",
                "securityGuard",
                "climateControlled",
            ],
        },
        { id: "availability", label: "Availability", keys: ["availableFrom", "leaseTerm", "lockInPeriod", "possessionStatus", "propertyAge"] },
        { id: "legal", label: "Ownership & legal", keys: ["ownership", "reraRegistered", "reraNumber"] },
        { id: "contact", label: "Website", keys: ["website"] },
    ],
    plotDetails: [
        { id: "plot", label: "Plot", keys: ["plotAreaSqft", "plotDimensions", "facing", "plotType", "utilitiesAvailable", "roadAccess", "roadWidthFt", "cornerPlot"] },
        { id: "approvals", label: "Boundary & approvals", keys: ["boundaryWall", "gatedLayout", "approvedBy", "titleDocuments"] },
        { id: "legal", label: "Ownership & legal", keys: ["ownership", "reraRegistered", "reraNumber"] },
    ],
};
/** Group headings the US words differently: it has no housing societies and asks no brokerage fee. */
const US_GROUP_LABELS = { society: "Community", postedBy: "Posted by", plot: "Land" };
/** Section headings the US words differently. */
const US_SECTION_LABELS = { plotDetails: "Land details" };
/** Splits one section's already-visible fields into `SECTION_FIELD_GROUPS`' sub-groups, in that list's order; empty groups are
 * dropped. Inside a group, fields follow the group's own key order (each list puts a question before its follow-up). A field the
 * list doesn't name goes into a trailing "More details" group, in category order, so a field added later can't vanish from the
 * form. When only one group is left it is returned unlabelled. */
function groupSectionFields(section, fields, marketId = "in") {
    const defs = section === "other" ? undefined : exports.SECTION_FIELD_GROUPS[section];
    if (!defs)
        return fields.length > 0 ? [{ id: "all", label: null, fields }] : [];
    const groupOf = new Map();
    for (const def of defs)
        for (const key of def.keys)
            if (!groupOf.has(key))
                groupOf.set(key, def.id);
    const groups = defs.map((def) => ({
        id: def.id,
        label: (marketId === "us" ? US_GROUP_LABELS[def.id] : undefined) ?? def.label,
        fields: [],
    }));
    const more = { id: "more-details", label: "More details", fields: [] };
    for (const field of fields) {
        const id = groupOf.get(field.key);
        const target = id ? groups.find((group) => group.id === id) : undefined;
        (target ?? more).fields.push(field);
    }
    defs.forEach((def, i) => groups[i].fields.sort((a, b) => def.keys.indexOf(a.key) - def.keys.indexOf(b.key)));
    const result = [...groups, more].filter((group) => group.fields.length > 0);
    return result.length === 1 ? [{ ...result[0], label: null }] : result;
}
/** Strips any attribute whose field is no longer visible (its `dependsOn` condition broke,
 * possibly several links back in a chain) — run after every attribute/transaction-type change
 * so a hidden field's stale value can't linger and reappear if a descendant field depends on
 * it. Iterates to a fixpoint since hiding one field can cascade to hide the next. */
function pruneHiddenAttributes(category, transactionType, attributes, marketId) {
    const next = { ...attributes };
    const fields = categoryFieldsFor(category, marketId);
    let removedAny = true;
    while (removedAny) {
        removedAny = false;
        for (const field of fields) {
            if (field.key in next &&
                !fieldIsVisible(field, transactionType, next, marketId)) {
                delete next[field.key];
                // `type: "area"` fields carry a second, sibling attribute key for the chosen unit —
                // see FieldDef.units's own doc comment. No area field is conditional today, but a
                // future one that hides its number must not leave its unit behind as an orphan.
                if (field.type === "area")
                    delete next[`${field.key}Unit`];
                removedAny = true;
            }
        }
    }
    if (marketId)
        for (const key of market_1.MARKETS[marketId].hiddenFieldKeys)
            delete next[key];
    return next;
}
/**
 * Why a filled-in `number` / `area` value is invalid, or null. Shared by the BFF's
 * `assertValidAttributes` and `listingAttributesIssue` so the forms and the server word and draw
 * the line identically. Accepts the raw form string or the BFF's already-normalized number.
 */
function numberFieldIssue(field, value) {
    const text = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
    const numberValue = text === "" ? NaN : Number(text);
    const min = field.min ?? 0;
    // Unlike a plain `number` field, an area's value isn't required to be a whole number — 2.5
    // acres is a completely ordinary answer, unlike "2.5 bedrooms".
    if (field.type === "area") {
        return Number.isFinite(numberValue) && numberValue >= min
            ? null
            : `${field.label} must be a number of at least ${min}`;
    }
    const inRange = Number.isFinite(numberValue) && numberValue >= min && (field.max === undefined || numberValue <= field.max);
    if (field.decimal) {
        return inRange && /^\d+(\.\d{1,2})?$/.test(text)
            ? null
            : field.max === undefined
                ? `${field.label} must be a number of at least ${min}, up to 2 decimal places`
                : `${field.label} must be between ${min} and ${field.max}, up to 2 decimal places`;
    }
    return inRange && Number.isInteger(numberValue)
        ? null
        : field.max === undefined
            ? `${field.label} must be a whole number of at least ${min}`
            : `${field.label} must be a whole number from ${min} to ${field.max}`;
}
const CONDITIONAL_FEE_KEYS = ["maintenanceFeeApplicable"];
/**
 * The first reason the BFF's `assertValidAttributes` would reject these attributes, in its own
 * words, or null. The post-ad forms use it to keep Preview disabled instead of letting the seller
 * reach Post ad and fail there ("Total floors in building must be a whole number of at least 1").
 * Only visible fields are checked; hidden ones are pruned before submit. `price` (the total, or
 * the monthly rent) adds the brokerage-against-price limits. Keep in step with
 * ListingsService.assertValidAttributes / assertConditionalFee / assertBrokerageFitsPrice.
 */
function listingAttributesIssue(category, transactionType, attributes, price, marketId) {
    return listingAttributeIssues(category, transactionType, attributes, price, marketId)[0]?.text ?? null;
}
/**
 * Every problem `listingAttributesIssue` would report, in the same order, instead of only the first. The first
 * entry's text is exactly what `listingAttributesIssue` returns. Lets the post forms say how many things are
 * left and jump to each one.
 */
function listingAttributeIssues(category, transactionType, attributes, price, marketId) {
    const issues = [];
    const fields = categoryFieldsFor(category, marketId);
    for (const field of fields) {
        if (!fieldIsVisible(field, transactionType, attributes, marketId))
            continue;
        const value = attributes[field.key];
        if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) {
            if (field.required)
                issues.push({ key: field.key, text: `${field.label} is required` });
            continue;
        }
        if (field.type === "number" || field.type === "area") {
            const issue = numberFieldIssue(field, value);
            if (issue)
                issues.push({ key: field.key, text: issue });
        }
        else if (field.format === "schoolName") {
            const issue = (0, assignedSchools_1.schoolNameIssue)(field.label, value);
            if (issue)
                issues.push({ key: field.key, text: issue });
        }
        else if (field.type === "select" || field.type === "multi-select") {
            const allowed = new Set(field.options?.map((option) => option.value));
            const picked = Array.isArray(value) ? value : [value];
            if (picked.some((item) => !allowed.has(item)))
                issues.push({ key: field.key, text: `Pick ${field.label} again` });
        }
    }
    for (const applicableKey of CONDITIONAL_FEE_KEYS) {
        if (attributes[applicableKey] !== "yes")
            continue;
        const amountField = fields.find((field) => field.dependsOn?.key === applicableKey &&
            field.dependsOn.value === "yes" &&
            (!field.transactionTypes || field.transactionTypes.includes(transactionType)));
        if (!amountField)
            continue;
        const amount = attributes[amountField.key];
        if (typeof amount !== "string" || amount.trim() === "")
            issues.push({ key: amountField.key, text: `${amountField.label} is required` });
    }
    const brokerage = brokerageFeeIssue(transactionType, price, attributes, marketId);
    if (brokerage)
        issues.push({ key: null, text: brokerage });
    return issues;
}
/**
 * How many of the optional details a listing has filled in — what the posting forms show as "Add 3
 * more details". Required fields are not counted (the form already blocks on them), and neither
 * are the ones whose blank is not "unanswered": Yes/No switches (they read "No" until touched),
 * pre-filled counts, brokerage terms, the website and amenities/furnishing inventories. What is
 * left is the specifics a buyer actually filters and decides on.
 */
function listingCompleteness(category, transactionType, attributes, marketId) {
    const counted = categoryFieldsFor(category, marketId).filter((field) => {
        if (field.required || field.defaultValue !== undefined)
            return false;
        if (!fieldIsVisible(field, transactionType, attributes, marketId))
            return false;
        if (field.section === "amenities" || field.section === "furnishing")
            return false;
        // Never nudged for: the school questions are entirely the poster's choice.
        if (field.section === "schools")
            return false;
        if (field.key === "website" || field.key === "fromBroker" || field.key.startsWith("brokerage"))
            return false;
        const yesNo = field.type === "select" && field.options?.length === 2 && field.options.every((o) => o.value === "yes" || o.value === "no");
        return !yesNo;
    });
    const missing = counted.filter((field) => !isFilled(attributes[field.key])).map((field) => field.label.replace(/\s*\(optional\)/i, ""));
    const filled = counted.length - missing.length;
    return {
        filled,
        total: counted.length,
        percent: counted.length === 0 ? 100 : Math.round((filled / counted.length) * 100),
        missing,
    };
}
/** The attributes a freshly-chosen category starts with — the optional counts, at zero. Called instead
 * of resetting to an empty object so a stepper has a number to increment from and the form opens
 * with honest answers rather than blanks the poster has to fill in to say "none". Required counts
 * (bedrooms, bathrooms) start blank instead, so the form asks for them. */
function defaultAttributesFor(category, marketId = "in") {
    const out = {};
    for (const field of categoryFieldsFor(category, marketId)) {
        if (field.defaultValue !== undefined)
            out[field.key] = field.defaultValue;
    }
    return out;
}
/** A draft saved while required counters still started at "0" can hold one its seller never chose. Drops those, so the form
 * asks once; only for such old drafts, since in a newer one a 0 is the seller's own answer. */
function withoutSeededZeros(category, attributes, marketId = "in") {
    const out = { ...attributes };
    for (const field of categoryFieldsFor(category, marketId)) {
        if (field.required && field.startsBlank && out[field.key] === "0")
            delete out[field.key];
    }
    return out;
}
/** Floor picker for house / apartment / villa — keep labels human ("2nd") and values stable
 * (`"2"`) for filters and detail display. Caps at 50; taller towers use Top. */
function floorOrdinalLabel(n) {
    const mod100 = n % 100;
    const mod10 = n % 10;
    const suffix = mod100 >= 11 && mod100 <= 13 ? "th" : mod10 === 1 ? "st" : mod10 === 2 ? "nd" : mod10 === 3 ? "rd" : "th";
    return `${n}${suffix}`;
}
const RESIDENTIAL_FLOOR_OPTIONS = [
    { value: "basement", label: "Basement" },
    { value: "ground", label: "Ground" },
    ...Array.from({ length: 50 }, (_, i) => {
        const n = i + 1;
        return { value: String(n), label: floorOrdinalLabel(n) };
    }),
    { value: "top", label: "Top floor" },
];
exports.BROKERAGE_FEE_FIXED = "fixed";
exports.BROKERAGE_FEE_PERCENT = "percent";
const BROKERAGE_SELL_MAX_PERCENT = 5;
const BROKERAGE_SELL_MIN_RUPEES = 1_000;
const BROKERAGE_RENT_MAX_MONTHS = 2;
const BROKERAGE_RENT_MIN_RUPEES = 500;
/**
 * The brokerage block every broker-capable category (residential, plot, commercial) shares, after
 * its own `fromBroker` field. On a sale the broker picks how the fee is quoted before entering it
 * — a flat ₹ amount or a % of the sale price — and each quoting style keeps its own key, so
 * neither the BFF nor the detail page has to guess whether a stored number means ₹ or %. Rent and
 * lease brokerage is quoted in months of rent, never as a %, so there it is a ₹ amount with no
 * type question. The ranges that depend on the listing's price live in `brokerageFeeIssue`.
 * Sale listings stored before `brokerageFeeType` existed get it inferred from whichever amount
 * they hold (`normalizeBrokerageAttributes`).
 */
const BROKERAGE_FIELDS = [
    {
        key: "brokerageFeeApplicable",
        label: "Has brokerage fee",
        type: "select",
        section: "pricing",
        dependsOn: { key: "fromBroker", value: "yes" },
        options: [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
        ],
    },
    {
        key: "brokerageFeeType",
        label: "Brokerage fee type",
        type: "select",
        section: "pricing",
        transactionTypes: ["sell"],
        dependsOn: { key: "brokerageFeeApplicable", value: "yes" },
        options: [
            { value: exports.BROKERAGE_FEE_FIXED, label: "Fixed amount" },
            { value: exports.BROKERAGE_FEE_PERCENT, label: "% of sale price" },
        ],
        required: true,
    },
    {
        key: "brokerageFee",
        label: "Brokerage Fee (₹)",
        type: "number",
        min: BROKERAGE_RENT_MIN_RUPEES,
        maxDigits: 9,
        rupees: true,
        section: "pricing",
        dependsOn: { key: "brokerageFeeApplicable", value: "yes" },
        alsoDependsOn: { key: "brokerageFeeType", value: exports.BROKERAGE_FEE_FIXED, transactionTypes: ["sell"] },
        required: true,
    },
    {
        key: "brokerageCommissionPercent",
        label: "Brokerage Fee (%)",
        type: "number",
        decimal: true,
        min: 0.25,
        max: BROKERAGE_SELL_MAX_PERCENT,
        section: "pricing",
        transactionTypes: ["sell"],
        dependsOn: { key: "brokerageFeeType", value: exports.BROKERAGE_FEE_PERCENT },
        required: true,
    },
];
/**
 * Brokerage in the shape the fields above expect. A sale payload from before the type question
 * (an old app build, or a listing stored before it) gets `brokerageFeeType` from whichever amount
 * it holds; rent/lease drops the type, since those are always a ₹ amount now.
 */
function normalizeBrokerageAttributes(transactionType, attributes) {
    if (transactionType === "sell")
        return inferBrokerageFeeType(attributes);
    if (!("brokerageFeeType" in attributes))
        return attributes;
    const rest = { ...attributes };
    delete rest.brokerageFeeType;
    return rest;
}
/** The most a fixed brokerage may be, in whole currency units: 5% of the sale price, or 2 months of rent. */
function brokerageFeeCap(transactionType, price) {
    return transactionType === "sell"
        ? { amount: Math.floor((price * BROKERAGE_SELL_MAX_PERCENT) / 100), basis: `${BROKERAGE_SELL_MAX_PERCENT}% of the price` }
        : { amount: price * BROKERAGE_RENT_MAX_MONTHS, basis: `${BROKERAGE_RENT_MAX_MONTHS} months' rent` };
}
function brokerageUsesFixedAmount(transactionType, attributes) {
    return transactionType !== "sell" || attributes.brokerageFeeType === exports.BROKERAGE_FEE_FIXED;
}
/**
 * Why the fixed brokerage amount is out of line with the listing's price, or null. Sits on top of the
 * fields' own min/max (which already hold the % to 0.25–5): a sale's fee is up to 5% of the price (and
 * in India at least ₹1,000), a rent/lease fee up to 2 months' rent. `price` is the listing's total —
 * the monthly rent for rent/lease — and a missing or zero price skips the ceiling. Shared by the forms
 * and the BFF. See docs/plans/residential-rent-buy-details.md and docs/plans/us-price-limits.md.
 */
function brokerageFeeIssue(transactionType, price, attributes, marketId = "in") {
    if (attributes.brokerageFeeApplicable !== "yes" || !brokerageUsesFixedAmount(transactionType, attributes)) {
        return null;
    }
    if (!isFilled(attributes.brokerageFee))
        return null;
    const fee = Number(attributes.brokerageFee);
    if (!Number.isFinite(fee))
        return null;
    const label = `Brokerage Fee (${market_1.MARKETS[marketId].currencySymbol})`;
    // The ₹1,000 floor is an India figure; elsewhere the field's own minimum (above zero) is the only one.
    if (marketId === "in" && transactionType === "sell" && fee < BROKERAGE_SELL_MIN_RUPEES) {
        return `${label} must be at least ${(0, market_1.formatMoney)(marketId, BROKERAGE_SELL_MIN_RUPEES)} on a sale`;
    }
    if (!price || price <= 0)
        return null;
    const cap = brokerageFeeCap(transactionType, price);
    return fee > cap.amount ? `${label} can be at most ${(0, market_1.formatMoney)(marketId, cap.amount)} (${cap.basis})` : null;
}
/**
 * A line shown under the brokerage amount while it is being typed: what a % comes to in money
 * ("≈ ₹1,30,000 of ₹65,00,000"), or the most a fixed amount may be. Null with no price to go on.
 */
function brokerageFeeNote(transactionType, price, attributes, marketId = "in") {
    if (attributes.brokerageFeeApplicable !== "yes" || !price || price <= 0)
        return null;
    if (brokerageUsesFixedAmount(transactionType, attributes)) {
        const cap = brokerageFeeCap(transactionType, price);
        return { key: "brokerageFee", text: `Up to ${(0, market_1.formatMoney)(marketId, cap.amount)} (${cap.basis})` };
    }
    if (attributes.brokerageFeeType !== exports.BROKERAGE_FEE_PERCENT)
        return null;
    const percent = Number(attributes.brokerageCommissionPercent);
    if (!isFilled(attributes.brokerageCommissionPercent) || !Number.isFinite(percent))
        return null;
    return {
        key: "brokerageCommissionPercent",
        text: `≈ ${(0, market_1.formatMoney)(marketId, (price * percent) / 100)} of ${(0, market_1.formatMoney)(marketId, price)}`,
    };
}
/** Fills in `brokerageFeeType` for a sale payload from before the type question — picked from
 * whichever amount is present. Leaves the attributes untouched when the type is already set or
 * can't be told. */
function inferBrokerageFeeType(attributes) {
    if (attributes.brokerageFeeApplicable !== "yes" || isFilled(attributes.brokerageFeeType)) {
        return attributes;
    }
    if (isFilled(attributes.brokerageFee)) {
        return { ...attributes, brokerageFeeType: exports.BROKERAGE_FEE_FIXED };
    }
    if (isFilled(attributes.brokerageCommissionPercent)) {
        return { ...attributes, brokerageFeeType: exports.BROKERAGE_FEE_PERCENT };
    }
    return attributes;
}
function isFilled(value) {
    if (value === undefined || value === null)
        return false;
    if (Array.isArray(value))
        return value.length > 0;
    return String(value).trim() !== "";
}
const YES_NO_OPTIONS = [
    { value: "yes", label: "Yes" },
    { value: "no", label: "No" },
];
const yesNoField = (key, label, section, extra = {}) => ({
    key,
    label,
    type: "select",
    section,
    options: YES_NO_OPTIONS,
    ...extra,
});
/**
 * What a tenant asks first, shared by every rent/lease-capable category. All optional: listings
 * posted before these existed carry none, and a seller who doesn't know a lock-in shouldn't be
 * stopped from posting. `availableFrom` is bucketed rather than a date so the answer doesn't go
 * stale on a listing that stays up for weeks. See docs/plans/category-attributes-by-transaction-type.md.
 */
const AVAILABLE_FROM_OPTIONS = [
    { value: "immediately", label: "Immediately" },
    { value: "within-15-days", label: "Within 15 days" },
    { value: "within-30-days", label: "Within 30 days" },
    { value: "after-30-days", label: "After 30 days" },
];
const LOCK_IN_OPTIONS = [
    { value: "none", label: "No lock-in" },
    { value: "3", label: "3 months" },
    { value: "6", label: "6 months" },
    { value: "11", label: "11 months" },
    { value: "12", label: "12 months" },
    { value: "24", label: "24+ months" },
];
function rentalTermsFields(section, options = {}) {
    const transactionTypes = options.transactionTypes ?? ["rent", "lease"];
    return [
        {
            key: "securityDeposit",
            label: "Security deposit (₹)",
            type: "number",
            min: 0,
            maxDigits: 9,
            rupees: true,
            section: "pricing",
            transactionTypes,
        },
        {
            key: "availableFrom",
            label: "Available from",
            type: "select",
            section,
            transactionTypes,
            options: AVAILABLE_FROM_OPTIONS,
        },
        ...(options.lockIn
            ? [
                {
                    key: "lockInPeriod",
                    label: "Lock-in period",
                    type: "select",
                    section,
                    transactionTypes,
                    options: LOCK_IN_OPTIONS,
                },
            ]
            : []),
    ];
}
/** What a buyer asks first on a sale of built property (residential and commercial). */
function saleTermsFields(section) {
    return [
        {
            key: "possessionStatus",
            label: "Possession status",
            type: "select",
            section,
            transactionTypes: ["sell"],
            options: [
                { value: "ready", label: "Ready to move" },
                { value: "under-construction", label: "Under construction" },
            ],
        },
        {
            key: "propertyAge",
            label: "Property age",
            type: "select",
            section,
            transactionTypes: ["sell"],
            options: [
                { value: "new", label: "New / under 1 year" },
                { value: "1-5", label: "1–5 years" },
                { value: "5-10", label: "5–10 years" },
                { value: "10+", label: "Over 10 years" },
            ],
        },
        ownershipField(section),
    ];
}
function ownershipField(section) {
    return {
        key: "ownership",
        label: "Ownership",
        type: "select",
        section,
        transactionTypes: ["sell"],
        options: [
            { value: "freehold", label: "Freehold" },
            { value: "leasehold", label: "Leasehold" },
            { value: "co-operative-society", label: "Co-operative society" },
            { value: "power-of-attorney", label: "Power of attorney" },
        ],
    };
}
/** RERA on the listing itself — the poster's profile already carries a verified number, but a
 * buyer looking at one sale ad needs to see whether *this* project is registered. */
function reraFields(section) {
    return [
        yesNoField("reraRegistered", "RERA registered", section, { transactionTypes: ["sell"] }),
        {
            key: "reraNumber",
            label: "RERA number",
            type: "text",
            compact: true,
            section,
            transactionTypes: ["sell"],
            dependsOn: { key: "reraRegistered", value: "yes" },
            placeholder: "e.g. PRM/KA/RERA/1251/…",
        },
    ];
}
const RESIDENTIAL_FIELDS = [
    {
        key: "bedrooms",
        label: "Bedrooms",
        type: "number",
        required: true,
        maxDigits: 2,
        stepper: true,
        startsBlank: true,
        placeholder: "0 for studio",
        section: "basics",
    },
    {
        key: "bathrooms",
        label: "Bathrooms",
        type: "number",
        required: true,
        maxDigits: 2,
        stepper: true,
        startsBlank: true,
        section: "basics",
    },
    {
        // Structured (not free text like commercial `floor`) so browse filters can match later.
        // Required since 30 Sept; listings posted before then may omit it, and are asked for it on
        // their next edit. Sell/rent/lease all share this; no transactionTypes gate. Values:
        // basement / ground / 1…50 / top.
        key: "floor",
        label: "Floor",
        type: "select",
        section: "basics",
        options: RESIDENTIAL_FLOOR_OPTIONS,
        required: true,
    },
    {
        // Required alongside `floor` (30 Sept). No defaultValue: 1 would be a guess for a flat.
        key: "totalFloors",
        label: "Total floors in building",
        type: "number",
        min: 1,
        maxDigits: 2,
        stepper: true,
        section: "basics",
        required: true,
    },
    {
        key: "carpetAreaSqft",
        label: "Carpet area (sqft)",
        type: "number",
        maxDigits: 5,
        min: 1,
        required: true,
        section: "basics",
    },
    {
        key: "furnished",
        label: "Furnishing",
        type: "select",
        section: "basics",
        required: true,
        options: [
            { value: "unfurnished", label: "Unfurnished" },
            { value: "semi", label: "Semi-furnished" },
            { value: "furnished", label: "Furnished" },
        ],
    },
    {
        key: "balconyCount",
        label: "Balcony count",
        type: "number",
        min: 0,
        maxDigits: 2,
        stepper: true,
        defaultValue: "0",
        section: "basics",
    },
    {
        key: "openParkingCount",
        label: "Open parking",
        type: "number",
        min: 0,
        maxDigits: 2,
        stepper: true,
        defaultValue: "0",
        section: "basics",
    },
    {
        key: "closedParkingCount",
        label: "Closed parking",
        type: "number",
        min: 0,
        maxDigits: 2,
        stepper: true,
        defaultValue: "0",
        section: "basics",
    },
    {
        key: "entranceFacing",
        label: "Entrance facing",
        type: "select",
        section: "basics",
        required: true,
        options: [
            { value: "north", label: "North" },
            { value: "south", label: "South" },
            { value: "east", label: "East" },
            { value: "west", label: "West" },
            { value: "north-east", label: "North-East" },
            { value: "north-west", label: "North-West" },
            { value: "south-east", label: "South-East" },
            { value: "south-west", label: "South-West" },
        ],
    },
    {
        key: "gatedCommunity",
        label: "Gated community",
        type: "select",
        section: "basics",
        options: [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
        ],
    },
    {
        key: "gasPipeline",
        label: "Gas pipeline",
        type: "select",
        section: "basics",
        options: [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
        ],
    },
    {
        // "Negotiable" is already one of the Price Qualifier's own options for sell listings (see
        // SELL_OPTIONS in priceQualifiers.ts) — restricted to rent/lease here so the two can't say
        // conflicting things (qualifier "Fixed price" + this toggle "Yes") for the same listing.
        key: "priceNegotiable",
        label: "Price negotiable",
        type: "select",
        section: "pricing",
        transactionTypes: ["rent", "lease"],
        options: [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
        ],
    },
    {
        key: "fromBroker",
        label: "Posted by Broker / Agent",
        type: "select",
        section: "pricing",
        required: true,
        options: [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
        ],
    },
    ...BROKERAGE_FIELDS,
    {
        key: "maintenanceFeeApplicable",
        label: "Has monthly maintenance?",
        type: "select",
        section: "pricing",
        options: [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
        ],
    },
    {
        key: "monthlyMaintenanceFee",
        label: "Maintenance fee (₹)",
        type: "number",
        maxDigits: 5,
        min: 0,
        rupees: true,
        section: "pricing",
        dependsOn: { key: "maintenanceFeeApplicable", value: "yes" },
    },
    {
        key: "preferredTenantTypes",
        label: "Preferred tenant type",
        type: "multi-select",
        section: "preferences",
        transactionTypes: ["rent", "lease"],
        options: [
            { value: "family", label: "Family" },
            { value: "company", label: "Company" },
            { value: "bachelor", label: "Bachelor" },
        ],
    },
    {
        key: "petsAllowed",
        label: "Pets allowed",
        type: "select",
        section: "preferences",
        transactionTypes: ["rent", "lease"],
        options: [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
        ],
    },
    {
        key: "vegetariansOnly",
        label: "Vegetarians only",
        type: "select",
        section: "preferences",
        transactionTypes: ["rent", "lease"],
        options: [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
        ],
        // Defaults to "No" (no restriction) — the overwhelming common case, and unlike a guessed
        // price/area (see `defaultValue`'s own doc comment above) a wrong default here costs the
        // lister one click to correct rather than misstating a fact about the property itself.
        defaultValue: "no",
    },
    {
        key: "washingMachineCount",
        label: "Washing machines",
        type: "number",
        min: 0,
        maxDigits: 2,
        icon: "🧺",
        iconName: "washingMachine",
        section: "furnishing",
        dependsOn: { key: "furnished", value: "furnished" },
    },
    {
        key: "sofaCount",
        label: "Sofas",
        type: "number",
        min: 0,
        maxDigits: 2,
        icon: "🛋️",
        iconName: "sofa",
        section: "furnishing",
        dependsOn: { key: "furnished", value: "furnished" },
    },
    {
        key: "stoveCount",
        label: "Stoves",
        type: "number",
        min: 0,
        maxDigits: 2,
        icon: "🍳",
        iconName: "stove",
        section: "furnishing",
        dependsOn: { key: "furnished", value: "furnished" },
    },
    {
        key: "fridgeCount",
        label: "Fridges",
        type: "number",
        min: 0,
        maxDigits: 2,
        icon: "❄️",
        iconName: "fridge",
        section: "furnishing",
        dependsOn: { key: "furnished", value: "furnished" },
    },
    {
        key: "cupboardCount",
        label: "Cupboards",
        type: "number",
        min: 0,
        maxDigits: 2,
        icon: "🚪",
        iconName: "cupboard",
        section: "furnishing",
        dependsOn: { key: "furnished", value: "furnished" },
    },
    {
        key: "fanCount",
        label: "Fans",
        type: "number",
        min: 0,
        maxDigits: 2,
        icon: "🌀",
        iconName: "fan",
        section: "furnishing",
        dependsOn: { key: "furnished", value: "furnished" },
    },
    {
        key: "lightCount",
        label: "Lights",
        type: "number",
        min: 0,
        maxDigits: 2,
        icon: "💡",
        iconName: "light",
        section: "furnishing",
        dependsOn: { key: "furnished", value: "furnished" },
    },
    {
        key: "bedCount",
        label: "Beds",
        type: "number",
        min: 0,
        maxDigits: 2,
        icon: "🛏️",
        iconName: "bedSingle",
        section: "furnishing",
        dependsOn: { key: "furnished", value: "furnished" },
    },
    {
        key: "tvCount",
        label: "TVs",
        type: "number",
        min: 0,
        maxDigits: 2,
        icon: "📺",
        iconName: "tv",
        section: "furnishing",
        dependsOn: { key: "furnished", value: "furnished" },
    },
    {
        key: "geyserCount",
        label: "Geysers",
        type: "number",
        min: 0,
        maxDigits: 2,
        icon: "🚿",
        iconName: "geyser",
        section: "furnishing",
        dependsOn: { key: "furnished", value: "furnished" },
    },
    {
        key: "tableCount",
        label: "Tables",
        type: "number",
        min: 0,
        maxDigits: 2,
        icon: "🪑",
        iconName: "table",
        section: "furnishing",
        dependsOn: { key: "furnished", value: "furnished" },
    },
    {
        key: "diningTableCount",
        label: "Dining tables",
        type: "number",
        min: 0,
        maxDigits: 2,
        icon: "🍽️",
        iconName: "diningTable",
        section: "furnishing",
        dependsOn: { key: "furnished", value: "furnished" },
    },
    {
        key: "societyName",
        label: "Society / project name",
        type: "text",
        compact: true,
        section: "basics",
        placeholder: "e.g. Prestige Lakeside",
    },
    {
        key: "waterSource",
        label: "Water source",
        type: "select",
        section: "basics",
        options: [
            { value: "corporation", label: "Corporation" },
            { value: "borewell", label: "Borewell" },
            { value: "both", label: "Corporation + borewell" },
        ],
    },
    ...rentalTermsFields("basics", { lockIn: true }),
    ...saleTermsFields("basics"),
    yesNoField("loanAvailable", "Home loan available", "basics", { transactionTypes: ["sell"] }),
    ...reraFields("basics"),
    ...[
        ["cctv", "CCTV", "📹", "cctv"],
        ["lift", "Lift", "🛗", "lift"],
        ["powerBackup", "Power backup", "🔋", "powerBackup"],
        ["waterSupply", "Water supply", "🚰", "waterSupply"],
        ["playArea", "Play area", "🎠", "playArea"],
        ["gym", "Gym", "🏋️", "gym"],
        ["swimmingPool", "Swimming pool", "🏊", "swimmingPool"],
        ["clubHouse", "Club house", "🏛️", "clubHouse"],
    ].map(([key, label, icon, iconName]) => ({
        key,
        label,
        icon,
        iconName,
        type: "select",
        section: "amenities",
        options: [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
        ],
    })),
];
/** A villa is a residence that also stands on its own land. */
const VILLA_FIELDS = [
    ...RESIDENTIAL_FIELDS,
    {
        key: "plotAreaSqft",
        label: "Plot area (sqft)",
        type: "number",
        min: 1,
        maxDigits: 6,
        section: "basics",
    },
    yesNoField("privateGarden", "Private garden", "basics"),
    yesNoField("privateTerrace", "Private terrace", "basics"),
];
/** One field-def list per category — the single source of truth for both the posting
 * wizard's dynamic step-3 form and the `attributes` JSONB column it maps onto. Adding a
 * future category means adding an entry here, not a new form/code path. */
/** Room for rent (US only): one room in a home, month to month. Nothing here states a preference about who may rent (no gender, family status or food
 * fields), in line with the Fair Housing handling in the market config; see docs/plans/us-categories-condo-townhouse-room.md. */
const ROOM_FIELDS = [
    {
        key: "roomType",
        label: "Room type",
        type: "select",
        section: "roomDetails",
        required: true,
        options: [
            { value: "private", label: "Private room" },
            { value: "shared", label: "Shared room" },
        ],
    },
    {
        key: "bathroom",
        label: "Bathroom",
        type: "select",
        section: "roomDetails",
        required: true,
        options: [
            { value: "private", label: "Private bathroom" },
            { value: "shared", label: "Shared bathroom" },
        ],
    },
    {
        key: "furnished",
        label: "Furnishing",
        type: "select",
        section: "basics",
        required: true,
        options: [
            { value: "unfurnished", label: "Unfurnished" },
            { value: "furnished", label: "Furnished" },
        ],
    },
    {
        key: "utilitiesIncluded",
        label: "Utilities included",
        type: "select",
        section: "roomDetails",
        options: [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
        ],
    },
    {
        key: "availableFrom",
        label: "Available from",
        type: "text",
        compact: true,
        placeholder: "e.g. Dec 1",
        section: "roomDetails",
    },
    {
        key: "petsAllowed",
        label: "Pets allowed",
        type: "select",
        section: "roomDetails",
        options: [
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
        ],
    },
];
exports.CATEGORY_FIELD_CONFIG = {
    house: RESIDENTIAL_FIELDS,
    apartment: RESIDENTIAL_FIELDS,
    villa: VILLA_FIELDS,
    // US-only: a condo is an apartment and a townhouse a house for fields; the room has its own short set.
    condo: RESIDENTIAL_FIELDS,
    townhouse: RESIDENTIAL_FIELDS,
    room: ROOM_FIELDS,
    // US-only: its one list lives with the other US forms.
    multifamily: usCategoryFields_1.MULTIFAMILY_FIELDS,
    manufactured: usCategoryFields_1.MANUFACTURED_FIELDS,
    pg: [
        {
            // Multi-select, not select — a PG can genuinely offer more than one sharing type at once
            // (e.g. single + double + triple in the same property). See
            // backfillSharingTypeMultiSelect.ts for the one-off data fix this required, same pattern
            // as `gender` below.
            key: "sharingType",
            label: "Sharing type",
            type: "multi-select",
            section: "roomDetails",
            options: [
                { value: "single", label: "Single" },
                { value: "double", label: "Double sharing" },
                { value: "triple", label: "Triple sharing" },
                { value: "dormitory", label: "Dormitory" },
            ],
            required: true,
        },
        {
            // Multi-select, not select — a PG can genuinely take more than one (e.g. co-living: coed
            // + men + women all at once). See get_pg_coworking_leads.py's build_contact() for the
            // scraper-side keyword heuristic that pre-fills this from the business name.
            key: "gender",
            label: "Preferred for",
            type: "multi-select",
            section: "roomDetails",
            options: [
                { value: "men", label: "Men" },
                { value: "women", label: "Women" },
                { value: "coed", label: "Co-ed" },
            ],
            // Required from 2026-10-23. Half of the live PGs had no answer, and "women-only PG in <area>" is the question
            // renters (and AI assistants) ask first, so a PG that does not say who it is for cannot be found for it.
            // Bulk imports are exempt (the claiming owner fills it in): see ListingsService.create. Older app builds
            // still show it as optional and get the server's "Preferred for is required" message instead.
            required: true,
        },
        {
            key: "meals",
            label: "Meals included",
            type: "select",
            section: "roomDetails",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        {
            key: "website",
            label: "Website (optional)",
            type: "text",
            section: "roomDetails",
            placeholder: "https://yourpg.com",
        },
        // Rent per sharing type: the listing's own price is the starting ("from") rent, and these say
        // what each room type actually costs. Each shows once its sharing type is ticked above.
        ...[
            ["single", "Single room"],
            ["double", "Double sharing"],
            ["triple", "Triple sharing"],
            ["dormitory", "Dormitory bed"],
        ].map(([type, label]) => ({
            key: `${type}SharingRent`,
            label: `${label} rent (₹/month)`,
            type: "number",
            min: 1,
            maxDigits: 6,
            rupees: true,
            section: "pricing",
            dependsOn: { key: "sharingType", value: type },
        })),
        ...rentalTermsFields("roomDetails"),
        {
            key: "noticePeriod",
            label: "Notice period",
            type: "select",
            section: "roomDetails",
            options: [
                { value: "none", label: "None" },
                { value: "15", label: "15 days" },
                { value: "30", label: "30 days" },
                { value: "60", label: "60 days" },
            ],
        },
        {
            key: "roomsAvailable",
            label: "Rooms / beds available",
            type: "number",
            min: 1,
            maxDigits: 3,
            stepper: true,
            section: "roomDetails",
        },
        {
            key: "foodType",
            label: "Food type",
            type: "select",
            section: "roomDetails",
            dependsOn: { key: "meals", value: "yes" },
            options: [
                { value: "veg", label: "Veg only" },
                { value: "non-veg", label: "Veg + non-veg" },
            ],
        },
        {
            key: "mealTimings",
            label: "Meal timings",
            type: "text",
            compact: true,
            section: "roomDetails",
            dependsOn: { key: "meals", value: "yes" },
            placeholder: "e.g. 8 AM, 1 PM, 8 PM",
        },
        {
            key: "gateTimings",
            label: "Gate closing time",
            type: "text",
            compact: true,
            section: "roomDetails",
            placeholder: "e.g. 10:30 PM, or 24x7",
        },
        yesNoField("visitorsAllowed", "Visitors allowed", "roomDetails"),
        {
            key: "twoWheelerParking",
            label: "Two-wheeler parking",
            type: "select",
            icon: "🛵",
            iconName: "twoWheelerParking",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        {
            key: "fourWheelerParking",
            label: "Four-wheeler parking",
            type: "select",
            icon: "🚗",
            iconName: "fourWheelerParking",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        {
            key: "tv",
            label: "TV",
            type: "select",
            icon: "📺",
            iconName: "tv",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        {
            key: "internet",
            label: "Internet / WiFi",
            type: "select",
            icon: "📶",
            iconName: "internet",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
            // No default — unlike coworking, whether a PG actually has WiFi varies enough that
            // defaulting it would risk stating a fact that isn't true, rather than just costing a click.
        },
        {
            key: "attachedBathroom",
            label: "Attached bathroom",
            type: "select",
            icon: "🚿",
            iconName: "attachedBathroom",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        {
            key: "ac",
            label: "AC",
            type: "select",
            icon: "❄️",
            iconName: "ac",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        {
            key: "laundryService",
            label: "Laundry service",
            type: "select",
            icon: "🧺",
            iconName: "laundryService",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        {
            key: "powerBackup",
            label: "Power backup",
            type: "select",
            icon: "🔋",
            iconName: "powerBackup",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        {
            key: "cctv",
            label: "CCTV",
            type: "select",
            icon: "📹",
            iconName: "cctv",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
    ],
    storage: [
        {
            key: "sizeSqft",
            label: "Size (sqft)",
            type: "number",
            required: true,
            section: "spaceDetails",
        },
        {
            key: "accessHours",
            label: "Access hours",
            type: "select",
            section: "spaceDetails",
            options: [
                { value: "24x7", label: "24/7" },
                { value: "business", label: "Business hours only" },
            ],
        },
        {
            key: "storageType",
            label: "Storage type",
            type: "select",
            section: "spaceDetails",
            options: [
                { value: "warehouse", label: "Warehouse" },
                { value: "godown", label: "Godown" },
                { value: "self-storage", label: "Self-storage unit" },
                { value: "cold-storage", label: "Cold storage" },
            ],
        },
        {
            key: "ceilingHeightFt",
            label: "Ceiling height (ft)",
            type: "number",
            min: 1,
            maxDigits: 3,
            unit: "ft",
            section: "spaceDetails",
        },
        {
            key: "vehicleAccess",
            label: "Vehicle access",
            type: "multi-select",
            section: "spaceDetails",
            options: [
                { value: "two-wheeler", label: "Two-wheeler" },
                { value: "car-tempo", label: "Car / tempo" },
                { value: "truck", label: "Truck / container" },
            ],
        },
        yesNoField("loadingDock", "Loading dock", "spaceDetails"),
        yesNoField("securityGuard", "Security / guard", "spaceDetails"),
        yesNoField("climateControlled", "Climate controlled", "spaceDetails"),
        ...rentalTermsFields("spaceDetails", { lockIn: true }),
        {
            key: "website",
            label: "Website (optional)",
            type: "text",
            section: "spaceDetails",
            placeholder: "https://yourbusiness.com",
        },
    ],
    coworking: [
        {
            // Multi-select, not select — a coworking space can genuinely offer more than one seat
            // type at once (e.g. hot desks and private cabins in the same space). See
            // backfillSeatTypeMultiSelect.ts for the one-off data fix this required, same pattern as
            // PG's sharingType.
            key: "seatType",
            label: "Seat type",
            type: "multi-select",
            section: "workspaceDetails",
            options: [
                { value: "hot-desk", label: "Hot desk" },
                { value: "dedicated-desk", label: "Dedicated desk" },
                { value: "private-cabin", label: "Private cabin" },
            ],
            required: true,
        },
        {
            key: "amenities",
            label: "Amenities",
            type: "text",
            section: "workspaceDetails",
            placeholder: "24/7 access, meeting rooms, high-speed wifi…",
        },
        {
            key: "website",
            label: "Website (optional)",
            type: "text",
            section: "workspaceDetails",
            placeholder: "https://yourspace.com",
        },
        {
            // Same key/options as storage's own accessHours field — one vocabulary for "is this
            // always open" across categories that both actually have the concept.
            key: "accessHours",
            label: "Access hours",
            type: "select",
            section: "workspaceDetails",
            options: [
                { value: "24x7", label: "24/7" },
                { value: "business", label: "Business hours only" },
            ],
        },
        {
            key: "operatingDays",
            label: "Open days",
            type: "select",
            section: "workspaceDetails",
            options: [
                { value: "mon-fri", label: "Mon – Fri" },
                { value: "mon-sat", label: "Mon – Sat" },
                { value: "all-days", label: "All 7 days" },
            ],
        },
        {
            key: "totalSeats",
            label: "Total seats",
            type: "number",
            min: 1,
            maxDigits: 4,
            section: "workspaceDetails",
        },
        ...[
            ["hotDesk", "hot-desk", "Hot desks"],
            ["dedicatedDesk", "dedicated-desk", "Dedicated desks"],
            ["privateCabin", "private-cabin", "Private cabins"],
        ].map(([key, seatType, label]) => ({
            key: `${key}Count`,
            label,
            type: "number",
            min: 0,
            maxDigits: 3,
            stepper: true,
            section: "workspaceDetails",
            dependsOn: { key: "seatType", value: seatType },
        })),
        {
            key: "dayPassPrice",
            label: "Day pass price (₹)",
            type: "number",
            min: 1,
            maxDigits: 5,
            rupees: true,
            section: "pricing",
        },
        ...rentalTermsFields("workspaceDetails"),
        {
            key: "twoWheelerParking",
            label: "Two-wheeler parking",
            type: "select",
            icon: "🛵",
            iconName: "twoWheelerParking",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        {
            key: "fourWheelerParking",
            label: "Four-wheeler parking",
            type: "select",
            icon: "🚗",
            iconName: "fourWheelerParking",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        {
            key: "internet",
            label: "Internet / WiFi",
            type: "select",
            icon: "📶",
            iconName: "internet",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
            // Defaults to "Yes" — near-universal for a coworking space, and unlike a guessed
            // price/area (see FieldDef.defaultValue's own doc comment) a wrong default here costs the
            // lister one click to correct rather than misstating a fact about the space itself. Same
            // reasoning RESIDENTIAL_FIELDS.vegetariansOnly already uses for its own default.
            defaultValue: "yes",
        },
        {
            key: "meetingRoomAccess",
            label: "Meeting room access",
            type: "select",
            icon: "🗓️",
            iconName: "meetingRoomAccess",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        {
            key: "printerAccess",
            label: "Printer / scanner access",
            type: "select",
            icon: "🖨️",
            iconName: "printerAccess",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        {
            key: "pantry",
            label: "Pantry / cafeteria",
            type: "select",
            icon: "☕",
            iconName: "pantry",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        {
            key: "powerBackup",
            label: "Power backup",
            type: "select",
            icon: "🔋",
            iconName: "powerBackup",
            section: "amenities",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
    ],
    furniture: [
        {
            key: "material",
            label: "Material",
            type: "select",
            section: "itemDetails",
            options: [
                { value: "wood", label: "Wood" },
                { value: "metal", label: "Metal" },
                { value: "fabric", label: "Fabric" },
                { value: "plastic", label: "Plastic" },
                { value: "other", label: "Other" },
            ],
        },
        {
            key: "dimensions",
            label: "Dimensions",
            type: "text",
            section: "itemDetails",
            placeholder: "e.g. 72in x 36in x 30in",
        },
        {
            key: "condition",
            label: "Condition",
            type: "select",
            section: "itemDetails",
            options: [
                { value: "new", label: "New" },
                { value: "used", label: "Used" },
            ],
            required: true,
        },
        {
            key: "brand",
            label: "Brand (optional)",
            type: "text",
            section: "itemDetails",
        },
        {
            key: "website",
            label: "Website (optional)",
            type: "text",
            section: "itemDetails",
            placeholder: "https://yourstore.com",
        },
    ],
    interiors: [
        {
            key: "serviceType",
            label: "Service type",
            type: "select",
            section: "serviceDetails",
            options: [
                { value: "modular-kitchen", label: "Modular Kitchen" },
                { value: "wardrobe", label: "Wardrobe" },
                { value: "false-ceiling", label: "False Ceiling" },
                { value: "painting", label: "Painting" },
                { value: "full-home", label: "Full Home Interior" },
                { value: "other", label: "Other" },
            ],
            required: true,
        },
        {
            key: "website",
            label: "Website (optional)",
            type: "text",
            section: "serviceDetails",
            placeholder: "https://yourstudio.com",
        },
    ],
    plot: [
        {
            key: "plotAreaSqft",
            label: "Plot Area",
            type: "area",
            units: ["sqft", "acre", "cent", "hectare", "sqm"],
            required: true,
            section: "plotDetails",
        },
        {
            key: "plotDimensions",
            label: "Dimensions",
            type: "text",
            compact: true,
            section: "plotDetails",
            placeholder: "e.g. 30 x 40 ft",
        },
        {
            key: "facing",
            label: "Facing",
            type: "select",
            section: "plotDetails",
            options: [
                { value: "north", label: "North" },
                { value: "south", label: "South" },
                { value: "east", label: "East" },
                { value: "west", label: "West" },
                { value: "north-east", label: "North-East" },
                { value: "north-west", label: "North-West" },
                { value: "south-east", label: "South-East" },
                { value: "south-west", label: "South-West" },
            ],
        },
        {
            key: "boundaryWall",
            label: "Boundary wall",
            type: "select",
            section: "plotDetails",
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        {
            key: "approvedBy",
            label: "Approved by",
            type: "text",
            section: "plotDetails",
            placeholder: "e.g. BDA, Panchayat, DTCP",
        },
        {
            key: "plotType",
            label: "Plot type",
            type: "select",
            section: "plotDetails",
            options: [
                { value: "residential", label: "Residential" },
                { value: "commercial", label: "Commercial" },
                { value: "agricultural", label: "Agricultural" },
                { value: "industrial", label: "Industrial" },
            ],
        },
        {
            key: "roadWidthFt",
            label: "Road width (ft)",
            type: "number",
            min: 1,
            maxDigits: 3,
            unit: "ft",
            compact: true,
            section: "plotDetails",
        },
        yesNoField("cornerPlot", "Corner plot", "plotDetails"),
        yesNoField("gatedLayout", "Gated layout", "plotDetails"),
        {
            key: "titleDocuments",
            label: "Documents available",
            type: "multi-select",
            section: "plotDetails",
            options: [
                { value: "sale-deed", label: "Sale deed" },
                { value: "khata-patta", label: "Khata / patta" },
                { value: "encumbrance-certificate", label: "Encumbrance certificate" },
                { value: "approved-layout", label: "Approved layout plan" },
                { value: "tax-receipts", label: "Property tax receipts" },
            ],
        },
        ownershipField("plotDetails"),
        ...reraFields("plotDetails"),
        {
            key: "fromBroker",
            label: "Posted by Broker / Agent",
            type: "select",
            section: "pricing",
            required: true,
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        ...BROKERAGE_FIELDS,
    ],
    commercial: [
        {
            key: "sqft",
            label: "Area",
            type: "area",
            units: ["sqft", "acre", "cent", "hectare", "sqm"],
            required: true,
            section: "spaceDetails",
        },
        {
            key: "purpose",
            label: "Purpose",
            type: "select",
            section: "spaceDetails",
            options: [
                { value: "office", label: "Office" },
                { value: "retail", label: "Retail" },
                { value: "warehouse", label: "Warehouse" },
                { value: "showroom", label: "Showroom" },
                { value: "restaurant", label: "Restaurant" },
                { value: "other", label: "Other" },
            ],
            required: true,
        },
        {
            key: "floor",
            label: "Floor",
            type: "text",
            section: "spaceDetails",
            placeholder: "e.g. Ground, 2nd floor",
        },
        {
            key: "furnished",
            label: "Furnishing",
            type: "select",
            section: "spaceDetails",
            required: true,
            options: [
                { value: "unfurnished", label: "Unfurnished" },
                { value: "semi", label: "Semi-furnished" },
                { value: "furnished", label: "Furnished" },
            ],
        },
        {
            key: "washroomCount",
            label: "Washrooms",
            type: "number",
            min: 0,
            maxDigits: 2,
            stepper: true,
            defaultValue: "0",
            section: "spaceDetails",
        },
        {
            key: "carParkingCount",
            label: "Car parking",
            type: "number",
            min: 0,
            maxDigits: 3,
            stepper: true,
            defaultValue: "0",
            section: "spaceDetails",
        },
        {
            key: "workstationCapacity",
            label: "Workstation capacity",
            type: "number",
            min: 1,
            maxDigits: 4,
            section: "spaceDetails",
        },
        {
            key: "powerLoadKw",
            label: "Power load (kW)",
            type: "number",
            min: 1,
            maxDigits: 4,
            unit: "kW",
            section: "spaceDetails",
        },
        yesNoField("lift", "Lift", "spaceDetails"),
        yesNoField("pantry", "Pantry", "spaceDetails"),
        yesNoField("fireNoc", "Fire NOC", "spaceDetails"),
        ...rentalTermsFields("spaceDetails", { lockIn: true }),
        {
            key: "rentEscalationPercent",
            label: "Yearly rent increase (%)",
            type: "number",
            decimal: true,
            min: 0,
            max: 25,
            unit: "%",
            section: "pricing",
            transactionTypes: ["rent", "lease"],
        },
        ...saleTermsFields("spaceDetails"),
        ...reraFields("spaceDetails"),
        {
            key: "website",
            label: "Website (optional)",
            type: "text",
            section: "spaceDetails",
            placeholder: "https://yourbusiness.com",
        },
        {
            key: "fromBroker",
            label: "Posted by Broker / Agent",
            type: "select",
            section: "pricing",
            required: true,
            options: [
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
            ],
        },
        ...BROKERAGE_FIELDS,
    ],
};
/**
 * Every amenity key any category declares, and the categories that declare each.
 *
 * Derived rather than listed: amenities are per property type — a flat's amenities are lift, gym,
 * pool, clubhouse; a PG's are an attached bathroom, AC, laundry; a coworking desk's are a meeting
 * room, printer, pantry; a plot has none — and the config is already the place that says so. The
 * filter row, the BFF's accepted values and the posting form therefore cannot disagree about which
 * amenity belongs to which asset.
 */
exports.AMENITY_KEYS = [
    ...new Set(Object.values(exports.CATEGORY_FIELD_CONFIG).flatMap((fields) => fields.filter((field) => field.section === "amenities").map((field) => field.key))),
];
/** The amenity fields of one category, in the order the config declares them — empty for the
 * categories that have none (plot, commercial, furniture, interiors, storage). */
function amenityFieldsFor(category, marketId = "in") {
    // A follow-up to an amenity (a pool's type) is not one itself: nothing to tick in a search or a request.
    return (exports.CATEGORY_FIELD_CONFIG[category] ? categoryFieldsFor(category, marketId) : []).filter((field) => field.section === "amenities" && !field.dependsOn);
}
/** What a listing page's amenity badge says: the amenity's name, or "Private pool" / "Community pool" where the pool's type
 * was given. */
function amenityBadgeLabel(field, attributes) {
    if (field.key === "swimmingPool" && attributes.poolType === "private")
        return "Private pool";
    if (field.key === "swimmingPool" && attributes.poolType === "community")
        return "Community pool";
    return field.label;
}
const marketFields = new Map();
/** A money field as a market without rupees words it: its own symbol in the label, and no rupee minimum on the
 * brokerage amount (anything above zero). Every other field is returned as it is. */
function inMarketCurrency(field, marketId) {
    if (!field.rupees)
        return field;
    const label = field.label.split("₹").join(market_1.MARKETS[marketId].currencySymbol);
    return field.key === "brokerageFee" ? { ...field, label, min: 1 } : { ...field, label };
}
/** The fields of one market: what a form or a listing page shows and what its checks say. India gets
 * `CATEGORY_FIELD_CONFIG` itself; the US gets its own list (`US_CATEGORY_FIELDS`), and for a category without one the
 * shared list worded in dollars. Which fields a market offers is still decided by `fieldIsVisible`. */
function categoryFieldsFor(category, marketId = "in") {
    if (marketId === "in")
        return exports.CATEGORY_FIELD_CONFIG[category];
    const key = `${marketId}|${category}`;
    let fields = marketFields.get(key);
    if (!fields) {
        fields = (marketId === "us" ? usCategoryFields_1.US_CATEGORY_FIELDS[category] : undefined) ?? exports.CATEGORY_FIELD_CONFIG[category].map((field) => inMarketCurrency(field, marketId));
        marketFields.set(key, fields);
    }
    if (market_1.MARKETS[marketId].assignedSchools)
        return fields;
    let without = marketFields.get(`${key}|no-schools`);
    if (!without) {
        without = fields.filter((field) => field.section !== "schools");
        marketFields.set(`${key}|no-schools`, without);
    }
    return without;
}
