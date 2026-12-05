import { useState } from "react";
import { FlatList, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { filterSchools } from "@bhavano/types/assignedSchools";
import { useAppTheme } from "../../theme/ThemeContext";
import { Icon } from "../Icon";

/**
 * The district's schools for one question, with a search box. A school that is not listed is typed in the same box and used as typed,
 * so a private or new school is never blocked. Nothing is preselected and the list stays alphabetical (Fair Housing).
 * Mounted only while open, so each opening starts from the current answer.
 */
export function SchoolPickerModal({
  label,
  value,
  options,
  maxLength,
  onChoose,
  onClose,
}: {
  label: string;
  value: string;
  options: string[];
  maxLength?: number;
  onChoose: (value: string) => void;
  onClose: () => void;
}) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  // A typed name starts in the box so it can be corrected; a listed one starts with the whole list.
  const [query, setQuery] = useState(options.includes(value) ? "" : value);
  const typed = query.trim();
  const matches = filterSchools(options, query);

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View
        style={[
          styles.screen,
          // An iOS page sheet starts below the status bar by itself.
          { backgroundColor: colors.bg, paddingTop: Platform.OS === "ios" ? 16 : insets.top + 12, paddingBottom: insets.bottom },
        ]}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>{label}</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button">
            <Text style={{ color: colors.green, fontWeight: "700", fontSize: 14 }}>Close</Text>
          </Pressable>
        </View>
        <TextInput
          value={query}
          onChangeText={setQuery}
          autoFocus
          autoCorrect={false}
          maxLength={maxLength}
          accessibilityLabel={`Search ${label}`}
          placeholder="Search or type a school name"
          placeholderTextColor={colors.muted}
          style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
        />
        {value !== "" && (
          <Pressable onPress={() => onChoose("")} accessibilityRole="button" style={[styles.row, { borderBottomColor: colors.border }]}>
            <Text style={{ color: colors.muted, fontSize: 14, flex: 1 }}>Clear this answer</Text>
          </Pressable>
        )}
        <FlatList
          data={matches}
          keyExtractor={(name) => name}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          ListEmptyComponent={
            <Text style={{ color: colors.muted, fontSize: 13, paddingVertical: 16 }}>No school by that name in this district.</Text>
          }
          // Last, as on the website: a part-typed search should be answered by a listed school first.
          ListFooterComponent={
            typed !== "" && !options.includes(typed) ? (
              <Pressable onPress={() => onChoose(typed)} accessibilityRole="button" style={[styles.row, { borderBottomColor: colors.border }]}>
                <Text style={{ color: colors.green, fontSize: 15, fontWeight: "700", flex: 1 }}>Not listed: use “{typed}”</Text>
              </Pressable>
            ) : undefined
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => onChoose(item)}
              accessibilityRole="button"
              accessibilityState={{ selected: item === value }}
              style={[styles.row, { borderBottomColor: colors.border }]}
            >
              <Text style={{ color: colors.text, fontSize: 15, flex: 1, fontWeight: item === value ? "700" : "400" }}>{item}</Text>
              {item === value && <Icon name="check" size={15} color={colors.green} />}
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  title: { fontWeight: "700", fontSize: 17 },
  input: { borderWidth: 1, borderRadius: 9, paddingVertical: 12, paddingHorizontal: 14, fontSize: 14, minHeight: 44, marginBottom: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth },
});
