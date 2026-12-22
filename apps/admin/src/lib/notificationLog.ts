import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CATEGORY_IDS,
  notificationKindInfo,
  type NotificationCategory,
} from "@bhavano/types/notificationLog";
import { carriedValue, str, type SearchParams } from "./searchParams";

const CHANNEL_LABELS = new Map([
  ["email", "Email"],
  ["whatsapp", "WhatsApp"],
  ["push", "Push"],
  ["sms", "SMS"],
  ["in_app", "In-app"],
  ["skipped", "Not sent"],
]);

export function notificationChannelLabel(channel: string): string {
  return CHANNEL_LABELS.get(channel) ?? channel;
}

function parseCategory(raw: string | undefined): NotificationCategory | undefined {
  return NOTIFICATION_CATEGORY_IDS.find((id) => id === raw);
}

/** The category and kind to filter by. A picked kind decides the category, so the two can never contradict each other and show nothing. */
export function categoryAndKind(sp: SearchParams): { category?: NotificationCategory; kind?: string } {
  const rawKind = str(sp.kind);
  if (rawKind && rawKind !== "any") return { category: notificationKindInfo(rawKind).category, kind: rawKind };
  return { category: parseCategory(str(sp.category)) };
}

/** This page with some filters changed and the rest kept; `undefined` removes one. Always carries a query, so a link to "everything" is not
 * mistaken for a bare visit, which would bring back the remembered filters. */
export function notificationLogHref(sp: SearchParams, changes: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...sp, ...changes })) {
    const v = carriedValue(key, value);
    if (v !== undefined) params.set(key, v);
  }
  if (params.toString() === "") params.set("category", "any");
  return `/notification-log?${params.toString()}`;
}

/** The message type dropdown's groups, in category order, each sorted by label. */
export function groupKinds(kinds: string[]): { label: string; kinds: { value: string; label: string }[] }[] {
  return NOTIFICATION_CATEGORIES.map((category) => ({
    label: category.label,
    kinds: kinds
      .filter((kind) => notificationKindInfo(kind).category === category.id)
      .map((value) => ({ value, label: notificationKindInfo(value).label }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  })).filter((group) => group.kinds.length > 0);
}

/** "42%", "<1%" for a small but real share, or null when there is nothing to divide by. */
export function percent(part: number, whole: number): string | null {
  if (whole === 0) return null;
  const value = (part / whole) * 100;
  return part > 0 && value < 1 ? "<1%" : `${Math.round(value)}%`;
}
