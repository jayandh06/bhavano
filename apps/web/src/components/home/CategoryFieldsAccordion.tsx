import { createContext, Fragment, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { ListingCategory, TransactionType } from "@bhavano/types";
import type { FieldDef, FieldOption, FieldSection, ListingCompleteness } from "@bhavano/types/categoryFields";
import {
  categoryFieldsFor,
  fieldIsVisible,
  groupFieldsBySection,
  groupSectionFields,
  listingCompleteness,
  pruneHiddenAttributes,
  SECTION_LABELS,
  SECTION_ORDER,
  sectionOrderFor,
} from "@bhavano/types/categoryFields";
import { clampDigits } from "@bhavano/types/listingLimits";
import { issueCountForFields, type DetailsIssue } from "@bhavano/types/postDetailsIssues";
import { POSTED_BY_FORM_LABEL, POSTED_BY_FORM_OPTIONS } from "@bhavano/types/sellerType";
import { AREA_UNIT_LABELS, type AreaUnit } from "@bhavano/types/areaUnit";
import { fieldClass, labelClass } from "@/lib/formStyles";
import type { RequiredState } from "@/lib/requiredFieldState";
import { SelectField } from "./SelectField";
import { useClickOutside } from "@/lib/useClickOutside";
import { Icon, isIconName } from "./Icon";
import { useMarket } from "@/lib/useMarket";
import { marketAreaUnits } from "@bhavano/types/market";
import {
  SCHOOL_DISTRICT_CHANGED_NOTE,
  SCHOOL_LIST_OF,
  SCHOOL_FORM_NOTE,
  SCHOOL_LIST_CREDIT,
  SCHOOL_LIST_CREDIT_URL,
  SCHOOL_LOOKUP_FAILED_NOTE,
  type SchoolListsDto,
} from "@bhavano/types/assignedSchools";
import { SchoolPicker } from "./SchoolPicker";
import { useSchoolLists } from "./useSchoolLists";

/** Half of the stacked arrow column beside a counter's value — no border or radius of its own,
 * since the wrapper supplies the frame. */
const stepperButtonClass =
  "w-8 flex-1 flex items-center justify-center border-0 bg-surface-alt text-text-soft text-[9px] leading-none cursor-pointer hover:text-green disabled:opacity-35 disabled:cursor-default disabled:hover:text-text-soft";

/** `number` fields are whole counts (the BFF rejects anything else), so a sign or a decimal part
 * is dropped as it's typed rather than rejected on Post ad. */
function sanitizeWholeNumber(value: string): string {
  return value.replace(/[.,].*$/, "").replace(/\D/g, "");
}

/** A `decimal` number field (a percentage) keeps one "." and at most 2 places after it — the
 * same shape the BFF accepts. */
function sanitizeDecimal(value: string): string {
  const [whole, ...rest] = value.replace(/,/g, ".").replace(/[^\d.]/g, "").split(".");
  return rest.length === 0 ? whole : `${whole}.${rest.join("").slice(0, 2)}`;
}

/** The browser's `min` doesn't stop anyone typing below it: "0" total floors reached the BFF's
 * "at least 1" check and failed the post. Raised to the minimum when the box is left instead. */
function raiseToMin(value: string | string[] | undefined, min: number, onChange: (value: string) => void) {
  if (typeof value === "string" && value !== "" && Number(value) < min) onChange(String(min));
}

/** Truncates to at most `maxDigits` characters — HTML's `maxlength` doesn't apply to
 * `type="number"` inputs, so this is the only thing that actually stops someone typing a 3rd
 * digit into a count field that should never need one. */

/** Multi-select as a closed dropdown button that opens a checkbox list — same structural
 * pattern as `AreaFilter`/`BhkFilter` (toggle button, click-outside-to-close panel, checkbox
 * rows), just generic over any option list instead of URL-derived filter state. A native
 * `<select multiple>` needs a modifier key to pick more than one option and shows every option
 * at once regardless of how many are picked, which is why this replaces it here. */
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
  // Escape closes the list, from anywhere while it is open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const selectedSet = new Set(selected);
  const label =
    selected.length === 0
      ? "Select…"
      : selected.length === 1
        ? (options.find((opt) => opt.value === selected[0])?.label ?? selected[0])
        : `${selected.length} selected`;

  function toggle(value: string) {
    onChange(
      selectedSet.has(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value],
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`${fieldClass} flex items-center justify-between text-left cursor-pointer`}
      >
        <span className={selected.length === 0 ? "text-muted" : undefined}>
          {label}
        </span>
        <span className="text-[10px] text-muted ml-2">▾</span>
      </button>
      {open && (
        <div className="absolute top-[calc(100%+6px)] left-0 right-0 bg-surface border border-border rounded-[10px] p-2 shadow-raised z-50 max-h-[220px] overflow-y-auto">
          {options.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2 px-1 py-3 sm:py-[7px] text-[13px] text-text cursor-pointer"
            >
              <input
                type="checkbox"
                checked={selectedSet.has(opt.value)}
                onChange={() => toggle(opt.value)}
              />
              {opt.label}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

/** A `select` field is really a Yes/No question if its only two options are exactly
 * "yes"/"no" — those render as a toggle switch instead of a dropdown. */
export function isYesNoField(field: FieldDef): boolean {
  if (field.key === "fromBroker") return false;
  if (field.type !== "select" || field.options?.length !== 2) return false;
  const values = new Set(field.options.map((opt: FieldOption) => opt.value));
  return values.has("yes") && values.has("no");
}

/** Compact iOS-style switch — unset/anything other than "yes" reads as off, so a Yes/No field
 * defaults to "No" without needing to pre-fill `attributes` before the user touches it. */
function YesNoToggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (value: "yes" | "no") => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(checked ? "no" : "yes")}
      // The switch is drawn 22px tall; the invisible ::before makes the part a finger can hit 44px.
      className={`relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full border-0 cursor-pointer transition-colors before:content-[''] before:absolute before:-inset-x-1.5 before:-inset-y-[11px] ${
        checked ? "bg-green" : "bg-border"
      }`}
    >
      <span
        className={`inline-block h-[18px] w-[18px] transform rounded-full bg-surface shadow transition-transform ${
          checked ? "translate-x-[18px]" : "translate-x-[2px]"
        }`}
      />
    </button>
  );
}

/** "Posted by" as two named answers rather than a switch. A switch reads the same untouched and
 * switched off, but only the second one is an answer ("owner"), so sellers couldn't tell whether
 * they had said anything. Neither button is selected until they choose. */
function PostedByButtons({ value, onChange }: { value: string | string[] | undefined; onChange: (value: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {POSTED_BY_FORM_OPTIONS.map(({ value: optionValue, label }) => (
        <button
          key={optionValue}
          type="button"
          aria-pressed={value === optionValue}
          onClick={() => onChange(optionValue)}
          className={`text-center border-[1.5px] rounded-[10px] px-4 py-2.5 text-sm font-bold text-text cursor-pointer min-w-[112px] min-h-[44px] sm:min-h-0 ${
            value === optionValue ? "border-green bg-surface-alt" : "border-border bg-surface"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Three or four short choices read faster as buttons you can see than as a dropdown you have to open. */
function isChoiceButtons(field: FieldDef): boolean {
  return (
    field.type === "select" &&
    !!field.options &&
    field.options.length >= 3 &&
    field.options.length <= 4 &&
    field.options.every((o) => o.label.length <= 14)
  );
}

/** The district's pick lists, once the pin has been looked up. */
const SchoolListsContext = createContext<SchoolListsDto | null>(null);

/** Renders one field's input control — the same switch every category-field form in the app
 * needs (toggle / multi-select / select / number / text), factored out so it isn't copy-pasted
 * per consumer of `CATEGORY_FIELD_CONFIG`. */
export function CategoryFieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldDef;
  value: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
}) {
  const schoolLists = useContext(SchoolListsContext);
  const schoolList = schoolLists?.[SCHOOL_LIST_OF[field.key]];
  if (schoolList?.length) {
    return (
      <SchoolPicker
        label={field.label}
        value={typeof value === "string" ? value : ""}
        options={schoolList}
        maxLength={field.maxLength}
        onChange={onChange}
      />
    );
  }

  if (field.type === "area") {
    // The unit picker (when there is more than one) renders as its own adjacent grid cell —
    // see FieldRunBlock — not paired inline here, so this is just a plain number input.
    return (
      <input
        type="number"
        inputMode="decimal"
        min={field.min ?? 0}
        value={typeof value === "string" ? value : ""}
        onChange={(e) => onChange(e.target.value.replace(/-/g, ""))}
        placeholder={field.placeholder}
        className={fieldClass}
      />
    );
  }

  if (field.key === "fromBroker") return <PostedByButtons value={value} onChange={onChange} />;

  if (isYesNoField(field)) {
    return (
      <YesNoToggle checked={value === "yes"} onChange={onChange} />
    );
  }

  if (field.type === "multi-select") {
    return (
      <CheckboxDropdown
        options={field.options ?? []}
        selected={Array.isArray(value) ? value : []}
        onChange={onChange}
      />
    );
  }

  // A field that is not required can be cleared by tapping the chosen one again.
  if (isChoiceButtons(field) && field.options) {
    return (
      <div role="radiogroup" aria-label={field.label} className="flex flex-wrap gap-1.5">
        {field.options.map((opt) => {
          const selected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(selected && !field.required ? "" : opt.value)}
              className={`rounded-lg border px-3 py-2 min-h-[44px] sm:min-h-0 text-[13px] font-bold cursor-pointer ${
                selected ? "border-green bg-green/10 text-text" : "border-border bg-surface text-text-soft hover:border-green"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    );
  }

  if (field.type === "select") {
    // Full cell width even for short options, so a dropdown lines up with the boxes beside and below it.
    return (
      <SelectField value={typeof value === "string" ? value : ""} onChange={(e) => onChange(e.target.value)}>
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

  const maxValue =
    field.max ??
    (field.type === "number" && field.maxDigits !== undefined
      ? 10 ** field.maxDigits - 1
      : undefined);

  // Text rather than type="number": a number input reports "" while "1." is half-typed, which
  // would wipe the box on the way to "1.5".
  if (field.type === "number" && field.decimal) {
    return (
      <input
        type="text"
        inputMode="decimal"
        value={typeof value === "string" ? value : ""}
        onChange={(e) => onChange(sanitizeDecimal(e.target.value))}
        placeholder={field.placeholder}
        className={fieldClass}
      />
    );
  }

  // Always-visible −/+ buttons for small counts. `<input type="number">` spinners are not a
  // substitute: desktop browsers only reveal them on hover, and phones never show them at all,
  // so on the devices most posters use there was no visible way to change the number except the
  // keyboard.
  if (field.type === "number" && field.stepper) {
    const current = Number(typeof value === "string" && value !== "" ? value : 0);
    const min = field.min ?? 0;
    const max = maxValue ?? Number.MAX_SAFE_INTEGER;
    const step = (delta: number) => onChange(String(Math.min(max, Math.max(min, current + delta))));
    // Down on a blank counter answers with the lowest value, so a studio's 0 bedrooms needs no keyboard.
    const unanswered = field.startsBlank === true && (value === undefined || value === "");
    // One bordered control rather than three loose ones: the value and its arrows share a
    // frame, so a row of counters reads as a column of fields instead of a scatter of buttons.
    // Stacked up/down rather than −/+ on either side — the same shape as the spinner a browser
    // would draw, but visible on every device and in the app's own colours.
    return (
      <div data-req-frame className="flex w-full items-stretch border border-border rounded-[9px] bg-surface overflow-hidden">
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={maxValue}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(clampDigits(sanitizeWholeNumber(e.target.value), field.maxDigits))}
          onBlur={() => raiseToMin(value, min, onChange)}
          placeholder={field.placeholder}
          aria-label={field.label}
          className="min-w-0 flex-1 px-2 py-3 text-base sm:text-sm text-center bg-transparent text-text outline-none border-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        <div className="flex flex-col border-l border-border">
          <button
            type="button"
            aria-label={`Increase ${field.label}`}
            onClick={() => step(1)}
            disabled={current >= max}
            className={stepperButtonClass}
          >
            ▲
          </button>
          <button
            type="button"
            aria-label={`Decrease ${field.label}`}
            onClick={() => step(-1)}
            disabled={current <= min && !unanswered}
            className={`${stepperButtonClass} border-t border-border`}
          >
            ▼
          </button>
        </div>
      </div>
    );
  }

  // Every box fills its grid cell, whatever its digit limit, so the fields in a group line up on both edges.
  return (
    <input
      type={field.type === "number" ? "number" : "text"}
      inputMode={field.type === "number" ? "numeric" : undefined}
      min={field.type === "number" ? (field.min ?? 0) : undefined}
      max={maxValue}
      value={typeof value === "string" ? value : ""}
      onChange={(e) =>
        onChange(
          field.type === "number"
            ? clampDigits(sanitizeWholeNumber(e.target.value), field.maxDigits)
            : e.target.value,
        )
      }
      onBlur={field.type === "number" ? () => raiseToMin(value, field.min ?? 0, onChange) : undefined}
      maxLength={field.maxLength}
      aria-label={field.format ? field.label : undefined}
      placeholder={field.placeholder}
      className={fieldClass}
    />
  );
}

type FieldRun =
  | { kind: "standalone"; fields: FieldDef[] }
  | { kind: "chain"; fields: FieldDef[] };

/** Splits a section's fields into runs, keeping a `dependsOn` chain (e.g. "Posted by Broker / Agent" →
 * "Has brokerage fee" → "Brokerage fee") together as one block instead of scattering the toggle
 * into a shared toggle grid and the amount field into a shared number grid elsewhere in the
 * section — a chain is one decision with a follow-up, so it should read as one, not get split
 * apart by field type. Fields with no chain partner in this section stay batched together for
 * grid density, same as before. */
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
  // What an amenity opens (a pool's type) goes under all the switches, which stay one checklist.
  const amenityFollowUps: FieldDef[] = [];
  for (const root of roots) {
    const chain = collectChain(root);
    if (chain.length === 1 || root.section === "amenities") {
      standaloneRun.push(root);
      amenityFollowUps.push(...chain.slice(1));
      continue;
    }
    if (standaloneRun.length > 0) {
      runs.push({ kind: "standalone", fields: standaloneRun });
      standaloneRun = [];
    }
    runs.push({ kind: "chain", fields: chain });
  }
  if (standaloneRun.length > 0) runs.push({ kind: "standalone", fields: standaloneRun });
  if (amenityFollowUps.length > 0) runs.push({ kind: "chain", fields: amenityFollowUps });
  return runs;
}

/** What the Details step wants shown on the fields: a message under a field, a ring on the one it just scrolled
 * to, and a callback when focus leaves a field (so the wizard can start showing that field's problem). Keyed by
 * the field's attribute key. */
export interface FieldFeedback {
  errors: Record<string, string>;
  highlightKey: string | null;
  onBlurField: (key: string) => void;
  /** Everything still wrong on the step, so each section header can say how many of its fields are left. */
  issues?: DetailsIssue[];
  /** How each required field is drawn, keyed by field key: a soft red border while empty, solid red when it has a problem on screen, green
   * once it is filled (see `requiredFieldState.ts`). Only given on the redesigned form; without it fields keep their plain border. */
  states?: Record<string, RequiredState>;
}

/** Gives one field an address for "scroll to it" (`post-field-attr:<key>`), reports when focus leaves it, and
 * shows its message. Adds no extra box when there is nothing to show. */
function FieldFrame({
  fieldKey,
  feedback,
  className,
  children,
}: {
  fieldKey: string;
  feedback?: FieldFeedback;
  className?: string;
  children: ReactNode;
}) {
  const error = feedback?.errors[fieldKey];
  const highlighted = feedback?.highlightKey === fieldKey;
  return (
    <div
      id={`post-field-attr:${fieldKey}`}
      data-req={feedback?.states?.[fieldKey]}
      className={[className, highlighted ? "rounded-[10px] ring-2 ring-danger ring-offset-2 ring-offset-surface" : ""]
        .filter(Boolean)
        .join(" ")}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) feedback?.onBlurField(fieldKey);
      }}
    >
      {children}
      {error && (
        <p role="alert" className="text-xs text-danger mt-1 mb-0">
          {error}
        </p>
      )}
    </div>
  );
}

/** Renders one run from `groupFieldsByChain`: its Yes/No switches in one grid, then its other fields in another. Both grids use the
 * same column count everywhere (two on a phone, three from `sm` up), so the fields of every group line up with the group above and
 * below instead of each section picking its own layout. */
function FieldRunBlock({
  run,
  attributes,
  onChange,
  onUnitChange,
  fieldNote,
  feedback,
}: {
  run: FieldRun;
  attributes: Record<string, string | string[]>;
  onChange: (field: FieldDef, value: string | string[]) => void;
  onUnitChange: (field: FieldDef, unit: string) => void;
  fieldNote?: { key: string; text: string } | null;
  feedback?: FieldFeedback;
}) {
  const market = useMarket();
  // A chain keeps its order (the question, then what it opens), so its switches stay in the one grid with its other fields; a run of
  // unrelated fields puts its switches together first, which reads as a tidy checklist.
  const toggleFields = run.kind === "chain" ? [] : run.fields.filter(isYesNoField);
  const otherFields = run.kind === "chain" ? run.fields : run.fields.filter((field) => !isYesNoField(field));
  return (
    <div className="flex flex-col gap-3">
      {toggleFields.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-3">
          {toggleFields.map((field) => (
            <FieldFrame key={field.key} fieldKey={field.key} feedback={feedback}>
              <CategoryField
                field={field}
                value={attributes[field.key]}
                onChange={(value) => onChange(field, value)}
              />
            </FieldFrame>
          ))}
        </div>
      )}
      {otherFields.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-4 items-start">
          {otherFields.map((field) => {
            // The unit dropdown (Plot/Commercial's Area field only) gets its own adjacent grid
            // cell — see AreaUnitField — instead of being paired inline inside this one.
            const isMultiUnitArea = field.type === "area" && marketAreaUnits(market.id, field.units).length > 1;
            return (
              <Fragment key={field.key}>
                <FieldFrame
                  fieldKey={field.key}
                  feedback={feedback}
                  className={
                    isYesNoField(field)
                      ? // A switch in a chain gets a row of its own (a third wide from sm up, so it sits next to its label), and the
                        // field it opens starts the row below it.
                        "col-span-full sm:max-w-[calc(33.333%-0.5rem)]"
                      : field.type === "multi-select" || field.key === "fromBroker" || (field.type === "text" && !field.compact)
                        ? "col-span-full"
                        : isChoiceButtons(field)
                          ? // Three or four buttons wrap in one column, on a phone and on a desktop alike.
                            "col-span-2"
                          : field.format === "schoolName"
                            ? // School names are long: a row each on a phone.
                              "col-span-full sm:col-span-1"
                            : undefined
                  }
                >
                  <CategoryField
                    field={field}
                    value={attributes[field.key]}
                    onChange={(value) => onChange(field, value)}
                    note={fieldNote?.key === field.key ? fieldNote.text : undefined}
                  />
                </FieldFrame>
                {isMultiUnitArea && (
                  <AreaUnitField
                    field={field}
                    unit={(attributes[`${field.key}Unit`] as AreaUnit | undefined) ?? "sqft"}
                    onChange={(unit) => onUnitChange(field, unit)}
                  />
                )}
              </Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** One field's label + input. A Yes/No field pairs its label with the toggle inline on the same
 * row (the toggle is compact enough to share the row); every other field keeps the label
 * stacked above the input. Labels always truncate to one line rather than wrapping — `title`
 * carries the full text for anything long enough to actually get clipped. */
export function CategoryField({
  field,
  value,
  onChange,
  note,
}: {
  field: FieldDef;
  value: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
  note?: string;
}) {
  const labelText = (
    <>
      {isIconName(field.iconName) && <Icon name={field.iconName} className="mr-1.5 text-muted" />}
      {field.key === "fromBroker" ? POSTED_BY_FORM_LABEL : field.label}
      {field.required && <span className="text-danger"> *</span>}
    </>
  );

  if (isYesNoField(field)) {
    return (
      <div className="flex items-center justify-between gap-2">
        <label
          className="text-[13px] font-bold text-text-soft truncate"
          title={field.label}
        >
          {labelText}
        </label>
        <CategoryFieldInput field={field} value={value} onChange={onChange} />
      </div>
    );
  }

  return (
    <div>
      <label className={`${labelClass} truncate`} title={field.label}>
        {labelText}
      </label>
      <CategoryFieldInput field={field} value={value} onChange={onChange} />
      {note && <p className="text-xs text-muted mt-1 mb-0">{note}</p>}
    </div>
  );
}

/** The unit dropdown for an `type: "area"` field with more than one allowed unit — rendered as
 * its own grid cell right beside the field it belongs to (see FieldRunBlock), not paired inline
 * with the number input, so it can take an equal share of the row's width instead of a fixed
 * 130px slice of whatever the number input didn't use. */
export function AreaUnitField({
  field,
  unit,
  onChange,
}: {
  field: FieldDef;
  unit: AreaUnit;
  onChange: (unit: string) => void;
}) {
  const market = useMarket();
  const units = marketAreaUnits(market.id, field.units);
  return (
    <div>
      <label className={`${labelClass} truncate`} title="Unit">
        Unit
      </label>
      <SelectField value={unit} onChange={(e) => onChange(e.target.value)}>
        {units.map((u) => (
          <option key={u} value={u}>
            {AREA_UNIT_LABELS[u]}
          </option>
        ))}
      </SelectField>
    </div>
  );
}

/** "Add 3 more details" — a bar over the optional specifics a buyer filters on. Purely a nudge: it
 * never blocks posting, and the required fields are not part of it. */
function CompletenessMeter({ completeness }: { completeness: ListingCompleteness }) {
  const { percent, missing } = completeness;
  const done = missing.length === 0;
  return (
    <div className="border border-border rounded-[10px] bg-surface px-4 py-3">
      <div className="flex items-center justify-between gap-3 text-[13px]">
        <span className="font-bold text-text">
          {done ? "Complete listing — nothing left to add" : `Listing ${percent}% complete`}
        </span>
        {!done && (
          <span className="text-muted">
            {missing.length} more {missing.length === 1 ? "detail" : "details"} helps buyers find it
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Listing completeness"
        className="mt-2 h-1.5 rounded-full bg-border overflow-hidden"
      >
        <div className="h-full bg-green transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      {!done && (
        <p className="text-xs text-muted mt-2 mb-0">
          Still blank: {missing.slice(0, 4).join(", ")}
          {missing.length > 4 ? ` and ${missing.length - 4} more` : ""}
        </p>
      )}
    </div>
  );
}

/** Groups a category's fields into accordion sections (expanded by default) and hides any
 * field whose Y/N (or other) `dependsOn` condition isn't currently met — e.g. "Brokerage fee"
 * only appears once "Posted by Broker / Agent" is answered "Yes". Single source of truth for this is
 * `CATEGORY_FIELD_CONFIG` in `@bhavano/types/categoryFields`, shared with the edit-listing form
 * and the listing detail page so all three agree on what's visible. */
export function CategoryFieldsAccordion({
  category,
  transactionType,
  attributes,
  onAttributesChange,
  sectionExtras,
  fieldNote,
  feedback,
  schoolLocation,
  savedSchoolLocation,
}: {
  category: ListingCategory;
  transactionType: TransactionType;
  attributes: Record<string, string | string[]>;
  onAttributesChange: (
    updater: (
      prev: Record<string, string | string[]>,
    ) => Record<string, string | string[]>,
  ) => void;
  /** Extra content rendered at the top of a given section's box, above its dynamic fields —
   * e.g. the wizard folds its (non-category-specific) Price/Price Qualifier inputs into the
   * top of "pricing" this way rather than duplicating the section-box chrome for them. */
  sectionExtras?: Partial<Record<FieldSection, ReactNode>>;
  /** A muted line under one field's input — e.g. what a brokerage % comes to in rupees. */
  fieldNote?: { key: string; text: string } | null;
  /** Messages, highlight and blur callback for the Details step. Omitted by the edit form. */
  feedback?: FieldFeedback;
  /** The map pin, for the school district and its pick lists where this form asks about schools. */
  schoolLocation?: { lat: number; lng: number } | null;
  /** The pin already saved on the listing being edited (see `useSchoolLists`). */
  savedSchoolLocation?: { lat: number; lng: number } | null;
}) {
  const market = useMarket();
  const visibleFields = categoryFieldsFor(category, market.id).filter(
    (field) => fieldIsVisible(field, transactionType, attributes, market.id),
  );
  const completeness = listingCompleteness(category, transactionType, attributes, market.id);
  const fieldSections = groupFieldsBySection(visibleFields, market.id);
  const schools = useSchoolLists({
    enabled: visibleFields.some((field) => field.section === "schools"),
    location: schoolLocation,
    savedLocation: savedSchoolLocation,
    attributes,
    onAttributesChange,
  });
  // A category can have no field of its own in a given section (e.g. pg/coworking have no
  // category-specific "pricing" field — no maintenance fee, no brokerage) while a caller still
  // passes a sectionExtras entry for it (PostAdWizard/EditListingForm fold the shared Price/Price
  // qualifier inputs into "pricing" this way). groupFieldsBySection alone would drop that
  // section's box entirely, silently hiding the extra along with it — so any section named in
  // sectionExtras gets a (possibly field-less) box of its own too.
  const extraOnlySections = SECTION_ORDER.filter(
    (section) => sectionExtras?.[section] && !fieldSections.some((s) => s.section === section),
  ).map((section) => ({ section, label: SECTION_LABELS[section], fields: [] as FieldDef[] }));
  const orderIndex = (section: FieldSection | "other") =>
    section === "other" ? SECTION_ORDER.length : sectionOrderFor(market.id).indexOf(section);
  const sections = [...fieldSections, ...extraOnlySections].sort(
    (a, b) => orderIndex(a.section) - orderIndex(b.section),
  );

  function setFieldValue(field: FieldDef, value: string | string[]) {
    onAttributesChange((prev) =>
      pruneHiddenAttributes(category, transactionType, {
        ...prev,
        [field.key]: value,
      }, market.id),
    );
  }

  function setFieldUnit(field: FieldDef, unit: string) {
    onAttributesChange((prev) =>
      pruneHiddenAttributes(category, transactionType, {
        ...prev,
        [`${field.key}Unit`]: unit,
      }, market.id),
    );
  }

  return (
    // Capped like Title's own max-w-[720px] in PostAdWizard/EditListingForm — a bit wider since
    // this holds multi-column grids of short fields rather than one text input, but without a
    // cap a page-width container (both callers now full-width, max-w-[1280px]) stretched every
    // section's box to match — comically wide for a numeric field, and just as bad for a
    // col-span-full one (multi-select/text — see FieldRunBlock below), which then filled the
    // entire page width for something like "Preferred tenant type"'s checkbox dropdown.
    <SchoolListsContext.Provider value={schools.lists}>
      <div className="flex flex-col gap-3 max-w-[820px]">
        {completeness.total > 0 && <CompletenessMeter completeness={completeness} />}
        {sections.map(({ section, label, fields }) => (
          <details
            key={section}
            open
            className="border border-border rounded-[10px] bg-surface"
          >
            <summary className="font-bold text-[13px] text-text cursor-pointer px-4 py-3">
              {label}
              {(() => {
                if (!feedback?.issues) return null;
                const left = issueCountForFields(feedback.issues, fields.map((f) => f.key), section === "pricing");
                return left > 0 ? (
                  <span className="ml-2 rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-bold text-danger">{left} left</span>
                ) : fields.some((f) => f.required) || section === "pricing" ? (
                  <span className="ml-2 rounded-full bg-green/10 px-2 py-0.5 text-[11px] font-bold text-green">&#10003;</span>
                ) : null;
              })()}
            </summary>
            {(() => {
              const extra = section !== "other" ? sectionExtras?.[section] : undefined;
              return (
                <div className="flex flex-col gap-4 px-4 pb-4">
                  {extra}
                  {section === "schools" && (
                    <div aria-live="polite" className="flex flex-col gap-1 text-[12px] text-muted">
                      <p className="m-0">{SCHOOL_FORM_NOTE}</p>
                      {schools.loading && <p className="m-0">Looking up the school district…</p>}
                      {schools.cleared && <p className="m-0 font-bold text-text">{SCHOOL_DISTRICT_CHANGED_NOTE}</p>}
                      {schools.failed && fields.some((field) => attributes[field.key]) && (
                        <p className="m-0 font-bold text-text">{SCHOOL_LOOKUP_FAILED_NOTE}</p>
                      )}
                    </div>
                  )}
                  {groupSectionFields(section, fields, market.id).map((group, i) => (
                    <div
                      key={group.id}
                      role={group.label ? "group" : undefined}
                      aria-label={group.label ?? undefined}
                      className={`flex flex-col gap-3 ${group.label && (i > 0 || extra) ? "border-t border-border pt-4" : ""}`}
                    >
                      {group.label && (
                        <div className="text-[11.5px] font-bold uppercase tracking-[0.05em] text-muted">{group.label}</div>
                      )}
                      {groupFieldsByChain(group.fields).map((run) => (
                        <FieldRunBlock
                          key={run.fields[0].key}
                          run={run}
                          attributes={attributes}
                          onChange={setFieldValue}
                          onUnitChange={setFieldUnit}
                          fieldNote={fieldNote}
                          feedback={feedback}
                        />
                      ))}
                    </div>
                  ))}
                  {section === "schools" && schools.lists && Object.keys(SCHOOL_LIST_OF).some((key) => schools.lists?.[SCHOOL_LIST_OF[key]].length) && (
                    <a href={SCHOOL_LIST_CREDIT_URL} target="_blank" rel="noopener noreferrer" className="text-[11px] text-muted underline">
                      {SCHOOL_LIST_CREDIT}
                    </a>
                  )}
                </div>
              );
            })()}
          </details>
        ))}
      </div>
    </SchoolListsContext.Provider>
  );
}
