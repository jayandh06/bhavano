import { Pressable, StyleSheet, Text } from "react-native";
import { useAppTheme } from "../theme/ThemeContext";
import { marketSwitchEnabled, useMarket } from "../lib/market";
import { openCountryPicker } from "../lib/countryPicker";
import { COUNTRY_NAMES } from "./CountryOption";

/** The current country's flag in the header and the collapsed bar; tapping it opens the Country picker. Not drawn in a build that offers one
 * country. */
export function MarketFlagButton({ size }: { size: number }) {
  const { colors } = useAppTheme();
  const market = useMarket();
  if (!marketSwitchEnabled()) return null;
  const { flag, name } = COUNTRY_NAMES[market.id];

  return (
    <Pressable
      onPress={openCountryPicker}
      accessibilityRole="button"
      accessibilityLabel={`Country: ${name}. Change country`}
      hitSlop={6}
      style={[styles.button, { width: size, height: size, backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
    >
      <Text style={styles.flag}>{flag}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderWidth: 1, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  flag: { fontSize: 18 },
});
