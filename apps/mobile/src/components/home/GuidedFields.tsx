import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { ListingCategory } from "@bhavano/types";
import { AREA_UNIT_LABELS, type AreaUnit } from "@bhavano/types/areaUnit";
import type { FieldDef } from "@bhavano/types/categoryFields";
import { countChoices } from "@bhavano/types/guidedPost";
import { marketAreaUnits } from "@bhavano/types/market";
import { POSTED_BY_FORM_OPTIONS } from "@bhavano/types/sellerType";
import { useMarket } from "../../lib/market";
import { useAppTheme } from "../../theme/ThemeContext";
import { Icon } from "../Icon";
import { sanitizeFieldInput } from "./CategoryFieldsForm";

/** More options than this and the picker sheet is easier to scan than a wall of chips. */
const MAX_CHIPS = 10;

/** A choice to tap. `multi` is one of several that can be on together. */
export function GuidedChip({ label, on, multi = false, onPress }: { label: string; on: boolean; multi?: boolean; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={multi ? "checkbox" : "radio"}
      accessibilityState={{ checked: on }}
      style={[styles.chip, { borderColor: on ? colors.green : colors.border, backgroundColor: on ? colors.surfaceAlt : colors.surface }]}
    >
      {multi && on && <Icon name="check" size={14} color={colors.green} />}
      <Text style={{ color: on ? colors.text : colors.textSoft, fontSize: 14, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

function isYesNo(field: FieldDef): boolean {
  return (
    field.key !== "fromBroker" &&
    field.type === "select" &&
    field.options?.length === 2 &&
    field.options.every((o) => o.value === "yes" || o.value === "no")
  );
}

/** One question's category fields: things to tap where the answer is a choice, a box to type in where it is not. The phone's version of the
 * website's GuidedFields. */
export function GuidedFields({
  fields,
  category,
  attributes,
  errors,
  note,
  onField,
  onUnit,
  onOpenOptions,
  onFieldDone,
}: {
  fields: FieldDef[];
  category: ListingCategory;
  attributes: Record<string, string | string[]>;
  /** Messages on screen, by issue target ("attr:floor"). */
  errors: Record<string, string>;
  note: { key: string; text: string } | null;
  /** `tapped` is true for a one-tap choice, so a card with nothing else on it can move on by itself. */
  onField: (field: FieldDef, value: string | string[], tapped: boolean) => void;
  onUnit: (field: FieldDef, unit: AreaUnit) => void;
  /** Opens the form's own picker sheet, for a choice too long for chips. */
  onOpenOptions: (field: FieldDef) => void;
  /** Left a typed box: its message may show now. */
  onFieldDone: (key: string) => void;
}) {
  const market = useMarket();
  const { colors } = useAppTheme();
  // With one field the question above is its label.
  const alone = fields.length === 1;
  const yesNo = fields.filter((f) => isYesNo(f) && !f.required);
  const rest = fields.filter((f) => !yesNo.includes(f));

  function typed(field: FieldDef) {
    const value = attributes[field.key];
    return (
      <TextInput
        value={typeof value === "string" ? value : ""}
        onChangeText={(v) => onField(field, sanitizeFieldInput(field, v), false)}
        onBlur={() => onFieldDone(field.key)}
        accessibilityLabel={field.label}
        keyboardType={field.type === "area" || field.decimal ? "decimal-pad" : field.type === "number" ? "number-pad" : "default"}
        maxLength={field.maxLength}
        placeholder={field.placeholder}
        placeholderTextColor={colors.muted}
        style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
      />
    );
  }

  function control(field: FieldDef) {
    const value = attributes[field.key];
    const counts = countChoices(field, category, market.id);
    if (counts) return <CountField choices={counts} value={value} onChange={(v) => onField(field, v, false)} typed={typed(field)} />;

    const options = field.key === "fromBroker" ? POSTED_BY_FORM_OPTIONS : (field.options ?? []);
    if (field.type === "select" && options.length <= MAX_CHIPS) {
      return (
        <View accessibilityRole="radiogroup" accessibilityLabel={field.label} style={styles.chips}>
          {options.map((o) => (
            <GuidedChip
              key={o.value}
              label={o.label}
              on={value === o.value}
              onPress={() => onField(field, value === o.value && !field.required ? "" : o.value, true)}
            />
          ))}
        </View>
      );
    }
    const picked = Array.isArray(value) ? value : [];
    if (field.type === "multi-select" && options.length <= MAX_CHIPS * 2) {
      return (
        <View accessibilityLabel={field.label} style={styles.chips}>
          {options.map((o) => {
            const on = picked.includes(o.value);
            return (
              <GuidedChip
                key={o.value}
                multi
                label={o.label}
                on={on}
                onPress={() => onField(field, on ? picked.filter((v) => v !== o.value) : [...picked, o.value], false)}
              />
            );
          })}
        </View>
      );
    }
    if (field.type === "select" || field.type === "multi-select") {
      const chosen = options.filter((o) => value === o.value || picked.includes(o.value)).map((o) => o.label);
      return (
        <Pressable
          onPress={() => onOpenOptions(field)}
          accessibilityRole="button"
          accessibilityLabel={`${field.label}: ${chosen.join(", ") || "not chosen"}`}
          style={[styles.select, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <Text style={{ flex: 1, color: chosen.length > 0 ? colors.text : colors.muted, fontSize: 15 }} numberOfLines={2}>
            {chosen.join(", ") || "Select…"}
          </Text>
          <Icon name="chevronDown" size={14} color={colors.muted} />
        </Pressable>
      );
    }
    return typed(field);
  }

  return (
    <View style={{ gap: 18 }}>
      {rest.map((field) => {
        const units = field.type === "area" ? marketAreaUnits(market.id, field.units) : [];
        const unit = (attributes[`${field.key}Unit`] as AreaUnit | undefined) ?? "sqft";
        const message = errors[`attr:${field.key}`] ?? (field.key === "fromBroker" ? errors.posted_by : undefined);
        return (
          <View key={field.key} style={{ gap: 8 }}>
            {!alone && field.key !== "fromBroker" && (
              <Text style={{ color: colors.textSoft, fontSize: 13, fontWeight: "700" }}>
                {field.label}
                {field.required && <Text style={{ color: "#b3413a" }}> *</Text>}
              </Text>
            )}
            {control(field)}
            {units.length > 1 && (
              <View accessibilityRole="radiogroup" accessibilityLabel="Unit" style={styles.chips}>
                {units.map((u) => (
                  <GuidedChip key={u} label={AREA_UNIT_LABELS[u]} on={unit === u} onPress={() => onUnit(field, u)} />
                ))}
              </View>
            )}
            {note?.key === field.key && <Text style={{ color: colors.muted, fontSize: 12 }}>{note.text}</Text>}
            {message ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {message}
              </Text>
            ) : null}
          </View>
        );
      })}
      {yesNo.length > 0 && (
        <View style={{ gap: 8 }}>
          {rest.length > 0 && <Text style={{ color: colors.textSoft, fontSize: 13, fontWeight: "700" }}>Tap what it has</Text>}
          <View style={styles.chips}>
            {yesNo.map((field) => {
              const on = attributes[field.key] === "yes";
              return <GuidedChip key={field.key} multi label={field.label} on={on} onPress={() => onField(field, on ? "no" : "yes", false)} />;
            })}
          </View>
        </View>
      )}
    </View>
  );
}

/** A room count: the usual numbers to tap, and "More" for a box to type any other. */
function CountField({
  choices,
  value,
  onChange,
  typed,
}: {
  choices: { value: string; label: string }[];
  value: string | string[] | undefined;
  onChange: (value: string) => void;
  typed: ReactNode;
}) {
  const listed = choices.some((c) => c.value === value);
  const [more, setMore] = useState(value !== undefined && value !== "" && !listed);
  return (
    <View style={{ gap: 8 }}>
      <View accessibilityRole="radiogroup" style={styles.chips}>
        {choices.map((c) => (
          <GuidedChip
            key={c.value}
            label={c.label}
            on={!more && value === c.value}
            onPress={() => {
              setMore(false);
              onChange(c.value);
            }}
          />
        ))}
        <GuidedChip
          label="More"
          on={more}
          onPress={() => {
            setMore(true);
            if (listed) onChange("");
          }}
        />
      </View>
      {more && <View style={{ maxWidth: 180 }}>{typed}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 44,
    minWidth: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  input: { borderWidth: 1, borderRadius: 9, paddingVertical: 12, paddingHorizontal: 14, fontSize: 16 },
  select: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  error: { color: "#c0554b", fontSize: 12.5 },
});
