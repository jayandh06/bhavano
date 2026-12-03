import { useState, type ReactNode, type Ref } from "react";
import { Linking, Pressable, StyleSheet, Text, TextInput, View, type ViewInstance } from "react-native";
import {
  SCHOOL_DISTRICT_CHANGED_NOTE,
  SCHOOL_FORM_NOTE,
  SCHOOL_LIST_CREDIT,
  SCHOOL_LIST_CREDIT_URL,
  SCHOOL_LIST_OF,
  SCHOOL_LOOKUP_FAILED_NOTE,
} from "@bhavano/types/assignedSchools";
import type { FieldDef } from "@bhavano/types/categoryFields";
import { useAppTheme } from "../../theme/ThemeContext";
import type { SchoolLookup } from "../../lib/useSchoolLists";
import { Icon } from "../Icon";
import { SchoolPickerModal } from "./SchoolPickerModal";

type Attributes = Record<string, string | string[]>;

/**
 * The "Assigned schools" section of the posting and edit forms: the district filled from the map pin, and the three schools picked from
 * its lists or typed. Without lists (no pin yet, or a failed lookup) every box is typed. See docs/plans/us-assigned-schools.md.
 */
export function SchoolSection({
  fields,
  attributes,
  onAttributesChange,
  lookup,
  fieldRef,
  fieldMessage,
  onFieldFocus,
  onFieldDone,
}: {
  fields: FieldDef[];
  attributes: Attributes;
  onAttributesChange: (updater: (prev: Attributes) => Attributes) => void;
  lookup: SchoolLookup;
  /** The posting form scrolls to a field and shows its problem under it; the edit screen needs neither. */
  fieldRef?: (key: string) => Ref<ViewInstance>;
  fieldMessage?: (key: string) => ReactNode;
  onFieldFocus?: (key: string) => void;
  onFieldDone?: (key: string) => void;
}) {
  const { colors } = useAppTheme();
  const [openField, setOpenField] = useState<FieldDef | null>(null);
  const answer = (key: string) => (typeof attributes[key] === "string" ? (attributes[key] as string) : "");
  const set = (key: string, value: string) => onAttributesChange((prev) => ({ ...prev, [key]: value }));
  const listFor = (key: string) => lookup.lists?.[SCHOOL_LIST_OF[key]] ?? [];
  const hasLists = fields.some((field) => listFor(field.key).length > 0);

  return (
    <View>
      <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{SCHOOL_FORM_NOTE}</Text>
        {lookup.loading && <Text style={{ color: colors.muted, fontSize: 12 }}>Looking up the school district…</Text>}
        {lookup.cleared && <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>{SCHOOL_DISTRICT_CHANGED_NOTE}</Text>}
        {lookup.failed && fields.some((field) => answer(field.key) !== "") && (
          <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>{SCHOOL_LOOKUP_FAILED_NOTE}</Text>
        )}
      </View>

      {/* A row each: school names are long. */}
      {fields.map((field) => (
        <View key={field.key} ref={fieldRef?.(field.key)} collapsable={false}>
          <Text style={[styles.label, { color: colors.textSoft }]}>{field.label}</Text>
          {listFor(field.key).length > 0 ? (
            <Pressable
              onPress={() => {
                onFieldFocus?.(field.key);
                setOpenField(field);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${field.label}: ${answer(field.key) || "not chosen"}`}
              style={[styles.row, { borderColor: colors.border, backgroundColor: colors.surface }]}
            >
              <Text style={{ color: answer(field.key) ? colors.text : colors.muted, fontSize: 14, flex: 1 }}>
                {answer(field.key) || "Search or type"}
              </Text>
              <Icon name="chevronDown" size={13} color={colors.muted} />
            </Pressable>
          ) : (
            <TextInput
              value={answer(field.key)}
              onChangeText={(value) => set(field.key, value)}
              onFocus={() => onFieldFocus?.(field.key)}
              onBlur={() => onFieldDone?.(field.key)}
              maxLength={field.maxLength}
              accessibilityLabel={field.label}
              placeholder={field.placeholder}
              placeholderTextColor={colors.muted}
              style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
            />
          )}
          {fieldMessage?.(field.key)}
        </View>
      ))}

      {hasLists && (
        <Pressable onPress={() => void Linking.openURL(SCHOOL_LIST_CREDIT_URL)} accessibilityRole="link" hitSlop={6}>
          <Text style={{ color: colors.muted, fontSize: 11, textDecorationLine: "underline", marginTop: 10 }}>{SCHOOL_LIST_CREDIT}</Text>
        </Pressable>
      )}

      {openField && (
        <SchoolPickerModal
          label={openField.label}
          value={answer(openField.key)}
          options={listFor(openField.key)}
          maxLength={openField.maxLength}
          onChoose={(value) => {
            set(openField.key, value);
            onFieldDone?.(openField.key);
            setOpenField(null);
          }}
          onClose={() => {
            onFieldDone?.(openField.key);
            setOpenField(null);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: "700", marginTop: 14, marginBottom: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: 9, paddingVertical: 12, paddingHorizontal: 14 },
  input: { borderWidth: 1, borderRadius: 9, paddingVertical: 12, paddingHorizontal: 14, fontSize: 14, minHeight: 44 },
});
