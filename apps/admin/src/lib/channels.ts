import type { Channel, ChannelFigures, ChannelMeasure, ChannelsDto } from "@bhavano/types/channels";

/** Names, colours and arithmetic for the Channels page. No React, so it can be tested. */

/** Colours are fixed to the channel, and match "Where buyers came from" on Ads and sales where the two share a group. */
export const CHANNEL_GROUPS: Record<Channel, { name: string; color: string; includes: string }> = {
  google_ads: { name: "Google Ads", color: "var(--series-3)", includes: "Clicks on our Google ads." },
  meta_ads: { name: "Facebook and Instagram ads", color: "var(--series-4)", includes: "Clicks on our paid Facebook and Instagram ads." },
  app: { name: "App and app stores", color: "var(--series-5)", includes: "Visits: every time the app is opened, whoever first brought the person. Everything else: people who came from an app store." },
  search: { name: "Free search", color: "var(--series-6)", includes: "Unpaid results on Google, Bing and other search engines." },
  social: { name: "Social and shares", color: "var(--series-1)", includes: "Unpaid links on Facebook, WhatsApp and similar, and listings people shared." },
  ai: { name: "AI assistants", color: "var(--series-2)", includes: "ChatGPT, Gemini, Perplexity and similar." },
  direct: { name: "Direct or not known", color: "var(--series-7)", includes: "Typed the address, used a bookmark, or came in a way that leaves no trace." },
  other: { name: "Other sites", color: "var(--muted)", includes: "Links on any other site, and in emails." },
};

export const MEASURES: { measure: ChannelMeasure; label: string; title: string }[] = [
  { measure: "visits", label: "Visits", title: "Visits" },
  { measure: "signups", label: "Sign-ups", title: "Sign-ups" },
  { measure: "listings", label: "Listings", title: "Listings posted" },
  { measure: "payments", label: "Payments", title: "Payments" },
  { measure: "sales", label: "Sales", title: "Sales" },
];

/** Each channel's part of one measure, in percent. Null when there is nothing, or nothing known, to share out. */
export function shares(data: Pick<ChannelsDto, "rows" | "totals">, measure: ChannelMeasure): { channel: Channel; value: number; percent: number }[] | null {
  const total = data.totals[measure];
  if (!total) return null;
  return data.rows.flatMap((r) => (r[measure] ? [{ channel: r.channel, value: r[measure], percent: (r[measure] / total) * 100 }] : []));
}

/** "94%", but "under 1%" rather than 0% for something that did happen. */
export function shareLabel(percent: number): string {
  return percent > 0 && percent < 1 ? "under 1%" : `${Math.round(percent)}%`;
}

/** Every unpaid channel together: all but the two kinds of ads. */
export function unpaid(rows: ChannelsDto["rows"]): ChannelFigures {
  const free = rows.filter((r) => r.channel !== "google_ads" && r.channel !== "meta_ads");
  const sum = (m: Exclude<ChannelMeasure, "visits">) => free.reduce((s, r) => s + r[m], 0);
  return {
    visits: free.every((r) => r.visits === null) ? null : free.reduce((s, r) => s + (r.visits ?? 0), 0),
    signups: sum("signups"),
    listings: sum("listings"),
    payments: sum("payments"),
    sales: sum("sales"),
  };
}
