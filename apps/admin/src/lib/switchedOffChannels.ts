import { OWNER_ALERT_CHANNEL_LABELS, type OwnerAlertChannel } from "@bhavano/types/ownerAlerts";

/** The admin user page's line for the owner's on/off switches (docs/plans/owner-channel-off-switches.md). Null when the server predates them. */
export function switchedOffChannelsText(channels: OwnerAlertChannel[] | undefined): string | null {
  if (!channels) return null;
  if (channels.length === 0) return "none (WhatsApp, SMS and email all on)";
  return channels.map((c) => OWNER_ALERT_CHANNEL_LABELS[c]).join(", ");
}
