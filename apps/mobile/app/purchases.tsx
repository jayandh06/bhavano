import { ActivityIndicator, FlatList, Linking, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import type { PaymentHistoryItemDto, PaymentPurpose, PaymentStatus } from "@bhavano/types";
import { useAppTheme } from "../src/theme/ThemeContext";
import { useHomeSheets } from "../src/context/HomeSheetsProvider";
import { useInfinitePaymentHistoryQuery } from "../src/lib/queries";
import { ScreenHeader } from "../src/components/home/ScreenHeader";
import { Currency } from "../src/components/home/Currency";
import { useMarket } from "../src/lib/market";
import { siteUrl } from "../src/lib/marketEndpoints";
import { Redirect } from "expo-router";
import { Trellis } from "../src/components/Trellis";

const PURPOSE_LABELS: Record<PaymentPurpose, string> = {
  listing_boost: "Listing boost",
  listing_publish: "Publish listing",
  buyer_premium: "Bhavano Plus",
  agent_pro: "Agent/Broker Pro",
  seller_slot_pack: "Seller slot pack",
  contact_reveal_credits: "Contact reveal credits",
  instant_alerts: "Instant Alerts",
};

// Hex, not a theme color key — the theme has no "danger"/red entry (see ListingCard.tsx's own
// error text, which hardcodes the same shade for the same reason).
function statusColor(status: PaymentStatus, colors: { green: string; muted: string }): string {
  if (status === "paid") return colors.green;
  if (status === "failed") return "#c0554b";
  return colors.muted;
}

// Mirrors apps/web/src/app/purchases/page.tsx's detailFor — same reasoning: PaymentHistoryItemDto
// only carries listingId/listingTitle, not enough to build a real listing route, so this is text
// only, never a link.
function detailFor(item: PaymentHistoryItemDto): string {
  switch (item.purpose) {
    case "listing_boost":
      return item.listingTitle ? `${item.boostDays ?? "?"}-day boost — ${item.listingTitle}` : `${item.boostDays ?? "?"}-day boost`;
    case "buyer_premium":
    case "seller_slot_pack":
      return `${item.subscriptionMonths ?? "?"} month${item.subscriptionMonths === 1 ? "" : "s"}`;
    case "agent_pro":
      return `${item.subscriptionMonths ?? "?"} month${item.subscriptionMonths === 1 ? "" : "s"}${item.agentProUnits ? ` · ${item.agentProUnits} unit${item.agentProUnits === 1 ? "" : "s"}` : ""}`;
    case "contact_reveal_credits":
      return `${item.creditPackSize ?? "?"} credits`;
    default:
      return "—";
  }
}

function PurchasesContent() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const market = useMarket();
  const { accessToken } = useHomeSheets();
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage, refetch, isRefetching } = useInfinitePaymentHistoryQuery(accessToken);
  const items = data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Trellis surface="body" />
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Purchase history" onBack={() => router.back()} />

      {isLoading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.green} />
        </View>
      ) : (
        <FlatList
          contentContainerStyle={{ padding: 16 }}
          refreshControl={<RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            // tintColor is iOS-only and `colors` is the Android equivalent — set both, or the
            // Android spinner falls back to its stock blue. progressBackgroundColor keeps the
            // circle it sits in from staying light against a dark theme.
            tintColor={colors.green}
            colors={[colors.green]}
            progressBackgroundColor={colors.surface}
          />}
          data={items}
          keyExtractor={(item) => item.id}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          onEndReached={() => hasNextPage && fetchNextPage()}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            <Text style={{ color: colors.muted, fontSize: 14, textAlign: "center", marginTop: 40 }}>
              No purchases yet.
            </Text>
          }
          ListFooterComponent={
            <>
              {isFetchingNextPage && <ActivityIndicator color={colors.green} style={{ marginTop: 12 }} />}
              {/* Google's programme asks for a way to refunds and support beside the order history. */}
              {market.androidReportsToGoogle && (
                <Pressable onPress={() => void Linking.openURL(`${siteUrl()}/refund-policy`)} accessibilityRole="link" hitSlop={8}>
                  <Text style={{ color: colors.green, fontSize: 13, fontWeight: "700", textAlign: "center", marginTop: 20 }}>
                    Refunds and support
                  </Text>
                </Pressable>
              )}
            </>
          }
          renderItem={({ item }) => (
            <View style={[styles.row, { borderColor: colors.border }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontWeight: "700", fontSize: 14, color: colors.text }}>{PURPOSE_LABELS[item.purpose]}</Text>
                <Text style={{ fontSize: 12.5, color: colors.textSoft }}>{detailFor(item)}</Text>
                <Text style={{ fontSize: 11.5, color: colors.muted }}>{new Date(item.createdAt).toLocaleDateString()}</Text>
              </View>
              <View style={{ alignItems: "flex-end", gap: 2 }}>
                <Text style={{ fontWeight: "700", fontSize: 14, color: colors.text }}><Currency />{item.amount / 100}</Text>
                <Text style={{ fontSize: 11.5, fontWeight: "700", color: statusColor(item.status, colors) }}>
                  {item.status}
                </Text>
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 10, padding: 14, gap: 10 },
});

export default function PurchasesScreen() {
  if (!useMarket().paymentsEnabled) return <Redirect href="/" />;
  return <PurchasesContent />;
}
