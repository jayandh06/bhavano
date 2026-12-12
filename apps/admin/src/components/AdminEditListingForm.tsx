"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getMarket, type MarketId } from "@bhavano/types/market";
import type { Area, City, ListingDetailDto, ListingCategory, ListingStatus, TransactionType } from "@bhavano/types";
import {
  categoryFieldsFor,
  brokerageFeeIssue,
  brokerageFeeNote,
  defaultAttributesFor,
  fieldIsVisible,
  groupFieldsBySection,
  listingAttributesIssue,
  pruneHiddenAttributes,
  SECTION_LABELS,
  SECTION_ORDER,
  type FieldDef,
  type FieldOption,
  type FieldSection,
  sectionOrderFor,
} from "@bhavano/types/categoryFields";
import { getPriceQualifierOptions, PRICE_ON_REQUEST_CATEGORIES } from "@bhavano/types/priceQualifiers";
import { AREA_UNIT_LABELS, areaUnitShortLabel, formatArea, type AreaUnit } from "@bhavano/types/areaUnit";
import { TITLE_MAX_LENGTH, TITLE_MIN_LENGTH } from "@bhavano/types/listingLimits";
import { formatInrWithWords } from "@bhavano/types/priceWords";
import { clampDigits, DESCRIPTION_MIN_LENGTH } from "@bhavano/types/listingLimits";
import { marketPostCategories } from "@bhavano/types/postCategories";
import { allowsPerUnitPrice, postableTransactionTypes } from "@bhavano/types/postingRules";
import { setListingStatusAction, updateListingAction } from "@/app/actions/admin";
import { fetchAreasForCityAction } from "@/app/actions/locations";
import { useClickOutside } from "@/lib/useClickOutside";
import { SelectField } from "./SelectField";
import { ChangeNote } from "./ChangeNote";

const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  sell: "Sell",
  buy: "Buy",
  rent: "Rent out",
  lease: "Lease out",
};

const OTHER_AREA_VALUE = "__other__";

// Same raw-value list ModerationPanel already uses for this — no display-label mapping there
// either, so this stays consistent rather than inventing a second naming for the same 4 values.
const LISTING_STATUSES: ListingStatus[] = ["active", "sold", "rented", "deactivated"];

function attributesToStrings(attributes: Record<string, unknown>): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = {};
  for (const [key, value] of Object.entries(attributes)) {
    result[key] = Array.isArray(value) ? value.map(String) : value === null || value === undefined ? "" : String(value);
  }
  return result;
}

/** ListingDetailDto.price is display-formatted ("₹15,000" / "Contact for price"), not the raw
 * stored integer the form needs to pre-fill — reversing the format (see
 * ListingsService.toDetailDto) is lossless: strip everything but digits, or 0 when priceOnRequest. */
function parseRawPrice(formattedPrice: string, priceOnRequest: boolean): number {
  if (priceOnRequest) return 0;
  return Number(formattedPrice.replace(/[^\d]/g, ""));
}

function sanitizeNonNegative(value: string): string {
  return value.replace(/-/g, "");
}

function sectionOrderIndex(section: FieldSection | "other", marketId: MarketId): number {
  return section === "other" ? SECTION_ORDER.length : sectionOrderFor(marketId).indexOf(section);
}

/** A `select` field is really a Yes/No question if its only two options are exactly
 * "yes"/"no" — same rule as the web app's CategoryFieldsAccordion, so a field author never has
 * to declare "render me as a toggle" separately from the option list itself. */
function isYesNoField(field: FieldDef): boolean {
  if (field.type !== "select" || field.options?.length !== 2) return false;
  const values = new Set(field.options.map((opt) => opt.value));
  return values.has("yes") && values.has("no");
}

/** Compact pill switch — unset/anything other than "yes" reads as off. */
function YesNoToggle({ checked, onChange }: { checked: boolean; onChange: (value: "yes" | "no") => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(checked ? "no" : "yes")}
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        height: 22,
        width: 38,
        flexShrink: 0,
        borderRadius: 999,
        border: "none",
        cursor: "pointer",
        background: checked ? "var(--green-fill)" : "var(--border)",
        transition: "background-color 120ms",
        padding: 0,
      }}
    >
      <span
        style={{
          display: "inline-block",
          height: 18,
          width: 18,
          borderRadius: "50%",
          background: "var(--surface)",
          boxShadow: "0 1px 2px rgba(0,0,0,0.25)",
          transform: `translateX(${checked ? 18 : 2}px)`,
          transition: "transform 120ms",
        }}
      />
    </button>
  );
}

/** Closed-by-default dropdown that opens a checkbox list — same structural pattern as the web
 * app's CheckboxDropdown (toggle button, click-outside-to-close, checkbox rows), restyled with
 * admin's own CSS-variable tokens instead of Tailwind classes. */
function CheckboxDropdown({
  options,
  selected,
  onChange,
}: {
  options: FieldOption[];
  selected: string[];
  onChange: (value: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  useClickOutside(containerRef, () => setOpen(false));

  const selectedSet = new Set(selected);
  const label =
    selected.length === 0
      ? "Select…"
      : selected.length === 1
        ? (options.find((opt) => opt.value === selected[0])?.label ?? selected[0])
        : `${selected.length} selected`;

  function toggle(value: string) {
    onChange(selectedSet.has(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  }

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      <button type="button" onClick={() => setOpen((o) => !o)} style={dropdownButtonStyle}>
        <span style={{ color: selected.length === 0 ? "var(--muted)" : "var(--text)" }}>{label}</span>
        <span style={{ fontSize: 10, color: "var(--muted)", marginLeft: 8 }}>▾</span>
      </button>
      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            left: 0,
            right: 0,
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 10,
            padding: 8,
            boxShadow: "0 8px 24px var(--shadow)",
            zIndex: 50,
            maxHeight: 220,
            overflowY: "auto",
          }}
        >
          {options.map((opt) => (
            <label
              key={opt.value}
              style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 4px", fontSize: 13, cursor: "pointer" }}
            >
              <input type="checkbox" checked={selectedSet.has(opt.value)} onChange={() => toggle(opt.value)} />
              {opt.label}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

/** Always-visible ▲/▼ stepper for small counts — same reasoning as the web app's: a native
 * number spinner only shows on hover on desktop and never on mobile, so admins editing on any
 * device need a visible way to change the value besides typing. */
function Stepper({ field, value, onChange }: { field: FieldDef; value: string | undefined; onChange: (value: string) => void }) {
  const maxValue = field.maxDigits !== undefined ? 10 ** field.maxDigits - 1 : undefined;
  const current = Number(value && value !== "" ? value : 0);
  const min = field.min ?? 0;
  const max = maxValue ?? Number.MAX_SAFE_INTEGER;
  const step = (delta: number) => onChange(String(Math.min(max, Math.max(min, current + delta))));
  // Down on a blank counter answers with the lowest value (0 bedrooms for a studio).
  const unanswered = field.startsBlank === true && !value;

  return (
    <div style={{ display: "inline-flex", alignItems: "stretch", border: "1px solid var(--border)", borderRadius: 9, overflow: "hidden", background: "var(--surface)" }}>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={maxValue}
        value={value ?? ""}
        onChange={(e) => onChange(clampDigits(sanitizeNonNegative(e.target.value), field.maxDigits))}
        aria-label={field.label}
        style={{ width: 48, padding: "8px 6px", textAlign: "center", background: "transparent", color: "var(--text)", border: "none", outline: "none" }}
      />
      <div style={{ display: "flex", flexDirection: "column", borderLeft: "1px solid var(--border)" }}>
        <button
          type="button"
          aria-label={`Increase ${field.label}`}
          onClick={() => step(1)}
          disabled={current >= max}
          style={stepperButtonStyle}
        >
          ▲
        </button>
        <button
          type="button"
          aria-label={`Decrease ${field.label}`}
          onClick={() => step(-1)}
          disabled={current <= min && !unanswered}
          style={{ ...stepperButtonStyle, borderTop: "1px solid var(--border)" }}
        >
          ▼
        </button>
      </div>
    </div>
  );
}

/** One field's input control — mirrors the web app's CategoryFieldInput switch (toggle /
 * multi-select / select / stepper / text), same field-type behavior, admin-styled controls. */
function CategoryFieldInput({
  field,
  value,
  onChange,
  unitValue,
  onUnitChange,
}: {
  field: FieldDef;
  value: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
  /** `type: "area"` only — the sibling `${field.key}Unit` attribute's current value. */
  unitValue?: string;
  onUnitChange?: (unit: string) => void;
}) {
  if (field.type === "area") {
    const units = field.units ?? ["sqft"];
    const unit = (unitValue as AreaUnit | undefined) ?? "sqft";
    return (
      <div style={{ display: "flex", gap: 8 }}>
        <input
          type="number"
          min={field.min ?? 0}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(sanitizeNonNegative(e.target.value))}
          placeholder={field.placeholder}
          style={inputStyle}
        />
        {/* Only Plot/Commercial ever have more than one unit — every other area field renders a
          * plain number input, visually identical to before this field type existed. */}
        {units.length > 1 && (
          <SelectField
            value={unit}
            onChange={(e) => onUnitChange?.(e.target.value)}
            style={{ ...inputStyle, width: 130, flexShrink: 0 }}
          >
            {units.map((u) => (
              <option key={u} value={u}>
                {AREA_UNIT_LABELS[u]}
              </option>
            ))}
          </SelectField>
        )}
      </div>
    );
  }

  if (isYesNoField(field)) {
    return <YesNoToggle checked={value === "yes"} onChange={onChange} />;
  }

  if (field.type === "multi-select") {
    return <CheckboxDropdown options={field.options ?? []} selected={Array.isArray(value) ? value : []} onChange={onChange} />;
  }

  if (field.type === "select") {
    return (
      <SelectField value={typeof value === "string" ? value : ""} onChange={(e) => onChange(e.target.value)} style={inputStyle}>
        <option value="" disabled>
          Select…
        </option>
        {field.options?.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </SelectField>
    );
  }

  if (field.type === "number" && field.stepper) {
    return <Stepper field={field} value={typeof value === "string" ? value : ""} onChange={onChange} />;
  }

  const width = field.type === "number" && field.maxDigits !== undefined && field.maxDigits <= 2 ? 70 : undefined;
  return (
    <input
      type={field.type === "number" ? "number" : "text"}
      min={field.type === "number" ? (field.min ?? 0) : undefined}
      max={field.max}
      step={field.decimal ? "0.01" : undefined}
      value={typeof value === "string" ? value : ""}
      onChange={(e) =>
        onChange(field.type === "number" ? clampDigits(sanitizeNonNegative(e.target.value), field.maxDigits) : e.target.value)
      }
      placeholder={field.placeholder}
      style={width ? { ...inputStyle, width } : inputStyle}
    />
  );
}

/** One field's label + input. A Yes/No field pairs its label with the toggle inline on the same
 * row (compact enough to share it); every other field keeps the label stacked above the input —
 * same layout rule as the web app's CategoryField. */
/** The saved and edited value of one field as text (or a list of texts for a multi-select), for the green/red change note. */
function fieldDisplay(field: FieldDef, value: string | string[] | undefined): string | string[] {
  const labelOf = (v: string) => field.options?.find((o) => o.value === v)?.label ?? v;
  if (field.type === "multi-select") return (Array.isArray(value) ? value : []).map(labelOf);
  if (typeof value !== "string" || value === "") return isYesNoField(field) ? "No" : "";
  return isYesNoField(field) ? (value === "yes" ? "Yes" : "No") : labelOf(value);
}

function CategoryField({
  field,
  value,
  initialValue,
  onChange,
  unitValue,
  onUnitChange,
  note,
}: {
  field: FieldDef;
  value: string | string[] | undefined;
  /** The saved value, to show what the unsaved edit adds and removes. */
  initialValue?: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
  unitValue?: string;
  onUnitChange?: (unit: string) => void;
  note?: string;
}) {
  const change = (
    <ChangeNote kind={field.type === "multi-select" ? "list" : "value"} before={fieldDisplay(field, initialValue)} after={fieldDisplay(field, value)} />
  );
  if (isYesNoField(field)) {
    return (
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <label style={{ fontSize: 13, fontWeight: 700, color: "var(--text-soft)" }}>
            {field.label}
            {field.required && <span style={{ color: "var(--danger)" }}> *</span>}
          </label>
          <CategoryFieldInput field={field} value={value} onChange={onChange} />
        </div>
        {change}
      </div>
    );
  }
  return (
    <div>
      <label style={labelStyle}>
        {field.label}
        {field.required && <span style={{ color: "var(--danger)" }}> *</span>}
      </label>
      <CategoryFieldInput field={field} value={value} onChange={onChange} unitValue={unitValue} onUnitChange={onUnitChange} />
      {change}
      {note && <p style={{ fontSize: 12, color: "var(--muted)", margin: "4px 0 0" }}>{note}</p>}
    </div>
  );
}

type FieldRun = { fields: FieldDef[] };

/** Keeps a `dependsOn` chain (e.g. "Posted by Broker / Agent" → "Brokerage fee") adjacent in the layout
 * instead of letting the toggle/other-fields split below scatter its parent and child apart — same
 * grouping the web app's CategoryFieldsAccordion does, copied here since it's plain data logic with
 * no Tailwind/React-DOM dependency.
 *
 * Crucially, every *un*-chained field in a section accumulates into one shared standalone run
 * rather than each getting a run of its own — a first pass at this port dropped that
 * accumulation, so every independent field in "Property details"/"Amenities"/etc. rendered as its
 * own single-item grid, one per row, which read as a flat linear list instead of the packed
 * multi-column layout the web app's post/edit forms use. A chain still gets its own run so its
 * parent and child(ren) stay visually adjacent instead of being folded into the shared batch. */
function groupFieldsByChain(fields: FieldDef[]): FieldRun[] {
  const keysInSection = new Set(fields.map((field) => field.key));
  const childrenOf = new Map<string, FieldDef[]>();
  const roots: FieldDef[] = [];
  for (const field of fields) {
    const parentKey = field.dependsOn?.key;
    if (parentKey && keysInSection.has(parentKey)) {
      const siblings = childrenOf.get(parentKey);
      if (siblings) siblings.push(field);
      else childrenOf.set(parentKey, [field]);
    } else {
      roots.push(field);
    }
  }
  function collectChain(field: FieldDef): FieldDef[] {
    const children = childrenOf.get(field.key) ?? [];
    return [field, ...children.flatMap(collectChain)];
  }

  const runs: FieldRun[] = [];
  let standaloneRun: FieldDef[] = [];
  for (const root of roots) {
    const chain = collectChain(root);
    if (chain.length === 1) {
      standaloneRun.push(root);
      continue;
    }
    if (standaloneRun.length > 0) {
      runs.push({ fields: standaloneRun });
      standaloneRun = [];
    }
    runs.push({ fields: chain });
  }
  if (standaloneRun.length > 0) runs.push({ fields: standaloneRun });
  return runs;
}

/** Renders one run: its Yes/No fields in a compact grid, its other fields in a wider grid,
 * stacked together so a chain (toggle + its follow-up field) always reads as one block. */
function FieldRunBlock({
  run,
  attributes,
  initialAttributes,
  onChange,
  onUnitChange,
  fieldNote,
}: {
  run: FieldRun;
  attributes: Record<string, string | string[]>;
  initialAttributes: Record<string, string | string[]>;
  onChange: (field: FieldDef, value: string | string[]) => void;
  onUnitChange: (field: FieldDef, unit: string) => void;
  fieldNote?: { key: string; text: string } | null;
}) {
  const toggleFields = run.fields.filter(isYesNoField);
  const otherFields = run.fields.filter((field) => !isYesNoField(field));
  const unitOf = (field: FieldDef) =>
    typeof attributes[`${field.key}Unit`] === "string" ? (attributes[`${field.key}Unit`] as string) : undefined;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {toggleFields.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
          {toggleFields.map((field) => (
            <CategoryField
              key={field.key}
              field={field}
              value={attributes[field.key]}
              initialValue={initialAttributes[field.key]}
              onChange={(value) => onChange(field, value)}
            />
          ))}
        </div>
      )}
      {otherFields.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: 14 }}>
          {otherFields.map((field) => (
            <div
              key={field.key}
              style={field.type === "text" || field.type === "multi-select" || field.type === "area" ? { gridColumn: "1 / -1" } : undefined}
            >
              <CategoryField
                field={field}
                value={attributes[field.key]}
                initialValue={initialAttributes[field.key]}
                onChange={(value) => onChange(field, value)}
                unitValue={unitOf(field)}
                onUnitChange={(unit) => onUnitChange(field, unit)}
                note={fieldNote?.key === field.key ? fieldNote.text : undefined}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Admin's own rendering of the same CATEGORY_FIELD_CONFIG the owner's post/edit forms use —
 * same fields, same section grouping, same dependsOn chains/visibility, same toggle/stepper/
 * multi-select control behavior as apps/web's CategoryFieldsAccordion, just laid out with plain
 * inline-styled elements in admin's CSS-variable design system instead of the web app's
 * Tailwind-only component (apps/admin has no Tailwind, and there's no shared component package
 * between the two Next apps — porting the exact widget would mean adding Tailwind to admin just
 * for this one page). */
export function AdminEditListingForm({
  listing,
  cities,
  marketId,
}: {
  listing: ListingDetailDto;
  cities: City[];
  marketId: MarketId;
}) {
  const { currencySymbol, locale } = getMarket(marketId);
  const router = useRouter();
  const [category, setCategory] = useState(listing.category as ListingCategory);
  const [transactionType, setTransactionType] = useState(listing.transactionType as TransactionType);
  const [status, setStatus] = useState(listing.status);

  const [initialTitle] = useState(listing.title);
  const [title, setTitle] = useState(initialTitle);
  const [initialPrice] = useState(() => String(parseRawPrice(listing.price, listing.priceOnRequest)));
  const [price, setPrice] = useState(initialPrice);
  const [priceQualifier, setPriceQualifier] = useState(listing.priceQualifier);
  // "Whole price vs price per unit" — see web's identical toggle in PostAdWizard.tsx/
  // EditListingForm.tsx for the full reasoning.
  const initialPriceMode = listing.priceUnit ? "perUnit" : "total";
  const [priceMode, setPriceMode] = useState<"total" | "perUnit">(initialPriceMode);
  const [initialDescription] = useState(listing.description ?? "");
  const [description, setDescription] = useState(initialDescription);
  const [specsValue, setSpecsValue] = useState(listing.specs.join(", "));
  const [initialAttributes] = useState(() => attributesToStrings(listing.attributes));
  const [attributes, setAttributes] = useState<Record<string, string | string[]>>(initialAttributes);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // City/area/map location — admin-only fields, absent from the owner's own edit form. See
  // docs/plans/admin-edit-location-and-category.md.
  const [cityId, setCityId] = useState(listing.cityId);
  const [areas, setAreas] = useState<Area[]>([]);
  const [areaId, setAreaId] = useState(listing.areaId);
  const [useOtherArea, setUseOtherArea] = useState(false);
  const [areaName, setAreaName] = useState("");
  const initialLat = listing.exactLat !== undefined ? String(listing.exactLat) : "";
  const initialLng = listing.exactLng !== undefined ? String(listing.exactLng) : "";
  const [latStr, setLatStr] = useState(initialLat);
  const [lngStr, setLngStr] = useState(initialLng);

  const categoryLabel = (value: string) => marketPostCategories(marketId).find((c) => c.value === value)?.label ?? value;
  const priceChangeText = (value: string, mode: "total" | "perUnit") =>
    value === "" || Number(value) === 0 ? "" : `${currencySymbol}${Number(value).toLocaleString(locale)}${mode === "perUnit" ? " per unit" : ""}`;

  // Refetches whenever `cityId` changes (including the initial fetch for the listing's current
  // city) — `all=true` returns every area in the city uncapped (searchAreas's own doc comment),
  // exactly what a plain <select> needs.
  useEffect(() => {
    let cancelled = false;
    fetchAreasForCityAction(cityId).then((result) => {
      if (!cancelled) setAreas(result);
    });
    return () => {
      cancelled = true;
    };
  }, [cityId]);

  function onCategoryChange(value: string) {
    const newCategory = value as ListingCategory;
    const postable = postableTransactionTypes(newCategory, marketId);
    const newTransactionType = postable.includes(transactionType) ? transactionType : postable[0];
    setCategory(newCategory);
    setTransactionType(newTransactionType);
    // A category swap invalidates the old attributes entirely (different fields, different
    // required keys) — reset to the new category's defaults, same as the posting wizard does on
    // a category change, then prune anything the new transaction type doesn't apply to.
    setAttributes(pruneHiddenAttributes(newCategory, newTransactionType, defaultAttributesFor(newCategory, marketId), marketId));
    const newQualifierOptions = getPriceQualifierOptions(newCategory, newTransactionType, marketId);
    if (!newQualifierOptions.some((opt) => opt.value === priceQualifier)) {
      setPriceQualifier(newQualifierOptions[0]?.value ?? "");
    }
    // A category swap can invalidate "price per unit" (the new category might have no area field
    // at all, or a different one) — reset to the plain default.
    setPriceMode("total");
  }

  function onTransactionTypeChange(value: string) {
    const newTransactionType = value as TransactionType;
    setTransactionType(newTransactionType);
    // Same category, but a field can be transaction-type-gated (field.transactionTypes) — prune
    // whatever no longer applies so the server's assertValidAttributes doesn't reject a stale key.
    setAttributes((prev) => pruneHiddenAttributes(category, newTransactionType, prev, marketId));
    const newQualifierOptions = getPriceQualifierOptions(category, newTransactionType, marketId);
    if (!newQualifierOptions.some((opt) => opt.value === priceQualifier)) {
      setPriceQualifier(newQualifierOptions[0]?.value ?? "");
    }
    if (!allowsPerUnitPrice(newTransactionType, marketId)) setPriceMode("total");
  }

  function onCityChange(newCityId: string) {
    setCityId(newCityId);
    setAreaId("");
    setUseOtherArea(false);
    setAreaName("");
  }

  function onAreaSelectChange(value: string) {
    if (value === OTHER_AREA_VALUE) {
      setUseOtherArea(true);
      setAreaId("");
    } else {
      setUseOtherArea(false);
      setAreaId(value);
    }
  }

  const latNum = latStr.trim() === "" ? undefined : Number(latStr);
  const lngNum = lngStr.trim() === "" ? undefined : Number(lngStr);
  const pinValid =
    (latStr.trim() === "" && lngStr.trim() === "") ||
    (latNum !== undefined &&
      lngNum !== undefined &&
      Number.isFinite(latNum) &&
      Number.isFinite(lngNum) &&
      latNum >= -90 &&
      latNum <= 90 &&
      lngNum >= -180 &&
      lngNum <= 180);

  const fieldConfig = categoryFieldsFor(category, marketId);
  const visibleFields = fieldConfig.filter((field) => fieldIsVisible(field, transactionType, attributes, marketId));
  const fieldSections = groupFieldsBySection(visibleFields, marketId);
  // Price/Price qualifier aren't category-specific fields, but they belong with the rest of
  // "pricing" all the same — same reasoning as the web app's sectionExtras (CategoryFieldsAccordion),
  // folded into the SAME "Pricing & fees" box as any category-specific pricing fields (maintenance
  // fee, brokerage, etc.) rather than a separate, always-first box of their own. A category with no
  // pricing field of its own (pg/coworking) still needs a "Pricing & fees" box to hold them, so one
  // is added here even when groupFieldsBySection found nothing for that section.
  const sections = fieldSections.some((s) => s.section === "pricing")
    ? fieldSections
    : [{ section: "pricing" as const, label: SECTION_LABELS.pricing, fields: [] as FieldDef[] }, ...fieldSections].sort(
        (a, b) => sectionOrderIndex(a.section, marketId) - sectionOrderIndex(b.section, marketId),
      );

  const priceOnRequestAllowed = PRICE_ON_REQUEST_CATEGORIES.has(category);
  const priceUnitAreaField =
    allowsPerUnitPrice(transactionType, marketId)
      ? fieldConfig.find((field) => field.type === "area")
      : undefined;
  const currentAreaUnit = (attributes[`${priceUnitAreaField?.key}Unit`] as AreaUnit | undefined) ?? "sqft";
  const priceValue = Number(price.replace(/[^0-9.]/g, ""));
  // Only sent (and so only checked) once edited, so a listing posted before a field became
  // required can still be retitled or moved without the admin inventing that field's answer.
  const attributesChanged = JSON.stringify(attributes) !== JSON.stringify(initialAttributes);
  const priceArea = priceUnitAreaField ? Number(attributes[priceUnitAreaField.key]) : NaN;
  const totalPrice =
    priceMode === "perUnit" && priceUnitAreaField ? (priceArea > 0 ? Math.round(priceValue * priceArea) : null) : priceValue;
  // The brokerage limits scale with the price, so a price change re-checks them too — same rule
  // as the BFF's applyUpdate.
  const priceChanged = price !== initialPrice || priceMode !== initialPriceMode;
  const attributesIssue = attributesChanged
    ? listingAttributesIssue(category, transactionType, attributes, totalPrice, marketId)
    : priceChanged
      ? brokerageFeeIssue(transactionType, totalPrice, attributes, marketId)
      : null;
  const brokerageNote = brokerageFeeNote(transactionType, totalPrice, attributes, marketId);
  // Only checked once actually touched — same reasoning as attributesChanged above.
  // Only checked when the title is touched, like the description: a listing titled before the 20-character minimum can still
  // have its price or status changed without being forced to retitle it.
  const titleChanged = title.trim() !== initialTitle.trim();
  const titleIssue =
    titleChanged && title.trim().length < TITLE_MIN_LENGTH ? `Title needs at least ${TITLE_MIN_LENGTH} characters` : null;
  const descriptionChanged = description.trim() !== initialDescription.trim();
  const descriptionIssue =
    descriptionChanged && description.trim().length < DESCRIPTION_MIN_LENGTH
      ? `Description needs at least ${DESCRIPTION_MIN_LENGTH} characters`
      : null;
  const valid =
    (priceValue > 0 || priceOnRequestAllowed) &&
    title.trim().length > 0 &&
    titleIssue === null &&
    attributesIssue === null &&
    !!cityId &&
    (useOtherArea ? areaName.trim().length > 0 : !!areaId) &&
    pinValid &&
    descriptionIssue === null;

  const priceQualifierOptions = getPriceQualifierOptions(category, transactionType, marketId);
  const priceQualifierChoices = priceQualifierOptions.some((opt) => opt.value === priceQualifier)
    ? priceQualifierOptions
    : [
        { value: priceQualifier, label: priceQualifier ? `"${priceQualifier}" (current)` : "(none)" },
        ...priceQualifierOptions,
      ];

  function setFieldValue(field: FieldDef, value: string | string[]) {
    setAttributes((prev) => pruneHiddenAttributes(category, transactionType, { ...prev, [field.key]: value }, marketId));
  }

  function setFieldUnit(field: FieldDef, unit: string) {
    setAttributes((prev) => pruneHiddenAttributes(category, transactionType, { ...prev, [`${field.key}Unit`]: unit }, marketId));
  }

  async function onSave() {
    setError(null);
    setSaved(false);
    setSaving(true);
    const result = await updateListingAction(listing.id, {
      ...(titleChanged ? { title: title.trim() } : {}),
      price: priceValue,
      priceQualifier,
      priceUnit: priceMode === "perUnit" && priceUnitAreaField ? currentAreaUnit : null,
      ...(descriptionChanged ? { description: description.trim() } : {}),
      specs: specsValue.split(",").map((s) => s.trim()).filter(Boolean),
      ...(attributesChanged ? { attributes } : {}),
      category,
      transactionType,
      cityId,
      ...(useOtherArea ? { areaName: areaName.trim() } : { areaId }),
      ...(latNum !== undefined && lngNum !== undefined ? { lat: latNum, lng: lngNum } : {}),
    });
    // Routed through the dedicated status endpoint rather than folded into the payload above —
    // that one posts a specific "Status changed to X by an admin" message into the owner's
    // moderation thread and logs a distinct status_changed edit action, instead of the generic
    // "details were updated" the general update path would give a status change here. Only
    // fires when it actually changed, same guard ModerationPanel itself uses.
    const statusResult =
      result.success && status !== listing.status ? await setListingStatusAction(listing.id, status) : { success: true as const };
    setSaving(false);
    if (result.success && statusResult.success) {
      setSaved(true);
      router.refresh();
    } else {
      setError(!result.success ? result.error : !statusResult.success ? statusResult.error : null);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 180, maxWidth: 260 }}>
          <label style={labelStyle}>Category</label>
          <SelectField value={category} onChange={(e) => onCategoryChange(e.target.value)} style={inputStyle}>
            {marketPostCategories(marketId).map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </SelectField>
          <ChangeNote kind="value" before={categoryLabel(listing.category)} after={categoryLabel(category)} />
        </div>
        <div style={{ flex: 1, minWidth: 160, maxWidth: 220 }}>
          <label style={labelStyle}>Transaction</label>
          <SelectField value={transactionType} onChange={(e) => onTransactionTypeChange(e.target.value)} style={inputStyle}>
            {postableTransactionTypes(category, marketId).map((t) => (
              <option key={t} value={t}>
                {TRANSACTION_TYPE_LABELS[t]}
              </option>
            ))}
          </SelectField>
          <ChangeNote kind="value" before={TRANSACTION_TYPE_LABELS[listing.transactionType as TransactionType] ?? ""} after={TRANSACTION_TYPE_LABELS[transactionType]} />
        </div>
        <div style={{ flex: 1, minWidth: 160, maxWidth: 220 }}>
          <label style={labelStyle}>Status</label>
          <SelectField value={status} onChange={(e) => setStatus(e.target.value as ListingStatus)} style={inputStyle}>
            {LISTING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </SelectField>
          <ChangeNote kind="value" before={listing.status} after={status} />
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 180, maxWidth: 260 }}>
          <label style={labelStyle}>City</label>
          <SelectField value={cityId} onChange={(e) => onCityChange(e.target.value)} style={inputStyle}>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
          <ChangeNote kind="value" before={cities.find((c) => c.id === listing.cityId)?.name ?? ""} after={cities.find((c) => c.id === cityId)?.name ?? ""} />
        </div>
        <div style={{ flex: 1, minWidth: 180, maxWidth: 260 }}>
          <label style={labelStyle}>Area</label>
          {useOtherArea ? (
            <div style={{ display: "flex", gap: 6 }}>
              <input
                value={areaName}
                onChange={(e) => setAreaName(e.target.value)}
                placeholder="New area name"
                style={{ ...inputStyle, flex: 1 }}
              />
              <button
                type="button"
                onClick={() => {
                  setUseOtherArea(false);
                  setAreaName("");
                }}
                style={smallButtonStyle}
              >
                Cancel
              </button>
            </div>
          ) : (
            <SelectField value={areaId} onChange={(e) => onAreaSelectChange(e.target.value)} style={inputStyle}>
              <option value="" disabled>
                Select…
              </option>
              {(areaId && !areas.some((a) => a.id === areaId)
                ? [{ id: areaId, name: listing.area } as Area, ...areas]
                : areas
              ).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
              <option value={OTHER_AREA_VALUE}>Other (type a new area)…</option>
            </SelectField>
          )}
          <ChangeNote
            kind="value"
            before={listing.area}
            after={useOtherArea ? areaName.trim() : areaId === listing.areaId ? listing.area : (areas.find((a) => a.id === areaId)?.name ?? "")}
          />
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
        <div style={{ maxWidth: 160 }}>
          <label style={labelStyle}>Latitude</label>
          <input
            type="number"
            step="any"
            value={latStr}
            onChange={(e) => setLatStr(e.target.value)}
            placeholder="e.g. 12.9716"
            style={inputStyle}
          />
          <ChangeNote kind="value" before={initialLat} after={latStr} />
        </div>
        <div style={{ maxWidth: 160 }}>
          <label style={labelStyle}>Longitude</label>
          <input
            type="number"
            step="any"
            value={lngStr}
            onChange={(e) => setLngStr(e.target.value)}
            placeholder="e.g. 77.5946"
            style={inputStyle}
          />
          <ChangeNote kind="value" before={initialLng} after={lngStr} />
        </div>
        {latNum !== undefined && lngNum !== undefined && pinValid && (
          <a
            href={`https://www.google.com/maps?q=${latNum},${lngNum}`}
            target="_blank"
            rel="noreferrer"
            style={{ fontSize: 13, color: "var(--green)", paddingBottom: 10 }}
          >
            View on Google Maps ↗
          </a>
        )}
        {(latStr || lngStr) && (
          <button
            type="button"
            onClick={() => {
              setLatStr("");
              setLngStr("");
            }}
            style={{ ...smallButtonStyle, height: 38 }}
          >
            Clear pin
          </button>
        )}
        {!pinValid && (
          <span style={{ fontSize: 12, color: "var(--danger)" }}>
            Latitude must be -90..90 and longitude -180..180 (or leave both blank).
          </span>
        )}
      </div>

      <div>
        <label style={labelStyle}>
          Title <span style={{ color: "var(--danger)" }}>*</span>
        </label>
        <div style={{ display: "flex", alignItems: "center", gap: 8, maxWidth: 720 }}>
          <input
            value={title}
            maxLength={TITLE_MAX_LENGTH}
            onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX_LENGTH))}
            style={{ ...inputStyle, flex: 1 }}
          />
          <span style={{ fontSize: 11.5, color: title.length >= TITLE_MAX_LENGTH ? "var(--danger)" : "var(--muted)", flexShrink: 0 }}>
            {title.length}/{TITLE_MAX_LENGTH}
          </span>
        </div>
        <ChangeNote kind="text" before={initialTitle} after={title} />
        {titleIssue && <p style={{ fontSize: 12, color: "var(--muted)", margin: "4px 0 0" }}>{titleIssue}</p>}
      </div>

      <div>
        <label style={labelStyle}>Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit", maxWidth: 720 }}
        />
        <ChangeNote kind="text" before={initialDescription} after={description} />
        {/* Only nagged about once touched — see descriptionChanged's own comment. */}
        {descriptionIssue && (
          <p style={{ fontSize: 12, color: "var(--muted)", margin: "4px 0 0" }}>{descriptionIssue}</p>
        )}
      </div>

      {sections.map((section) => (
        <details key={section.section} open style={sectionStyle}>
          <summary style={sectionSummaryStyle}>{section.label}</summary>
          <div style={{ display: "flex", flexDirection: "column", gap: 14, padding: "12px 16px 16px" }}>
            {section.section === "pricing" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {priceUnitAreaField && (
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => setPriceMode("total")}
                      style={{
                        fontSize: 12.5,
                        fontWeight: 700,
                        padding: "6px 12px",
                        borderRadius: 7,
                        border: `1px solid ${priceMode === "total" ? "var(--green)" : "var(--border)"}`,
                        background: priceMode === "total" ? "var(--surface-alt)" : "var(--surface)",
                        color: priceMode === "total" ? "var(--text)" : "var(--muted)",
                        cursor: "pointer",
                      }}
                    >
                      Total price
                    </button>
                    <button
                      type="button"
                      onClick={() => setPriceMode("perUnit")}
                      style={{
                        fontSize: 12.5,
                        fontWeight: 700,
                        padding: "6px 12px",
                        borderRadius: 7,
                        border: `1px solid ${priceMode === "perUnit" ? "var(--green)" : "var(--border)"}`,
                        background: priceMode === "perUnit" ? "var(--surface-alt)" : "var(--surface)",
                        color: priceMode === "perUnit" ? "var(--text)" : "var(--muted)",
                        cursor: "pointer",
                      }}
                    >
                      Price per {areaUnitShortLabel(currentAreaUnit, 1)}
                    </button>
                  </div>
                )}
                <div style={{ display: "flex", gap: 10 }}>
                  <div style={{ flex: 1, maxWidth: 200 }}>
                    <label style={labelStyle}>
                      {priceMode === "perUnit" ? `Price per ${areaUnitShortLabel(currentAreaUnit, 1)} (${currencySymbol})` : `Price (${currencySymbol})`}{" "}
                      {!priceOnRequestAllowed && <span style={{ color: "var(--danger)" }}>*</span>}
                    </label>
                    <input
                      type="number"
                      min={priceOnRequestAllowed ? 0 : 1}
                      value={price}
                      onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, ""))}
                      style={inputStyle}
                    />
                    <ChangeNote
                      kind="value"
                      before={priceChangeText(initialPrice, initialPriceMode)}
                      after={priceChangeText(price, priceMode)}
                    />
                    {Number(price) >= 1_000 && (
                      <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>
                        {formatInrWithWords(Number(price))}
                        {priceMode === "perUnit" ? ` per ${areaUnitShortLabel(currentAreaUnit, 1)}` : ""}
                      </div>
                    )}
                    {priceMode === "perUnit" && priceUnitAreaField && totalPrice !== null && totalPrice > 0 && (
                      <div style={{ fontSize: 12, fontWeight: 600, marginTop: 2 }}>
                        = {formatInrWithWords(totalPrice, marketId)} for {formatArea(priceArea, currentAreaUnit, marketId)}
                      </div>
                    )}
                  </div>
                  <div style={{ flex: 1, maxWidth: 220 }}>
                    <label style={labelStyle}>Price qualifier</label>
                    <SelectField value={priceQualifier} onChange={(e) => setPriceQualifier(e.target.value)} style={inputStyle}>
                      {priceQualifierChoices.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label || "(none)"}
                        </option>
                      ))}
                    </SelectField>
                    <ChangeNote kind="value" before={listing.priceQualifier} after={priceQualifier} />
                  </div>
                </div>
              </div>
            )}
            {groupFieldsByChain(section.fields).map((run) => (
              <FieldRunBlock
                key={run.fields[0].key}
                run={run}
                attributes={attributes}
                initialAttributes={initialAttributes}
                onChange={setFieldValue}
                onUnitChange={setFieldUnit}
                fieldNote={brokerageNote}
              />
            ))}
          </div>
        </details>
      ))}

      <div style={{ maxWidth: 720 }}>
        <label style={labelStyle}>Specs (comma-separated)</label>
        <input value={specsValue} onChange={(e) => setSpecsValue(e.target.value)} style={inputStyle} />
        <ChangeNote kind="list" before={listing.specs} after={specsValue.split(",").map((s) => s.trim()).filter(Boolean)} />
      </div>

      {error && <p style={{ color: "var(--danger)", fontSize: 13, margin: 0 }}>{error}</p>}
      {saved && !error && <p style={{ color: "var(--green)", fontSize: 13, margin: 0 }}>Saved.</p>}
      {attributesIssue && <p style={{ color: "var(--muted)", fontSize: 13, margin: 0 }}>To save: {attributesIssue}</p>}

      <button onClick={onSave} disabled={saving || !valid} style={primaryButtonStyle}>
        {saving ? "Saving…" : "Save changes"}
      </button>
    </div>
  );
}

// `display: "block"` is the whole fix, twice over. A `<label>` defaults to `inline`, so an
// earlier version that gave it no `display` at all let a following sibling that's *also*
// inline-level by default (a bare `<input>`/`<textarea>`, unlike SelectField/Stepper/
// CheckboxDropdown, which each wrap themselves in a block-level `<div>`) sit beside it on the
// same line instead of stacking below — that showed up as Description's textarea, and every
// plain text/number field in Property details, running next to its label instead of under it.
// A *different*, earlier version had `flexDirection: "column"` instead, which fixed that but
// broke the opposite thing: it turned the label's own inline children — the label text and a
// required-field asterisk `<span>` are two separate children — into their own stacked flex
// items, wrapping the asterisk onto its own line below the label text.
// `display: "block"` gets both right: it forces the *label itself* onto its own line (so
// whatever comes after it always starts on the next line, regardless of that sibling's own
// display type), while leaving the label's *own* children — text and the asterisk span — to
// flow inline with each other exactly as normal, unstyled HTML would. Every field in this form
// now follows one shape: a block label, then its control as a plain sibling (never nested
// inside the label) — see the Price/Price-qualifier/Specs fields below, which used to nest their
// input inside the label and needed their own separate flex-column style for it.
const labelStyle: React.CSSProperties = {
  display: "block",
  marginBottom: 4,
  fontSize: 12,
  fontWeight: 700,
  color: "var(--muted)",
};

const inputStyle: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 9,
  padding: "9px 12px",
  fontSize: 13.5,
  outline: "none",
  background: "var(--surface)",
  color: "var(--text)",
  fontWeight: 400,
  width: "100%",
  boxSizing: "border-box",
};

const smallButtonStyle: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 9,
  padding: "0 10px",
  fontSize: 12.5,
  background: "var(--surface-alt)",
  color: "var(--text-soft)",
  cursor: "pointer",
  flexShrink: 0,
  whiteSpace: "nowrap",
};

const dropdownButtonStyle: React.CSSProperties = {
  ...inputStyle,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  cursor: "pointer",
  textAlign: "left",
};

const stepperButtonStyle: React.CSSProperties = {
  width: 28,
  flex: 1,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  border: "none",
  background: "var(--surface-alt)",
  color: "var(--text-soft)",
  fontSize: 9,
  lineHeight: 1,
  cursor: "pointer",
};

const sectionStyle: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 10,
  background: "var(--surface)",
};

const sectionSummaryStyle: React.CSSProperties = {
  fontWeight: 700,
  fontSize: 13,
  cursor: "pointer",
  padding: "12px 16px",
};

const primaryButtonStyle: React.CSSProperties = {
  background: "var(--green-fill)",
  color: "var(--on-green)",
  border: "none",
  borderRadius: 8,
  padding: "10px 16px",
  fontSize: 13.5,
  fontWeight: 700,
  cursor: "pointer",
  alignSelf: "flex-start",
};
