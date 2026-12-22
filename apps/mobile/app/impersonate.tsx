import { useState } from "react";
import { ActivityIndicator, Pressable, Text } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { isMarketId } from "@bhavano/types/market";
import { useAppTheme } from "../src/theme/ThemeContext";
import { P, StaticPageLayout } from "../src/components/home/StaticPageLayout";
import { endViewing, isViewAsCodeUsed, startViewing, useViewingAs } from "../src/lib/viewingAs";

/** Where the admin site's "View as user" code lands (+native-intent). Nothing happens until staff confirm here. See
 * docs/plans/admin-view-as-user.md. */
export default function ImpersonateScreen() {
  const { code, market } = useLocalSearchParams<{ code?: string; market?: string }>();
  const { colors } = useAppTheme();
  const router = useRouter();
  const viewing = useViewingAs();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!error && !pending && (!code || isViewAsCodeUsed(code))) return <Redirect href="/" />;

  async function onStart() {
    if (!code) return;
    setPending(true);
    const result = await startViewing(code, isMarketId(market) ? market : "in");
    // On success the whole app is redrawn as that user.
    if (!result.success) setError(result.error);
    setPending(false);
  }

  const button = (label: string, onPress: () => void, filled = false) => (
    <Pressable
      onPress={onPress}
      disabled={pending}
      accessibilityRole="button"
      style={{
        alignItems: "center",
        borderRadius: 10,
        borderWidth: 1.5,
        borderColor: colors.green,
        backgroundColor: filled ? colors.green : "transparent",
        opacity: pending ? 0.6 : 1,
        paddingVertical: 12,
      }}
    >
      <Text style={{ color: filled ? colors.onGreen : colors.green, fontWeight: "700", fontSize: 14 }}>{label}</Text>
    </Pressable>
  );

  return (
    <StaticPageLayout title="View as user">
      {error ? (
        <P>{error}</P>
      ) : viewing ? (
        <P>You are already viewing the app as {viewing.name}. End that first, then open this link again.</P>
      ) : (
        <P>
          For Bhavano staff. The app will show this user&apos;s account for up to 60 minutes, messages included. Nothing can be sent, paid, posted
          or changed. Your own sign-in on this phone is kept and comes back when you end.
        </P>
      )}
      {pending && <ActivityIndicator color={colors.green} />}
      {!error && !viewing && button(pending ? "Opening…" : "View as this user", () => void onStart(), true)}
      {!error && viewing && button("End current viewing", () => void endViewing(), true)}
      {button("Cancel", () => router.replace("/"))}
    </StaticPageLayout>
  );
}
