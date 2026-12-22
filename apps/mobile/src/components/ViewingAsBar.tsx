import { useEffect, useState } from "react";
import { AppState, Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { endViewing, useViewingAs } from "../lib/viewingAs";
import { tellViewingEnded } from "../lib/viewingAsNotice";

const RED = "#B3261E";

/** Whose app was drawn last. Outlives the redraw that a viewing starting or ending causes. */
let lastDrawn: string | null = null;

/** The bar shown on every screen while staff view the app as a user: who, read-only, minutes left, End. Draws nothing for everyone else. Also
 * starts the app from Home each time the account changes, since the screen it was on belonged to the other one. See
 * docs/plans/admin-view-as-user.md. */
export function ViewingAsBar() {
  const viewing = useViewingAs();
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  const [ending, setEnding] = useState(false);
  const account = viewing?.sessionId ?? "own";
  const expiresAt = viewing?.expiresAt ?? null;

  useEffect(() => {
    const changed = lastDrawn !== null && lastDrawn !== account;
    lastDrawn = account;
    if (!changed) return;
    // After the navigator beside this bar has mounted.
    const timer = setTimeout(() => {
      if (router.canDismiss()) router.dismissAll();
      router.replace("/");
    }, 0);
    return () => clearTimeout(timer);
  }, [account, router]);

  useEffect(() => {
    if (expiresAt === null) return;
    const check = () => {
      setNow(Date.now());
      if (expiresAt <= Date.now()) void endViewing().then((ended) => ended && tellViewingEnded());
    };
    const timer = setInterval(check, 15_000);
    const sub = AppState.addEventListener("change", (state) => state === "active" && check());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [expiresAt]);

  if (!viewing) return null;
  const minutes = Math.max(0, Math.ceil((viewing.expiresAt - now) / 60_000));

  return (
    <View
      accessibilityRole="alert"
      style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: RED }}
    >
      <Text numberOfLines={2} style={{ flex: 1, color: "#fff", fontSize: 13, fontWeight: "600" }}>
        Viewing as {viewing.name} · read-only · {minutes} min left
      </Text>
      <Pressable
        accessibilityRole="button"
        disabled={ending}
        hitSlop={8}
        onPress={() => {
          setEnding(true);
          void endViewing().finally(() => setEnding(false));
        }}
        style={{ backgroundColor: "#fff", borderRadius: 6, paddingHorizontal: 14, paddingVertical: 6 }}
      >
        <Text style={{ color: RED, fontSize: 13, fontWeight: "700" }}>{ending ? "Ending…" : "End"}</Text>
      </Pressable>
    </View>
  );
}
