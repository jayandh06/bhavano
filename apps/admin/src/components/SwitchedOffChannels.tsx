import type { OwnerAlertChannel } from "@bhavano/types/ownerAlerts";
import { switchedOffChannelsText } from "@/lib/switchedOffChannels";

/** "Switched off: WhatsApp, Email" under the alert order on the user page. A switched-off channel is never used for alerts and reminders about the
 * owner's ads; shown in red so it explains a "why didn't they get it" question at a glance. */
export function SwitchedOffChannels({ channels }: { channels: OwnerAlertChannel[] | undefined }) {
  const text = switchedOffChannelsText(channels);
  if (!text) return null;
  const any = !!channels && channels.length > 0;
  return (
    <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 4 }}>
      Switched off for alerts and reminders:{" "}
      <span style={any ? { color: "var(--danger)", fontWeight: 700 } : undefined}>{text}</span>
    </div>
  );
}
