import { useEffect, useRef, useState } from "react";
import { Animated, Image, StyleSheet, Text, View } from "react-native";
import type { ListingCategory, TransactionType } from "@bhavano/types";
import { deriveCardSpecs } from "@bhavano/types/cardSpecs";
import { deriveTag } from "@bhavano/types/listingTag";
import { areaUnitShortLabel, type AreaUnit } from "@bhavano/types/areaUnit";
import { formatInrInWords, perUnitTotalPrice } from "@bhavano/types/priceWords";
import { useAppTheme } from "../../theme/ThemeContext";
import { Icon } from "../Icon";
import { ListingPrice } from "./PriceWithWords";
import { PHOTO_CYCLE_MS } from "../../lib/photoCycle";
import { useMarket } from "../../lib/market";
import { formatMoney } from "@bhavano/types/market";

/**
 * Mobile counterpart to the web wizard's ListingPreviewCard — same reasoning: the review step
 * used to show a plain text box (category/title/location/price), not what the real ListingCard
 * grid card will actually look like, so a wrong cover photo or an odd-reading price wasn't
 * visible until the ad was already live. Mirrors ListingCard.tsx's visual layout (photo, tag
 * badge, price, title, location, specs) using the same deriveTag/deriveCardSpecs helpers the
 * real card is built from server-side, minus every interactive/persisted-data piece (favourite,
 * message, contact reveal, view/like counts) that doesn't exist yet for an unsubmitted listing.
 */
export function ListingPreviewCard({
  photoUris,
  category,
  transactionType,
  title,
  price,
  priceUnit,
  priceArea,
  priceQualifier,
  areaName,
  cityName,
  attributes,
  featured = false,
  building = false,
}: {
  photoUris: string[];
  category: ListingCategory;
  transactionType: TransactionType;
  title: string;
  /** Raw digits as typed, or empty/"0" for a price-on-request category — formatted here the
   * same way the real card's `₹`-prefixed, comma-grouped price is. When `priceUnit` is set, this
   * is the per-unit figure the seller typed; multiplied by `priceArea` it gives the total the
   * listing leads with, the rate beneath it, as on the real card. */
  price: string;
  priceUnit?: AreaUnit;
  priceArea?: number;
  priceQualifier: string;
  areaName: string;
  cityName: string;
  attributes: Record<string, unknown>;
  /** Mirrors `ListingCardDto.isBoosted` — whatever the wizard's Feature selection currently is,
   * not a persisted field, since this listing doesn't exist yet. Drives the same gold-border
   * treatment as the real ListingCard.tsx's `item.isBoosted` block, so this preview never
   * promises a look the real card won't have. */
  featured?: boolean;
  /** The ad is still being written (the guided questions): say what is to come, rather than show a finished ad with gaps. */
  building?: boolean;
}) {
  const market = useMarket();
  const { colors } = useAppTheme();
  // Built-in Animated, not Reanimated (installed but unused elsewhere in this app) — a one-shot
  // pulse on every featured toggle, not a persistent animation, so a plain Animated.Value driven
  // by a single useEffect is simpler than reaching for a library with no existing usage pattern
  // here to match.
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    pulse.setValue(1);
    Animated.timing(pulse, { toValue: 0, duration: 600, useNativeDriver: true }).start();
  }, [featured, pulse]);

  // Same cycle as the real ListingCard.tsx, gated the same way — only Featured with more than one
  // photo gets it. No isVisible prop here unlike the real card's FlatList-driven one: this is the
  // one card on screen while actively editing the form, not a row that could be scrolled away
  // unseen, so it just runs for as long as the condition holds, no visibility check needed.
  const [photoIndex, setPhotoIndex] = useState(0);
  const canCyclePhotos = featured && photoUris.length > 1;
  useEffect(() => {
    if (!canCyclePhotos) {
      setPhotoIndex(0);
      return;
    }
    const interval = setInterval(() => {
      setPhotoIndex((i) => (i + 1) % photoUris.length);
    }, PHOTO_CYCLE_MS);
    return () => clearInterval(interval);
  }, [canCyclePhotos, photoUris.length]);

  const priceNum = Number(price);
  const exactPrice =
    priceNum > 0 ? `${formatMoney(market.id, priceNum)}${priceUnit ? `/${areaUnitShortLabel(priceUnit, priceNum)}` : ""}` : building && price === "" ? "Price to come" : "Contact for price";
  const wordsPrice =
    priceNum > 0 ? `${formatInrInWords(priceNum, market.id)}${priceUnit ? `/${areaUnitShortLabel(priceUnit, 1)}` : ""}` : null;
  const totalPrice =
    priceNum > 0 && priceUnit && priceArea && priceArea > 0
      ? perUnitTotalPrice(Math.round(priceNum * priceArea), priceArea, priceUnit, market.id)
      : null;
  const specs = deriveCardSpecs(category, attributes, market.id);

  return (
    <View>
      {/* Named explicitly, not left to the border alone to communicate — matches web's identical
        * caption above ListingPreviewCard.tsx's card. */}
      {!building && (
        <Text
          style={{
            textAlign: "center",
            fontSize: 12.5,
            fontWeight: "700",
            color: featured ? colors.gold : colors.muted,
            marginBottom: 8,
          }}
        >
          {featured ? "✨ Preview — Featured" : "Preview — standard listing"}
        </Text>
      )}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface },
          featured ? { borderColor: colors.gold, borderWidth: 1.5 } : { borderColor: colors.border, borderWidth: 1 },
        ]}
      >
        {/* Gold ring that flashes in and fades on every featured/unfeatured toggle — see the pulse
          * useEffect above. Pointer-events none + absolute so it never affects layout or taps. */}
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.pulseRing,
            { borderColor: colors.gold, opacity: pulse, borderRadius: styles.card.borderRadius },
          ]}
        />
        <View style={building && photoUris.length === 0 ? [styles.imageToCome, { backgroundColor: colors.surfaceAlt }] : styles.imageArea}>
          {building && photoUris.length === 0 ? (
            <Text style={{ color: colors.muted, fontSize: 13 }}>Photos to come</Text>
          ) : (
            <Image source={{ uri: photoUris[photoIndex] ?? photoUris[0] }} style={StyleSheet.absoluteFill} />
          )}
          <View style={styles.tagRow}>
            <View style={[styles.tag, { backgroundColor: colors.green }]}>
              <Text style={{ color: colors.onGreen, fontSize: 10, fontWeight: "700" }}>
                {deriveTag({ category, transactionType }, market.id)}
              </Text>
            </View>
            {featured && (
              <View style={[styles.tag, styles.featuredTag, { backgroundColor: colors.gold }]}>
                <Icon name="featured" size={11} color="#3a2e0f" filled />
                <Text style={{ color: "#3a2e0f", fontSize: 10, fontWeight: "700" }}>Featured</Text>
              </View>
            )}
          </View>
          {canCyclePhotos && (
            <View style={styles.photoCountBadge}>
              <Icon name="camera" size={11} color="#fff" />
              <Text style={{ color: "#fff", fontSize: 10.5, fontWeight: "700" }}>{photoUris.length}</Text>
            </View>
          )}
        </View>

        <View style={styles.body}>
          <View style={styles.priceRow}>
            <ListingPrice item={{ price: exactPrice, priceInWords: wordsPrice, totalPrice }} fontSize={17} />
            {!!priceQualifier && (
              <View style={[styles.qualifierChip, { backgroundColor: colors.surfaceAlt }]}>
                <Text style={{ fontSize: 10.5, fontWeight: "700", color: colors.muted }}>{priceQualifier}</Text>
              </View>
            )}
          </View>
          <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text }}>{title || "Untitled listing"}</Text>
          <View style={styles.metaRow}>
            <Icon name="pin" size={11} color={colors.muted} />
            <Text style={{ fontSize: 12, color: colors.muted }}>
              {building && !areaName ? "Location to come" : [areaName, cityName].filter(Boolean).join(", ")}
            </Text>
          </View>
          {specs.length > 0 && (
            <View style={styles.specsRow}>
              {specs.map((spec) => (
                <Text key={spec} style={{ fontSize: 11.5, fontWeight: "600", color: colors.textSoft }}>
                  {spec}
                </Text>
              ))}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, overflow: "hidden" },
  // aspectRatio, not a fixed height — matches ListingCard.tsx's own imageArea so a wide device
  // doesn't squash or stretch the preview relative to how the browse-grid card will look.
  imageArea: { aspectRatio: 4 / 3, overflow: "hidden" },
  imageToCome: { height: 120, alignItems: "center", justifyContent: "center" },
  tagRow: { position: "absolute", top: 10, left: 10, flexDirection: "row", gap: 6 },
  tag: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 5 },
  featuredTag: { flexDirection: "row", alignItems: "center", gap: 3 },
  pulseRing: { borderWidth: 2 },
  photoCountBadge: {
    position: "absolute",
    bottom: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#00000099",
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  body: { padding: 14, gap: 8 },
  priceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
  qualifierChip: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 5 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  specsRow: { flexDirection: "row", gap: 10 },
});
