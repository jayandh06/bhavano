import { Linking, StyleSheet, Text, View } from "react-native";
import type { ListingCategory, TransactionType } from "@bhavano/types";
import {
  categoryFieldsFor,
  fieldIsVisible,
  formatFieldLabel,
  formatFieldValue,
  groupFieldsBySection,
  amenityBadgeLabel,
} from "@bhavano/types/categoryFields";
import { websiteUrl } from "@bhavano/types/websiteUrl";
import { useAppTheme } from "../../theme/ThemeContext";
import { Icon, isIconName } from "../Icon";
import { useMarket } from "../../lib/market";
import { SCHOOL_VIEW_NOTE } from "@bhavano/types/assignedSchools";


/**
 * Mirrors the website's grouped attribute cards on `ListingDetailView.tsx` — same visibility rule
 * (`fieldIsVisible`, amenities dropped unless "yes") and the same shared `groupFieldsBySection`
 * grouping, so this and the website can never disagree on what a listing's detail page shows.
 * Amenities render as a flat badge list (icon + name only, no value — presence already means
 * "yes"); everything else as a wrapped label/value list, since RN has no CSS grid to lean on.
 */
export function ListingAttributeSections({
  category,
  transactionType,
  attributes,
}: {
  category: ListingCategory;
  transactionType: TransactionType;
  attributes: Record<string, unknown>;
}) {
  const market = useMarket();
  const { colors } = useAppTheme();
  const attrs = attributes as Record<string, string | string[]>;
  const visibleFields = categoryFieldsFor(category, market.id).filter((field) => {
    if (!(field.key in attrs)) return false;
    if (!fieldIsVisible(field, transactionType, attrs, market.id)) return false;
    if (field.section === "amenities" && attrs[field.key] !== "yes") return false;
    // The amount's own label ("Brokerage Fee (%)") already says which type was picked.
    if (field.key === "brokerageFeeType") return false;
    return true;
  });
  if (visibleFields.length === 0) return null;
  const sections = groupFieldsBySection(visibleFields, market.id);

  return (
    <View style={{ gap: 12 }}>
      {sections.map(({ section, label, fields }) => (
        <View key={section} style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <Text style={{ fontWeight: "700", fontSize: 13, color: colors.text, marginBottom: 10 }}>{label}</Text>
          {section === "amenities" ? (
            <View style={styles.badgeRow}>
              {fields.map((field) => (
                <View key={field.key} style={[styles.badge, { backgroundColor: colors.surfaceAlt }]}>
                  {isIconName(field.iconName) && <Icon name={field.iconName} size={13} color={colors.muted} />}
                  <Text style={{ fontSize: 12.5, fontWeight: "600", color: colors.textSoft }}>{amenityBadgeLabel(field, attrs)}</Text>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.grid}>
              {fields.map((field) => (
                <View key={field.key} style={[styles.gridCell, { flexDirection: "row", alignItems: "flex-start", gap: 5 }]}>
                  {isIconName(field.iconName) && <Icon name={field.iconName} size={13} color={colors.muted} />}
                  {field.key === "website" && websiteUrl(attrs[field.key]) ? (
                    <Text style={{ fontSize: 13, color: colors.textSoft, flexShrink: 1 }}>
                      <Text style={{ fontWeight: "700", color: colors.text }}>{field.label}</Text>
                      {": "}
                      <Text
                        onPress={() => Linking.openURL(websiteUrl(attrs[field.key]) ?? "")}
                        style={{ color: colors.green, fontWeight: "600" }}
                      >
                        {String(attrs[field.key])}
                      </Text>
                    </Text>
                  ) : (
                    <Text style={{ fontSize: 13, color: colors.textSoft, flexShrink: 1 }}>
                      <Text style={{ fontWeight: "700", color: colors.text }}>{formatFieldLabel(field)}</Text>
                      {": "}
                      {formatFieldValue(field, attrs[field.key], market.id)}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          )}
          {section === "schools" && <Text style={{ fontSize: 12, color: colors.muted, marginTop: 10 }}>{SCHOOL_VIEW_NOTE}</Text>}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 14 },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  badge: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  gridCell: { minWidth: "42%", gap: 2 },
});
