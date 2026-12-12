"use client";

import { useState } from "react";
import type { ListingCategory } from "@bhavano/types";
import type { FieldDef, FieldOption } from "@bhavano/types/categoryFields";
import type { AreaUnit } from "@bhavano/types/areaUnit";
import { marketAreaUnits } from "@bhavano/types/market";
import { countChoices } from "@bhavano/types/guidedPost";
import { labelClass } from "@/lib/formStyles";
import { useMarket } from "@/lib/useMarket";
import { AreaUnitField, CategoryField, CategoryFieldInput, isYesNoField } from "./CategoryFieldsAccordion";

const chipClass = (on: boolean) =>
  `min-h-[44px] rounded-full border-[1.5px] px-4 py-2 text-[14px] font-bold cursor-pointer ${
    on ? "border-green bg-green/10 text-text" : "border-border bg-surface text-text-soft hover:border-green"
  }`;

/** More options than this and a dropdown is easier to scan than a wall of chips. */
const MAX_CHIPS = 10;

function ChoiceChips({
  label,
  options,
  value,
  clearable,
  onPick,
}: {
  label: string;
  options: FieldOption[];
  value: string | string[] | undefined;
  clearable: boolean;
  onPick: (value: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onPick(value === o.value && clearable ? "" : o.value)}
          className={chipClass(value === o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function CountField({
  field,
  choices,
  value,
  onChange,
}: {
  field: FieldDef;
  choices: FieldOption[];
  value: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
}) {
  const listed = choices.some((c) => c.value === value);
  const [more, setMore] = useState(value !== undefined && value !== "" && !listed);
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label={field.label} className="flex flex-wrap gap-2">
        {choices.map((c) => (
          <button
            key={c.value}
            type="button"
            role="radio"
            aria-checked={!more && value === c.value}
            onClick={() => {
              setMore(false);
              onChange(c.value);
            }}
            className={`${chipClass(!more && value === c.value)} min-w-[52px]`}
          >
            {c.label}
          </button>
        ))}
        <button
          type="button"
          role="radio"
          aria-checked={more}
          onClick={() => {
            setMore(true);
            if (listed) onChange("");
          }}
          className={chipClass(more)}
        >
          More
        </button>
      </div>
      {more && (
        <div className="max-w-[180px]">
          <CategoryFieldInput field={{ ...field, stepper: false, defaultValue: undefined, placeholder: undefined }} value={value} onChange={onChange} />
        </div>
      )}
    </div>
  );
}

/** One question's category fields, as things to tap where the answer is a choice and as the form's own inputs where it is not. */
export function GuidedFields({
  fields,
  category,
  attributes,
  errors,
  note,
  onField,
  onUnit,
}: {
  fields: FieldDef[];
  category: ListingCategory;
  attributes: Record<string, string | string[]>;
  /** Message per field key. */
  errors: Record<string, string>;
  note: { key: string; text: string } | null;
  /** `tapped` is true for a one-tap choice, so a card with nothing else on it can move on by itself. */
  onField: (field: FieldDef, value: string | string[], tapped: boolean) => void;
  onUnit: (field: FieldDef, unit: string) => void;
}) {
  const market = useMarket();
  // With one field the question above is its label.
  const alone = fields.length === 1;
  const yesNo = fields.filter((f) => isYesNoField(f) && !f.required);
  const rest = fields.filter((f) => !yesNo.includes(f));

  function control(field: FieldDef) {
    const value = attributes[field.key];
    const counts = countChoices(field, category, market.id);
    if (counts) return <CountField field={field} choices={counts} value={value} onChange={(v) => onField(field, v, false)} />;
    if (field.key === "fromBroker") {
      return <CategoryFieldInput field={field} value={value} onChange={(v) => onField(field, v, true)} />;
    }
    if (field.type === "select" && field.options && field.options.length <= MAX_CHIPS) {
      return (
        <ChoiceChips
          label={field.label}
          options={field.options}
          value={value}
          clearable={!field.required}
          onPick={(v) => onField(field, v, true)}
        />
      );
    }
    if (field.type === "multi-select" && field.options && field.options.length <= MAX_CHIPS * 2) {
      const picked = Array.isArray(value) ? value : [];
      return (
        <div role="group" aria-label={field.label} className="flex flex-wrap gap-2">
          {field.options.map((o) => {
            const on = picked.includes(o.value);
            return (
              <button
                key={o.value}
                type="button"
                aria-pressed={on}
                onClick={() => onField(field, on ? picked.filter((v) => v !== o.value) : [...picked, o.value], false)}
                className={chipClass(on)}
              >
                {on && <span aria-hidden="true">&#10003; </span>}
                {o.label}
              </button>
            );
          })}
        </div>
      );
    }
    return null;
  }

  return (
    <div className="flex flex-col gap-4">
      {rest.map((field) => {
        const value = attributes[field.key];
        const custom = control(field);
        const hasUnits = field.type === "area" && marketAreaUnits(market.id, field.units).length > 1;
        return (
          <div key={field.key} id={`post-field-attr:${field.key}`}>
            {custom ? (
              <>
                {!alone && field.key !== "fromBroker" && (
                  <div className={labelClass}>
                    {field.label}
                    {field.required && <span className="text-danger"> *</span>}
                  </div>
                )}
                {custom}
                {note?.key === field.key && <p className="text-xs text-muted mt-1 mb-0">{note.text}</p>}
              </>
            ) : (
              <div className={hasUnits ? "grid grid-cols-2 gap-3 max-w-[420px]" : "max-w-[420px]"}>
                <CategoryField
                  field={field}
                  value={value}
                  onChange={(v) => onField(field, v, false)}
                  note={note?.key === field.key ? note.text : undefined}
                />
                {hasUnits && (
                  <AreaUnitField
                    field={field}
                    unit={(attributes[`${field.key}Unit`] as AreaUnit | undefined) ?? "sqft"}
                    onChange={(unit) => onUnit(field, unit)}
                  />
                )}
              </div>
            )}
            {errors[field.key] && (
              <p role="alert" className="text-xs text-danger mt-1 mb-0">
                {errors[field.key]}
              </p>
            )}
          </div>
        );
      })}
      {yesNo.length > 0 && (
        <div>
          {rest.length > 0 && <div className={labelClass}>Tap what it has</div>}
          <div className="flex flex-wrap gap-2">
            {yesNo.map((field) => {
              const on = attributes[field.key] === "yes";
              return (
                <button
                  key={field.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onField(field, on ? "no" : "yes", false)}
                  className={chipClass(on)}
                >
                  {on && <span aria-hidden="true">&#10003; </span>}
                  {field.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
