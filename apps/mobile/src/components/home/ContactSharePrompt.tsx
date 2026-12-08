import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { shouldAskContactShare, type ContactSharePreferenceDto } from "@bhavano/types/seekerContact";
import { useAppTheme } from "../../theme/ThemeContext";
import { fetchContactShare, saveContactShare } from "../../lib/bffClient";

/** Listing screen, under the contact buttons: the one-time "let owners call you?" question in opt-in mode (Seeker contact), for someone who has not chosen yet and
 * has a verified phone. Either answer is saved on the account, so it is asked once across the website and both apps. Inline, never a sheet over the listing.
 * Same rule as the website's ContactShareNotice; see docs/plans/featured-seeker-contact-for-owners.md. */
export function ContactSharePrompt({ accessToken }: { accessToken: string }) {
  const { colors } = useAppTheme();
  const [pref, setPref] = useState<ContactSharePreferenceDto | null>(null);
  const [asked, setAsked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchContactShare(accessToken)
      .then((p) => {
        if (cancelled) return;
        setPref(p);
        setAsked(shouldAskContactShare(p));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  if (!asked || !pref) return null;

  async function answer(sharing: boolean) {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      setPref(await saveContactShare(accessToken, sharing));
    } catch {
      setError("Could not save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  if (pref.choice !== "unset") {
    return (
      <Text style={{ fontSize: 12, color: colors.muted, marginTop: 8 }}>
        {pref.sharing
          ? "Done. Owners of Featured ads you show interest in can call you. Change this in Account."
          : "Got it, owners won’t see your number. Change this in Account."}
      </Text>
    );
  }

  return (
    <View style={{ borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 10, padding: 12, marginTop: 12 }}>
      <Text style={{ fontSize: 13, fontWeight: "700", color: colors.text }}>Let owners call you?</Text>
      <Text style={{ fontSize: 12.5, color: colors.muted, marginTop: 4 }}>
        Owners of Featured ads you show interest in could see your verified number and call or text you. You can change this any time in Account.
      </Text>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
        <Pressable
          onPress={() => void answer(true)}
          disabled={saving}
          style={{ backgroundColor: colors.green, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8, opacity: saving ? 0.6 : 1 }}
        >
          <Text style={{ color: "#fff", fontSize: 13, fontWeight: "700" }}>Yes, they can call me</Text>
        </Pressable>
        <Pressable
          onPress={() => void answer(false)}
          disabled={saving}
          style={{ borderWidth: 1.5, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8, opacity: saving ? 0.6 : 1 }}
        >
          <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700" }}>No thanks</Text>
        </Pressable>
      </View>
      {error ? <Text style={{ color: "#c0554b", fontSize: 12.5, marginTop: 8 }}>{error}</Text> : null}
    </View>
  );
}
