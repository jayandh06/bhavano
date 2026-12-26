"use client";

import { useState, useTransition } from "react";
import {
  APP_AND_EMAIL_NOTE,
  OWNER_ALERT_CHANNEL_LABELS,
  ownerAlertChannelsFor,
  ownerAlertNoteFor,
  switchableChannelsFor,
  isPaidOwnerAlertChannel,
  paidChannelOpen,
  type OwnerAlertChannel,
  type OwnerAlertPreferenceDto,
} from "@bhavano/types/ownerAlerts";
import { getAlertPreferencesAction, saveAlertOffChannelsAction, saveAlertPrimaryChannelAction } from "@/app/actions/users";
import { Icon } from "./Icon";
import { InstallAppAlertBanner } from "./InstallAppAlertBanner";
import { AddEmailForAlerts } from "./AddEmailForAlerts";
import { useMarket } from "@/lib/useMarket";

/** Why a channel cannot be picked as the first choice. */
const UNAVAILABLE_HINT: Record<OwnerAlertChannel, string> = {
  push: "Install the Bhavano app and log in to use this",
  whatsapp: "Add your phone number to use this",
  sms: "Add your phone number to use this",
  email: "Add your email below to use this",
};

/** Where the advertiser says how to reach them when a seeker messages, shows interest or views their number. One primary channel is the whole question
 * (a ranked list is too heavy on a phone); the others follow in the default order as fallbacks. See docs/plans/owner-notification-channel-preferences.md. */
export function AlertPreferenceCard({ preference }: { preference: OwnerAlertPreferenceDto }) {
  const market = useMarket();
  const [current, setCurrent] = useState(preference);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function choose(channel: OwnerAlertChannel) {
    setError(null);
    startTransition(async () => {
      const result = await saveAlertPrimaryChannelAction(channel);
      if (result.success && result.preference) setCurrent(result.preference);
      else setError(result.error ?? "Could not save");
    });
  }

  function toggleOff(channel: OwnerAlertChannel, turnOff: boolean) {
    setError(null);
    const next = turnOff ? [...off, channel] : off.filter((c) => c !== channel);
    startTransition(async () => {
      const result = await saveAlertOffChannelsAction(next);
      if (result.success && result.preference) setCurrent(result.preference);
      else setError(result.error ?? "Could not save");
    });
  }

  const off = current.offChannels ?? [];
  const primary = current.confirmed ? current.channels[0] : null;
  const marketChannels = ownerAlertChannelsFor(market.phoneAlerts);
  const fallbacks = current.channels.filter(
    (c) => c !== current.channels[0] && marketChannels.includes(c) && current.available[c] && !off.includes(c),
  );

  // Shown in every market: where there are no WhatsApp / SMS alerts (US) it offers the app and email, with an email switch.
  const switchable = switchableChannelsFor(market.phoneAlerts);
  return (
    <section className="border border-border rounded-2xl p-6 bg-surface">
      {!current.available.push && <InstallAppAlertBanner campaign="profile" />}
      <div className="font-lora text-lg font-bold text-text mb-1 flex items-center gap-2">
        <Icon name="bell" /> How should we alert you?
      </div>
      <p className="text-[13px] text-muted m-0 mb-3">
        When someone messages you, shows interest or views your number, we tell you here first. {ownerAlertNoteFor(market.phoneAlerts, current.freeAdChannels)} {APP_AND_EMAIL_NOTE}
      </p>
      <div className="flex flex-col gap-2" role="radiogroup" aria-label="First alert channel">
        {marketChannels.map((channel) => {
          const switchedOff = off.includes(channel);
          const usable = current.available[channel] && !switchedOff;
          const selected = primary === channel;
          return (
            <label
              key={channel}
              className={`flex items-start gap-2.5 text-[13px] rounded-lg border px-3 py-2 ${
                selected ? "border-green bg-green/5" : "border-border"
              } ${usable ? "cursor-pointer" : "opacity-60"}`}
            >
              <input
                type="radio"
                name="alert-channel"
                className="mt-0.5"
                checked={selected}
                disabled={!usable || pending}
                onChange={() => choose(channel)}
              />
              <span>
                <span className="font-semibold text-text">{OWNER_ALERT_CHANNEL_LABELS[channel]}</span>
                {isPaidOwnerAlertChannel(channel) && paidChannelOpen(channel, false, current.freeAdChannels) ? (
                  <span className="text-muted"> (on for all ads)</span>
                ) : isPaidOwnerAlertChannel(channel) ? (
                  <span className="ml-1.5 rounded-full bg-[color:var(--gold)]/20 px-2 py-0.5 text-[11px] font-bold text-text">Featured ads</span>
                ) : (
                  <span className="text-muted"> (free{channel === "push" ? ", fastest" : ""})</span>
                )}
                {switchedOff ? (
                  <span className="block text-muted">Switched off below</span>
                ) : (
                  !usable && <span className="block text-muted">{UNAVAILABLE_HINT[channel]}</span>
                )}
              </span>
            </label>
          );
        })}
      </div>
      {primary && fallbacks.length > 0 && (
        <p className="text-[12px] text-muted m-0 mt-3">
          If that cannot reach you, we try {fallbacks.map((c) => OWNER_ALERT_CHANNEL_LABELS[c]).join(", then ")}.
        </p>
      )}
      <div className="mt-4 border-t border-border pt-3">
        <div className="text-[13px] font-semibold text-text">Messages about your ads</div>
        <p className="text-[12px] text-muted m-0 mb-2">
          Switch a channel off and we won&apos;t use it for alerts and reminders about your ads. Login codes, receipts and messages about your
          account still arrive. To stop app notifications, turn them off in your phone&apos;s settings.
        </p>
        <div className="flex flex-col gap-1.5">
          {switchable.map((channel) => (
            <label key={channel} className="flex items-center justify-between gap-3 text-[13px] cursor-pointer">
              <span className="text-text">{OWNER_ALERT_CHANNEL_LABELS[channel]}</span>
              <span className="flex items-center gap-2 text-muted">
                {off.includes(channel) ? "Off" : "On"}
                <input
                  type="checkbox"
                  role="switch"
                  aria-label={`${OWNER_ALERT_CHANNEL_LABELS[channel]} messages about your ads`}
                  checked={!off.includes(channel)}
                  disabled={pending}
                  onChange={(e) => toggleOff(channel, !e.target.checked)}
                />
              </span>
            </label>
          ))}
        </div>
      </div>
      {!current.available.email && (
        <AddEmailForAlerts
          onAdded={() =>
            void getAlertPreferencesAction().then((fresh) => {
              if (fresh) setCurrent(fresh);
            })
          }
        />
      )}
      {error && <p className="text-[12px] text-red-600 m-0 mt-2">{error}</p>}
    </section>
  );
}
