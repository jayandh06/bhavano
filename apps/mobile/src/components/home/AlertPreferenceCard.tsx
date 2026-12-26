import { useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import {
  APP_AND_EMAIL_NOTE,
  OWNER_ALERT_CHANNEL_LABELS,
  ownerAlertChannelsFor,
  ownerAlertNoteFor,
  switchableChannelsFor,
  isPaidOwnerAlertChannel,
  paidChannelOpen,
  withPrimaryChannel,
  type OwnerAlertChannel,
} from "@bhavano/types/ownerAlerts";
import { useAppTheme } from "../../theme/ThemeContext";
import { saveAlertOffChannels, saveAlertPreferences } from "../../lib/bffClient";
import { useAlertPreferencesQuery } from "../../lib/queries";
import { Icon } from "../Icon";
import { AddEmailForAlerts } from "./AddEmailForAlerts";
import { useMarket } from "../../lib/market";

const UNAVAILABLE_HINT: Record<OwnerAlertChannel, string> = {
  push: "Turn on notifications for Bhavano to use this",
  whatsapp: "Add your phone number to use this",
  sms: "Add your phone number to use this",
  email: "Add your email below to use this",
};

/** Where the advertiser says how to reach them when a seeker messages, shows interest or views their number. One primary channel is the whole question;
 * the rest follow in order as fallbacks. WhatsApp and SMS are tagged Featured: they are used for Featured ads only. */
function AlertPreferenceCardInner({ accessToken }: { accessToken: string }) {
  const { colors } = useAppTheme();
  const queryClient = useQueryClient();
  const { data: preference } = useAlertPreferencesQuery(accessToken);
  const market = useMarket();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!preference) return null;
  // Where there are no WhatsApp / SMS alerts (US) the card offers the app and email, with an email switch.
  const options = ownerAlertChannelsFor(market.phoneAlerts);
  const switchable = switchableChannelsFor(market.phoneAlerts);
  const off = preference.offChannels ?? [];
  const primary = preference.confirmed ? preference.channels[0] : null;
  const fallbacks = preference.channels.filter(
    (c) => c !== preference.channels[0] && options.includes(c) && preference.available[c] && !off.includes(c),
  );

  async function choose(channel: OwnerAlertChannel) {
    if (!preference || saving) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await saveAlertPreferences(accessToken, withPrimaryChannel(preference.channels, channel));
      queryClient.setQueryData(["alertPreferences", accessToken], saved);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  async function toggleOff(channel: OwnerAlertChannel, turnOff: boolean) {
    if (!preference || saving) return;
    setSaving(true);
    setError(null);
    try {
      const next = turnOff ? [...off, channel] : off.filter((c) => c !== channel);
      const saved = await saveAlertOffChannels(accessToken, next);
      queryClient.setQueryData(["alertPreferences", accessToken], saved);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
        <Icon name="bell" size={15} color={colors.text} />
        <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>
          How should we alert you?
        </Text>
      </View>
      <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 8 }}>
        When someone messages you, shows interest or views your number. {ownerAlertNoteFor(market.phoneAlerts, preference.freeAdChannels)} {APP_AND_EMAIL_NOTE}
      </Text>
      {options.map((channel) => {
        const switchedOff = off.includes(channel);
        const usable = preference.available[channel] && !switchedOff;
        const selected = primary === channel;
        return (
          <Pressable
            key={channel}
            disabled={!usable || saving}
            onPress={() => void choose(channel)}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled: !usable }}
            style={[
              styles.option,
              { borderColor: selected ? colors.green : colors.border, opacity: usable ? 1 : 0.55 },
            ]}
          >
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700" }}>
              {OWNER_ALERT_CHANNEL_LABELS[channel]}
              <Text style={{ color: colors.muted, fontWeight: "400" }}>
                {isPaidOwnerAlertChannel(channel) ? (paidChannelOpen(channel, false, preference.freeAdChannels) ? " (on for all ads)" : "  Featured ads") : channel === "push" ? " (free, fastest)" : " (free)"}
              </Text>
            </Text>
            {switchedOff ? (
              <Text style={{ color: colors.muted, fontSize: 12 }}>Switched off below</Text>
            ) : (
              !usable && <Text style={{ color: colors.muted, fontSize: 12 }}>{UNAVAILABLE_HINT[channel]}</Text>
            )}
          </Pressable>
        );
      })}
      {primary && fallbacks.length > 0 && (
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>
          If that cannot reach you, we try {fallbacks.map((c) => OWNER_ALERT_CHANNEL_LABELS[c]).join(", then ")}.
        </Text>
      )}
      <View style={[styles.switches, { borderTopColor: colors.border }]}>
        <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700" }}>Messages about your ads</Text>
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>
          Switch a channel off and we won't use it for alerts and reminders about your ads. Login codes, receipts and messages about your account still
          arrive. To stop app notifications, turn them off in your phone's settings.
        </Text>
        {switchable.map((channel) => (
          <View key={channel} style={styles.switchRow}>
            <Text style={{ color: colors.text, fontSize: 13 }}>{OWNER_ALERT_CHANNEL_LABELS[channel]}</Text>
            <Switch
              value={!off.includes(channel)}
              disabled={saving}
              onValueChange={(on) => void toggleOff(channel, !on)}
              accessibilityLabel={`${OWNER_ALERT_CHANNEL_LABELS[channel]} messages about your ads`}
            />
          </View>
        ))}
      </View>
      {!preference.available.email && (
        <AddEmailForAlerts
          accessToken={accessToken}
          onAdded={() => void queryClient.invalidateQueries({ queryKey: ["alertPreferences", accessToken] })}
        />
      )}
      {error && <Text style={{ color: "#c0392b", fontSize: 12, marginTop: 6 }}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 4 },
  option: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, marginTop: 4 },
  switches: { borderTopWidth: 1, marginTop: 10, paddingTop: 10, gap: 2 },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 2 },
});

/** Shown in every market; the channels on offer follow `MarketConfig.phoneAlerts`. */
export function AlertPreferenceCard(props: Parameters<typeof AlertPreferenceCardInner>[0]) {
  return <AlertPreferenceCardInner {...props} />;
}
