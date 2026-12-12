import { useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { ListingCategory, TransactionType } from "@bhavano/types";
import {
  CATEGORY_FIELD_CONFIG,
  categoryFieldsFor,
  fieldIsVisible,
  groupFieldsBySection,
  groupSectionFields,
  listingCompleteness,
  SECTION_LABELS,
  SECTION_ORDER,
  type FieldSection,
  sectionOrderFor,
} from "@bhavano/types/categoryFields";
import { AREA_UNIT_LABELS, type AreaUnit } from "@bhavano/types/areaUnit";
import { POSTED_BY_FORM_LABEL, POSTED_BY_FORM_OPTIONS } from "@bhavano/types/sellerType";
import { BottomSheetModal, BottomSheetView } from "@gorhom/bottom-sheet";
import { useAppTheme } from "../../theme/ThemeContext";
import { Icon } from "../Icon";
import { CompletenessMeter } from "./CompletenessMeter";
import { useMarket } from "../../lib/market";
import { marketAreaUnits } from "@bhavano/types/market";
import { useSchoolLists } from "../../lib/useSchoolLists";
import { SchoolSection } from "./SchoolSection";

type FieldConfig = (typeof CATEGORY_FIELD_CONFIG)[ListingCategory][number];
type Attributes = Record<string, string | string[]>;

/** Same three predicates PostAdWizard.tsx keeps for its own copy of this field grid — not shared
 * across the two (see this file's own top-of-module comment) so each stays free to diverge if a
 * step ever needs to, same as web's CategoryFieldsAccordion staying independent of PostAdWizard's
 * inline rendering before that got extracted there too. */
function isSegmented(field: FieldConfig): boolean {
  return (
    field.type === "select" &&
    !!field.options &&
    field.options.length <= 3 &&
    field.options.every((o) => o.label.length <= 12)
  );
}

function isCounter(field: FieldConfig): boolean {
  return field.type === "number" && (field.stepper === true || field.key.endsWith("Count"));
}

function maxCountFor(field: FieldConfig): number {
  return 10 ** (field.maxDigits ?? 2) - 1;
}

function digitsOnly(value: string): string {
  return value.replace(/[^0-9]/g, "");
}

/** Unlike every other numeric field here (counts, prices — always whole numbers), an area value
 * is routinely a decimal ("2.5 acres") — this keeps digits and at most one decimal point instead
 * of `digitsOnly`'s all-digits rule. */
function sanitizeAreaInput(value: string): string {
  const cleaned = value.replace(/[^0-9.]/g, "");
  const firstDot = cleaned.indexOf(".");
  if (firstDot === -1) return cleaned;
  return cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, "");
}

function clampDigits(value: string, maxDigits: number | undefined): string {
  return maxDigits === undefined ? value : value.slice(0, maxDigits);
}

/** The category-specific attribute grid — grouped-by-section counters/segmented controls/select
 * sheets/text inputs — shared by PostAdWizard's "details" step and the edit screen
 * (app/my-listings/[id]/edit.tsx). Pulled out on the edit screen's account rather than duplicated
 * a second time inline, mirroring how apps/web factors the identical UI into
 * CategoryFieldsAccordion for its own PostAdWizard/EditListingForm split. Renders the field grid
 * plus its own option-picker sheet; `sectionExtras` folds the caller's own Price/Price qualifier
 * inputs into the top of "pricing"'s box — same division and same prop name web's
 * CategoryFieldsAccordion draws — rather than leaving them to render in a separate, unlabelled
 * spot elsewhere on the screen. */
export function CategoryFieldsForm({
  category,
  transactionType,
  attributes,
  onAttributesChange,
  sectionExtras,
  fieldNote,
  schoolLocation,
  savedSchoolLocation,
}: {
  category: ListingCategory;
  transactionType: TransactionType;
  attributes: Attributes;
  onAttributesChange: (updater: (prev: Attributes) => Attributes) => void;
  sectionExtras?: Partial<Record<FieldSection, ReactNode>>;
  /** A muted line under one field's input — e.g. what a brokerage % comes to in rupees. */
  fieldNote?: { key: string; text: string } | null;
  /** The map pin, for the school district and its pick lists where this form asks about schools. */
  schoolLocation?: { lat: number; lng: number } | null;
  /** The pin already saved on the listing being edited (see `useSchoolLists`). */
  savedSchoolLocation?: { lat: number; lng: number } | null;
}) {
  const market = useMarket();
  const { colors } = useAppTheme();
  const optionSheetRef = useRef<BottomSheetModal>(null);
  const [openField, setOpenField] = useState<FieldConfig | null>(null);

  const visibleFields = categoryFieldsFor(category, market.id).filter((field) =>
    fieldIsVisible(field, transactionType, attributes, market.id),
  );
  const fieldSections = groupFieldsBySection(visibleFields, market.id);
  const schoolLookup = useSchoolLists({
    enabled: visibleFields.some((field) => field.section === "schools"),
    location: schoolLocation,
    savedLocation: savedSchoolLocation,
    attributes,
    onAttributesChange,
  });
  // A category can have no field of its own in a given section (e.g. pg/coworking have no
  // category-specific "pricing" field) while the caller still passes a sectionExtras entry for
  // it (the Price/Price qualifier inputs) — groupFieldsBySection alone would drop that section's
  // box entirely, silently hiding the extra along with it. Mirrors web's identical
  // extraOnlySections in CategoryFieldsAccordion.
  const extraOnlySections = SECTION_ORDER.filter(
    (section) => sectionExtras?.[section] && !fieldSections.some((s) => s.section === section),
  ).map((section) => ({ section, label: SECTION_LABELS[section], fields: [] as FieldConfig[] }));
  const orderIndex = (section: FieldSection | "other") =>
    section === "other" ? SECTION_ORDER.length : sectionOrderFor(market.id).indexOf(section);
  const sections = [...fieldSections, ...extraOnlySections].sort(
    (a, b) => orderIndex(a.section) - orderIndex(b.section),
  );

  function countLabel(field: FieldConfig): string {
    const raw = attributes[field.key];
    // A dash where nothing will be saved: a minimum above 0, or a counter that starts blank.
    if (typeof raw !== "string" || raw === "") return (field.min ?? 0) > 0 || field.startsBlank ? "-" : "0";
    return String(Number(raw) || 0);
  }

  // Never below the field's own minimum: "0" total floors fails the BFF's "at least 1" check.
  function bumpCount(field: FieldConfig, delta: number) {
    onAttributesChange((prev) => {
      const raw = prev[field.key];
      const min = field.min ?? 0;
      // Down on a blank counter answers with the lowest value where a blank shows as a dash (0 bedrooms for a studio).
      if ((typeof raw !== "string" || raw === "") && delta < 0) return field.startsBlank ? { ...prev, [field.key]: String(min) } : prev;
      const current = typeof raw === "string" ? Number(raw) || 0 : 0;
      const next = Math.min(maxCountFor(field), Math.max(min, current + delta));
      return { ...prev, [field.key]: String(next) };
    });
  }

  function toggleMulti(key: string, value: string) {
    onAttributesChange((prev) => {
      const current = Array.isArray(prev[key]) ? (prev[key] as string[]) : [];
      return {
        ...prev,
        [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
      };
    });
  }

  /** One field's label + control, as a `styles.attrCell` (two fit per row). Returns an array
   * rather than a single node so an `area` field with more than one allowed unit (Plot/Commercial
   * only) can render as two cells side by side — the number input and, right beside it, its own
   * Unit dropdown — instead of a unit picker squeezed inside the same cell as the number, which is
   * what pushed Dimensions/Facing out of a clean two-per-row layout. The Unit dropdown reuses the
   * same collapsed-select sheet every other select/multi-select field opens, via a synthetic field
   * whose `key` is the real field's own sibling `${field.key}Unit` attribute — the sheet reads/
   * writes that key with no special-casing. */
  function renderFieldCells(field: FieldConfig): ReactNode[] {
    const segmented = isSegmented(field);
    const counter = isCounter(field);
    const selectedOption = field.options?.find((o) => o.value === attributes[field.key]);
    const chosen = Array.isArray(attributes[field.key]) ? (attributes[field.key] as string[]) : [];
    const summaryLabel =
      field.type === "multi-select"
        ? field.options
            ?.filter((o) => chosen.includes(o.value))
            .map((o) => o.label)
            .join(", ") || null
        : (selectedOption?.label ?? null);

    const cells: ReactNode[] = [
      <View key={field.key} style={styles.attrCell}>
        <Text style={[styles.label, { color: colors.textSoft }]} numberOfLines={1}>
          {field.key === "fromBroker" ? POSTED_BY_FORM_LABEL : field.label}
          {field.required ? " *" : ""}
        </Text>
        {field.type === "area" ? (
          <TextInput
            value={typeof attributes[field.key] === "string" ? (attributes[field.key] as string) : ""}
            onChangeText={(v) => onAttributesChange((prev) => ({ ...prev, [field.key]: sanitizeAreaInput(v) }))}
            keyboardType="decimal-pad"
            placeholder={field.placeholder}
            placeholderTextColor={colors.muted}
            style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
          />
        ) : counter ? (
          <View style={[styles.counter, { borderColor: colors.border }]}>
            <Pressable
              onPress={() => bumpCount(field, -1)}
              hitSlop={8}
              style={[styles.counterButton, { borderRightWidth: 1, borderRightColor: colors.border }]}
            >
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700" }}>−</Text>
            </Pressable>
            {/* Typable, like the posting form: a building's 200 parking spaces cannot be tapped in. */}
            <TextInput
              value={countLabel(field) === "-" ? "" : countLabel(field)}
              onChangeText={(v) =>
                onAttributesChange((prev) => ({ ...prev, [field.key]: clampDigits(digitsOnly(v), field.maxDigits ?? 2) }))
              }
              keyboardType="number-pad"
              selectTextOnFocus
              placeholder="-"
              placeholderTextColor={colors.muted}
              accessibilityLabel={field.label}
              style={{ color: colors.text, fontSize: 15, fontWeight: "700", flex: 1, textAlign: "center", padding: 0 }}
            />
            <Pressable
              onPress={() => bumpCount(field, 1)}
              hitSlop={8}
              style={[styles.counterButton, { borderLeftWidth: 1, borderLeftColor: colors.border }]}
            >
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: "700" }}>+</Text>
            </Pressable>
          </View>
        ) : segmented ? (
          <View style={[styles.segmented, { borderColor: colors.border }]}>
            {(field.key === "fromBroker" ? POSTED_BY_FORM_OPTIONS : (field.options ?? [])).map((opt, i) => {
              const selected = attributes[field.key] === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => onAttributesChange((prev) => ({ ...prev, [field.key]: opt.value }))}
                  style={[
                    styles.segment,
                    i > 0 && { borderLeftWidth: 1, borderLeftColor: colors.border },
                    selected && { backgroundColor: colors.green },
                  ]}
                >
                  <Text
                    style={{ color: selected ? colors.onGreen : colors.text, fontSize: 12.5, fontWeight: "700" }}
                    numberOfLines={1}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : field.type === "multi-select" || field.type === "select" ? (
          <Pressable
            onPress={() => {
              setOpenField(field);
              optionSheetRef.current?.present();
            }}
            style={[styles.readOnlyRow, { borderColor: colors.border, backgroundColor: colors.surface }]}
          >
            <Text
              style={{ color: summaryLabel ? colors.text : colors.muted, fontSize: 13.5, flex: 1 }}
              numberOfLines={1}
            >
              {summaryLabel ?? "Select…"}
            </Text>
            <Icon name="chevronDown" size={13} color={colors.muted} />
          </Pressable>
        ) : (
          <TextInput
            value={typeof attributes[field.key] === "string" ? (attributes[field.key] as string) : ""}
            onChangeText={(v) => onAttributesChange((prev) => ({ ...prev, [field.key]: sanitizeFieldInput(field, v) }))}
            keyboardType={field.type === "number" ? (field.decimal ? "decimal-pad" : "number-pad") : "default"}
            maxLength={field.maxLength}
            placeholder={field.placeholder}
            placeholderTextColor={colors.muted}
            style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
          />
        )}
        {fieldNote?.key === field.key && (
          <Text style={{ color: colors.muted, fontSize: 11.5, marginTop: 4 }}>{fieldNote.text}</Text>
        )}
      </View>,
    ];

    const unitOptions = field.type === "area" ? marketAreaUnits(market.id, field.units) : [];
    if (unitOptions.length > 1) {
      const currentUnit = (attributes[`${field.key}Unit`] as AreaUnit | undefined) ?? "sqft";
      const unitField: FieldConfig = {
        key: `${field.key}Unit`,
        label: "Unit",
        type: "select",
        options: unitOptions.map((u) => ({ value: u, label: AREA_UNIT_LABELS[u] })),
      };
      cells.push(
        <View key={`${field.key}-unit`} style={styles.attrCell}>
          <Text style={[styles.label, { color: colors.textSoft }]} numberOfLines={1}>
            Unit
          </Text>
          <Pressable
            onPress={() => {
              setOpenField(unitField);
              optionSheetRef.current?.present();
            }}
            style={[styles.readOnlyRow, { borderColor: colors.border, backgroundColor: colors.surface }]}
          >
            <Text style={{ color: colors.text, fontSize: 13.5, flex: 1 }} numberOfLines={1}>
              {AREA_UNIT_LABELS[currentUnit]}
            </Text>
            <Icon name="chevronDown" size={13} color={colors.muted} />
          </Pressable>
        </View>,
      );
    }

    return cells;
  }

  const completeness = listingCompleteness(category, transactionType, attributes, market.id);

  return (
    <>
      <CompletenessMeter completeness={completeness} />
      {sections.map(({ section, label, fields }) => (
        <View key={section}>
          <Text
            style={[
              styles.sectionHeading,
              { color: colors.green, backgroundColor: colors.surfaceAlt, borderLeftColor: colors.green },
            ]}
          >
            {label}
          </Text>
          {section !== "other" && sectionExtras?.[section]}
          {section === "schools" ? (
            <SchoolSection fields={fields} attributes={attributes} onAttributesChange={onAttributesChange} lookup={schoolLookup} />
          ) : (
            groupSectionFields(section, fields, market.id).map((group, i) => (
              <View key={group.id} style={group.label && i > 0 ? [styles.attrGroup, { borderTopColor: colors.border }] : undefined}>
                {group.label && <Text style={[styles.attrGroupHeading, { color: colors.muted }]}>{group.label}</Text>}
                <View style={styles.attrGrid}>{group.fields.flatMap(renderFieldCells)}</View>
              </View>
            ))
          )}
        </View>
      ))}

      <BottomSheetModal
        ref={optionSheetRef}
        snapPoints={["50%"]}
        backgroundStyle={{ backgroundColor: colors.surface }}
        onDismiss={() => setOpenField(null)}
      >
        <BottomSheetView style={styles.optionSheet}>
          <Text style={[styles.optionSheetTitle, { color: colors.text }]}>{openField?.label}</Text>
          {openField?.options?.map((opt) => {
            const multi = openField.type === "multi-select";
            const current = attributes[openField.key];
            const selected = multi
              ? Array.isArray(current) && current.includes(opt.value)
              : current === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => {
                  if (multi) {
                    toggleMulti(openField.key, opt.value);
                  } else {
                    onAttributesChange((prev) => ({ ...prev, [openField.key]: opt.value }));
                    optionSheetRef.current?.dismiss();
                  }
                }}
                style={styles.optionRow}
              >
                <Text style={{ color: colors.text, fontSize: 15, flex: 1 }}>{opt.label}</Text>
                {selected && <Icon name="check" size={15} color={colors.green} />}
              </Pressable>
            );
          })}
          {openField?.type === "multi-select" && (
            <Pressable
              onPress={() => optionSheetRef.current?.dismiss()}
              style={[styles.doneButton, { backgroundColor: colors.green }]}
            >
              <Text style={{ color: colors.onGreen, fontWeight: "700", fontSize: 14 }}>Done</Text>
            </Pressable>
          )}
        </BottomSheetView>
      </BottomSheetModal>
    </>
  );
}

/** Exported for the edit screen's plain (non-counter, non-select) text fields, which need the
 * same digit-clamping PostAdWizard applies — kept here rather than a third copy. */
export function sanitizeFieldInput(field: FieldConfig, value: string): string {
  if (field.type === "area") return sanitizeAreaInput(value);
  if (field.type !== "number") return value;
  if (field.decimal) {
    const [whole, fraction] = sanitizeAreaInput(value).split(".");
    return fraction === undefined ? whole : `${whole}.${fraction.slice(0, 2)}`;
  }
  return clampDigits(digitsOnly(value), field.maxDigits);
}

const styles = StyleSheet.create({
  sectionHeading: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    borderLeftWidth: 3,
    borderRadius: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginTop: 22,
    marginBottom: 10,
    overflow: "hidden",
  },
  // Two equal columns; a lone last field keeps its half width so the fields of a group line up. Same as PostAdWizard.
  attrGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  attrCell: { width: "48%" },
  attrGroup: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 16 },
  attrGroupHeading: { fontSize: 11.5, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginTop: 12 },
  label: { fontSize: 13, fontWeight: "700", marginTop: 14, marginBottom: 6 },
  counter: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 9, overflow: "hidden" },
  counterButton: { paddingVertical: 9, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
  segmented: { flexDirection: "row", borderWidth: 1, borderRadius: 9, overflow: "hidden" },
  segment: { flex: 1, paddingVertical: 10, paddingHorizontal: 6, alignItems: "center", justifyContent: "center" },
  readOnlyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 9,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  input: { borderWidth: 1, borderRadius: 9, paddingVertical: 12, paddingHorizontal: 14, fontSize: 14, minHeight: 44 },
  optionSheet: { paddingHorizontal: 20, paddingBottom: 24 },
  optionSheetTitle: { fontWeight: "700", fontSize: 17, marginBottom: 12 },
  optionRow: { flexDirection: "row", alignItems: "center", paddingVertical: 13 },
  doneButton: { borderRadius: 8, paddingVertical: 13, alignItems: "center", marginTop: 12 },
});
