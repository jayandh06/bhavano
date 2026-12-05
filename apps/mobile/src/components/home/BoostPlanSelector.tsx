import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { BoostPlanSelection, BoostPricingPreviewDto, ListingCategory } from "@bhavano/types";
import { boostOptionFor, boostSavings, defaultBoostDuration, offeredBoostDurations } from "@bhavano/types/boostPricing";
import { listingPublishCheckoutTotalRupees } from "@bhavano/types/listingPublishPricing";
import type { PlatformFeeSettings } from "@bhavano/types/platformFeePricing";
import { platformFeeFor } from "@bhavano/types/platformFeePricing";
import { appleBoostProductId, appleBoostTierFor, appleFeeAndBoostProductId, appleListingFeeProductId } from "@bhavano/types/appleProducts";
import { iosPurchases } from "../../lib/iosPurchasesClient";
import { useAppTheme } from "../../theme/ThemeContext";
import { discountPercentFor } from "@bhavano/types/promoCode";
import { Icon } from "../Icon";
import { Currency } from "./Currency";

/**
 * Ad-preview-step counterpart to BoostBundleCard — same duration-rows + Instant-Alerts-toggle
 * visual language and the same `optionKey` indexing into `BoostPricingPreviewDto`, but no
 * Pay/Activate button: this only ever reports the advertiser's choice back via `onChange`, and the
 * actual checkout happens after the publish button is tapped (PostAdWizard.tsx). The one place, with
 * the platform fee, where a new ad is charged for — see
 * docs/plans/consolidate-fee-and-featured-placement.md.
 *
 * `value === null` means no Featured, which is how it starts. The skip button appears once a duration
 * is chosen, and only when `pricing.allowSkippingBoost` is not `false` (admin → Plans).
 */
export function BoostPlanSelector({
  pricing,
  value,
  onChange,
  category,
  platformFeeSettings,
  showBoostOptions = true,
  onSkipAttempt,
}: {
  pricing: BoostPricingPreviewDto;
  value: BoostPlanSelection | null;
  onChange: (value: BoostPlanSelection | null) => void;
  category: ListingCategory;
  platformFeeSettings?: PlatformFeeSettings;
  showBoostOptions?: boolean;
  /** Called instead of `onChange(null)` when Skip is tapped from a selected state, so the parent
   * can show a dialog before actually committing to skipping — mirrors web's identical prop on
   * BoostPlanSelector.tsx. Omit to skip immediately. */
  onSkipAttempt?: () => void;
}) {
  const { colors } = useAppTheme();
  const offered = offeredBoostDurations(pricing);
  const effective: BoostPlanSelection =
    value && offered.includes(value.duration)
      ? value
      : { duration: defaultBoostDuration(offered), includeInstantAlerts: true };

  // The wizard pre-fills 15 days before the prices (and so the offered durations) arrive; if admin
  // has switched that one off, move the choice the wizard will check out with onto one on offer.
  useEffect(() => {
    if (value && !offered.includes(value.duration)) onChange({ ...value, duration: defaultBoostDuration(offered) });
  }, [value, offered, onChange]);
  const platformFeeRupees =
    platformFeeSettings &&
    !platformFeeSettings.allowLivePublishWithPendingPayment &&
    platformFeeFor(category, platformFeeSettings) > 0
      ? platformFeeFor(category, platformFeeSettings)
      : 0;
  // iPhone charges the App Store's prices, not the admin's, so those are what it shows: no admin discount or saving applies there.
  const isIos = Platform.OS === "ios";
  const tier = isIos ? appleBoostTierFor(category) : null;
  const feeProductId = tier && platformFeeRupees > 0 ? appleListingFeeProductId(tier) : null;
  const boostProductId = (days: BoostPlanSelection["duration"]) => (tier ? appleBoostProductId(tier, days) : null);
  // The fee and Featured sold as one product, so one payment; absent until the App Store returns it.
  const togetherProductId = (days: BoostPlanSelection["duration"]) => (tier && feeProductId ? appleFeeAndBoostProductId(tier, days) : null);
  const productKey = [feeProductId, ...(showBoostOptions ? offered.flatMap((days) => [boostProductId(days), togetherProductId(days)]) : [])]
    .filter(Boolean)
    .join("|");
  const [applePrices, setApplePrices] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!productKey) return;
    let cancelled = false;
    iosPurchases
      .prices(productKey.split("|"))
      .then((prices) => {
        if (!cancelled) setApplePrices(prices);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [productKey]);
  const applePrice = (productId: string | null) => (productId && applePrices[productId]) || "…";
  const dueToday =
    platformFeeRupees > 0 || value
      ? listingPublishCheckoutTotalRupees(
          category,
          platformFeeSettings ?? {
            propertyListingFee: 0,
            coworkingPgStorageListingFee: 0,
            furnitureInteriorsListingFee: 0,
            allowLivePublishWithPendingPayment: false,
          },
          pricing,
          value,
        )
      : platformFeeRupees;

  const option = boostOptionFor(pricing, effective.duration);
  const togetherPrice = value ? applePrices[togetherProductId(effective.duration) ?? ""] : undefined;

  // Was a single string with a "→" glyph — reported on Android as rendering as a stray "'n"
  // instead of an arrow (see BoostBundleCard's identical PriceText for the likely cause: this
  // app's custom fonts have no glyph for U+2192). Both places this renders here sit on a plain
  // surface, so colors.muted always reads fine — no need for BoostBundleCard's strikeColor prop.
  function PriceText({ opt, days }: { opt: BoostPricingPreviewDto["boost7"]; days: BoostPlanSelection["duration"] }) {
    if (isIos) return <>{applePrice(boostProductId(days))}</>;
    if (opt.free) return <>Free</>;
    if (!opt.discountApplied) return <><Currency />{opt.amount}</>;
    return (
      <>
        <Text style={{ textDecorationLine: "line-through", color: colors.muted }}><Currency />{opt.originalAmount}</Text>{" "}
        <Currency />{opt.amount}
      </>
    );
  }

  return (
    <View style={[styles.card, { borderColor: colors.gold, backgroundColor: colors.surfaceAlt }]}>
      {platformFeeRupees > 0 && (
        <View style={[styles.optionButton, { borderColor: colors.green, backgroundColor: `${colors.green}1a`, marginBottom: 12 }]}>
          <Text style={{ flex: 1, fontWeight: "700", fontSize: 14, color: colors.text }}>Platform fee (required)</Text>
          <Text style={{ fontWeight: "700", fontSize: 14, color: colors.green }}>
            {isIos ? applePrice(feeProductId) : <><Currency />{platformFeeRupees}</>}
          </Text>
        </View>
      )}

      {showBoostOptions && (
        <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <Icon name="boost" size={17} color={colors.gold} />
        <Text style={{ fontFamily: "serif", fontWeight: "700", fontSize: 15, color: colors.text }}>
          Feature this ad
          {pricing.allowSkippingBoost !== false && <Text style={{ fontWeight: "400", color: colors.muted }}> (optional)</Text>}
          {/* Appended only while a discount is actually live on the option being shown, and
              computed from its own amount/originalAmount rather than a hardcoded "50" — the real
              percent lives on an admin-edited DiscountCode row, so this can't quietly go stale. */}
          {!isIos && option.discountApplied && (
            <Text style={{ color: colors.gold }}> — {discountPercentFor(option.amount, option.originalAmount)}% OFF</Text>
          )}
        </Text>
      </View>

      <View style={{ gap: 8 }}>
        {offered.map((days) => {
          const opt = boostOptionFor(pricing, days);
          // Quoted against the 7-day price, so only while that option is on screen too.
          const saving = days !== 7 && offered.includes(7) ? boostSavings(pricing, days) : null;
          return (
            <Pressable
              key={days}
              onPress={() => onChange({ duration: days, includeInstantAlerts: true })}
              style={[
                styles.optionButton,
                {
                  borderColor: !!value && effective.duration === days ? colors.green : colors.border,
                  backgroundColor: !!value && effective.duration === days ? `${colors.green}1a` : colors.surface,
                },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ fontWeight: "700", fontSize: 14, color: colors.text }}>Feature for {days} days</Text>
                  {!isIos && days === 30 && saving && (
                    <Text
                      style={{
                        fontSize: 10.5,
                        fontWeight: "700",
                        color: colors.onGreen,
                        backgroundColor: colors.green,
                        borderRadius: 6,
                        paddingHorizontal: 6,
                        paddingVertical: 1,
                        overflow: "hidden",
                      }}
                    >
                      Best value
                    </Text>
                  )}
                </View>
                {isIos ? null : saving ? (
                  <Text style={{ fontSize: 12, color: colors.green }}>
                    <Currency />{saving.perDay}/day · save <Currency />{saving.rupees} ({saving.percent}%) vs the 7-day price
                  </Text>
                ) : (
                  opt &&
                  !opt.free && (
                    <Text style={{ fontSize: 12, color: colors.muted }}><Currency />{Math.round(opt.amount / days)}/day</Text>
                  )
                )}
              </View>
              <Text style={{ fontWeight: "700", fontSize: 14, color: colors.green }}>
                <PriceText opt={opt} days={days} />
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ marginTop: 10, gap: 6 }}>
        <Text style={{ fontSize: 12.5, color: colors.textSoft }}>
          • Instant Alerts included while Featured: get an email and WhatsApp when someone messages or shows interest in your ad.
        </Text>
        <Text style={{ fontSize: 12.5, color: colors.textSoft }}>
          • Daily activity digest: when there&apos;s activity, get a daily recap of views, favourites, and new messages across your ads still Featured when the digest is sent.
        </Text>
      </View>

      <Text style={{ fontWeight: "700", fontSize: 13, color: colors.green, marginTop: 12 }}>
        {value ? (
          <>
            Total: <PriceText opt={option} days={effective.duration} />
          </>
        ) : (
          "Not featuring this ad"
        )}
      </Text>

      {value && pricing.allowSkippingBoost !== false && (
        // A real bordered button, not bare underlined text — this used to be a tap target no
        // bigger than its own words, sitting right under several bold bordered buttons above it,
        // and got missed. Deliberately neutral (no green, no fill) rather than styled like the
        // Feature options: still the de-emphasized choice, just no longer an invisible one.
        <Pressable
          onPress={() => (onSkipAttempt ? onSkipAttempt() : onChange(null))}
          style={[
            styles.optionButton,
            { borderColor: colors.border, backgroundColor: colors.surfaceAlt, justifyContent: "center", marginTop: 10 },
          ]}
        >
          <Text style={{ fontSize: 13, fontWeight: "700", color: colors.muted }}>
            Skip — post without featuring
          </Text>
        </Pressable>
      )}
        </>
      )}

      {(platformFeeRupees > 0 || value) && (
        <Text style={{ fontWeight: "700", fontSize: 13, color: colors.green, marginTop: 12 }}>
          Due today:{" "}
          {isIos ? (
            // One product's price, or the two prices listed rather than added up while they are two payments.
            togetherPrice ??
            [platformFeeRupees > 0 ? applePrice(feeProductId) : null, value ? applePrice(boostProductId(effective.duration)) : null]
              .filter(Boolean)
              .join(" + ")
          ) : (
            <><Currency />{dueToday}</>
          )}
        </Text>
      )}
      {isIos && platformFeeRupees > 0 && value ? (
        <Text style={{ fontSize: 12, color: colors.muted, marginTop: 4 }}>
          {togetherPrice
            ? "Platform fee and Featured, paid in one App Store purchase."
            : "Paid as two App Store purchases: the platform fee first, then Featured."}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: "100%", borderWidth: 1, borderRadius: 16, padding: 18 },
  optionButton: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1.5, borderRadius: 10, padding: 14 },
});
