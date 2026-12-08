"use client";

import { Fragment, useState } from "react";
import type { NotificationDaySummaryDto, NotificationLogEntryDto } from "@bhavano/types/notificationLog";
import { fetchNotificationDayDetailAction } from "@/app/actions/admin";
import { formatDateTime, marketZoneLabel } from "@/lib/formatDateTime";

const dash = <span style={{ color: "var(--muted)" }}>—</span>;

const CHANNEL_LABELS: Record<string, string> = {
  email: "Email",
  whatsapp: "WhatsApp",
  push: "Push",
  sms: "SMS",
  in_app: "In-app",
};

/** What the status means, in the words an admin would use. `delivered` for an in-app message means
 * it is in the owner's inbox but not opened yet. */
const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  read: { label: "Read", color: "var(--green)" },
  delivered: { label: "Delivered, not read", color: "var(--gold)" },
  deleted: { label: "Deleted", color: "var(--muted)" },
  sent: { label: "Sent", color: "var(--muted)" },
  failed: { label: "Failed", color: "var(--danger)" },
};

/** One row per calendar day in the market's zone, copying PageVisitsTable's exact lazy-load-per-row pattern:
 * `expandedDays: Set<string>` tracks which days are open, `details` is a fetch-once cache keyed
 * by date so toggling a day never re-fetches once it's been loaded. `filters` are whatever the
 * page's own Channel/Kind/User fields currently say — changing them resubmits the filter form,
 * which remounts this component fresh, so the per-date cache never goes stale against them. */
export function NotificationLogTable({
  items,
  filters,
}: {
  items: NotificationDaySummaryDto[];
  filters?: { channel?: string; kind?: string; userId?: string };
}) {
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
  const [details, setDetails] = useState<Record<string, NotificationLogEntryDto[] | "loading" | "error">>({});

  async function onToggle(date: string) {
    setExpandedDays((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
    if (details[date] !== undefined) return;

    setDetails((prev) => ({ ...prev, [date]: "loading" }));
    const result = await fetchNotificationDayDetailAction(date, filters);
    setDetails((prev) => ({ ...prev, [date]: result.success ? result.entries : "error" }));
  }

  return (
    <tbody>
      {items.map((day) => {
        const isOpen = expandedDays.has(day.date);
        const total = day.email + day.whatsapp + day.push + day.inApp;
        return (
          <Fragment key={day.date}>
            <tr style={{ borderTop: "1px solid var(--border)" }}>
              <td style={tdStyle}>
                <button
                  type="button"
                  onClick={() => onToggle(day.date)}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    cursor: "pointer",
                    color: "var(--green)",
                    fontWeight: 700,
                    fontSize: "inherit",
                    textDecoration: "underline",
                  }}
                >
                  {day.date}
                </button>
              </td>
              <td style={tdStyle}>{day.email.toLocaleString()}</td>
              <td style={tdStyle}>{day.whatsapp.toLocaleString()}</td>
              <td style={tdStyle}>{day.push.toLocaleString()}</td>
              <td style={tdStyle}>{day.inApp.toLocaleString()}</td>
              <td style={{ ...tdStyle, fontWeight: 700 }}>{total.toLocaleString()}</td>
            </tr>
            {isOpen && (
              <tr>
                <td colSpan={6} style={{ padding: 0, borderTop: "1px solid var(--border)" }}>
                  <DayDetailPanel state={details[day.date]} />
                </td>
              </tr>
            )}
          </Fragment>
        );
      })}
      {items.length === 0 && (
        <tr style={{ borderTop: "1px solid var(--border)" }}>
          <td colSpan={6} style={{ ...tdStyle, color: "var(--muted)", textAlign: "center", padding: "20px 12px" }}>
            No notifications sent in this range.
          </td>
        </tr>
      )}
    </tbody>
  );
}

function DayDetailPanel({ state }: { state: NotificationLogEntryDto[] | "loading" | "error" | undefined }) {
  if (state === undefined || state === "loading") {
    return <p style={{ fontSize: 13, color: "var(--muted)", padding: 16, margin: 0 }}>Loading…</p>;
  }
  if (state === "error") {
    return <p style={{ fontSize: 13, color: "var(--danger)", padding: 16, margin: 0 }}>Failed to load this day&apos;s notifications.</p>;
  }
  if (state.length === 0) {
    return <p style={{ fontSize: 13, color: "var(--muted)", padding: 16, margin: 0 }}>No notifications recorded for this day.</p>;
  }

  return (
    // `width: 0` + `minWidth: 100%` keeps this box from contributing its table's width to the
    // enclosing cell. Without it the cell grew to fit the (now seven-column) detail table, the
    // main table grew with it, and this container never overflowed, so it never scrolled.
    <div style={{ width: 0, minWidth: "100%", padding: 16, background: "var(--bg)", overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
        <thead>
          <tr style={{ textAlign: "left" }}>
            <th style={innerThStyle}>Time ({marketZoneLabel()})</th>
            <th style={innerThStyle}>Kind</th>
            <th style={innerThStyle}>Channel</th>
            <th style={innerThStyle} title="The first channel the owner chose, for alerts about messages, interest and number views">Owner's choice</th>
            <th style={innerThStyle}>User</th>
            <th style={innerThStyle}>Listing</th>
            <th style={innerThStyle}>Status</th>
            <th style={innerThStyle}>Status time ({marketZoneLabel()})</th>
          </tr>
        </thead>
        <tbody>
          {state.map((entry, i) => (
            <tr key={`${entry.userId ?? "unknown"}-${entry.kind}-${entry.sentAt}-${i}`} style={{ borderTop: "1px solid var(--border)" }}>
              <td style={innerTdStyle}>{formatDateTime(entry.sentAt)}</td>
              <td style={innerTdStyle}>{entry.kind}</td>
              <td style={innerTdStyle}>{CHANNEL_LABELS[entry.channel] ?? entry.channel}</td>
              <td style={innerTdStyle}>
                {entry.preferredChannel === undefined ? (
                  dash
                ) : entry.preferredChannel === null ? (
                  <span style={{ color: "var(--muted)" }}>Not chosen</span>
                ) : (
                  <span style={{ fontWeight: entry.preferredChannel === entry.channel ? 400 : 700 }}>
                    {CHANNEL_LABELS[entry.preferredChannel] ?? entry.preferredChannel}
                  </span>
                )}
              </td>
              <td style={innerTdStyle}>
                {entry.userId ? (
                  <a href={`/users/${entry.userId}`} style={{ color: "var(--green)", fontWeight: 700 }}>
                    {entry.userName ?? entry.userPhone ?? entry.userEmail ?? entry.userId}
                  </a>
                ) : (
                  // Only ever a pre-fix saved_search_match row — see NotificationLogEntryDto's
                  // own doc comment for why there's genuinely no recipient to recover here.
                  <span style={{ color: "var(--muted)" }} title="Logged before this could record who matched">
                    Unknown recipient
                  </span>
                )}
              </td>
              <td style={innerTdStyle}>
                {entry.listingId ? (
                  <a href={`/listings/${entry.listingId}`} style={{ color: "var(--green)", fontWeight: 700 }}>
                    {entry.listingTitle ?? entry.listingId}
                  </a>
                ) : (
                  dash
                )}
              </td>
              <td style={innerTdStyle}>
                {entry.deliveryStatus ? (
                  <span style={{ fontWeight: 700, color: STATUS_LABELS[entry.deliveryStatus]?.color ?? "var(--text)" }}>
                    {STATUS_LABELS[entry.deliveryStatus]?.label ?? entry.deliveryStatus}
                  </span>
                ) : (
                  <span style={{ color: "var(--muted)" }} title="This channel does not report delivery or read status">
                    Not tracked
                  </span>
                )}
              </td>
              <td style={innerTdStyle}>{entry.deliveryStatusAt ? formatDateTime(entry.deliveryStatusAt) : dash}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const tdStyle: React.CSSProperties = { padding: "9px 12px", verticalAlign: "top" };

const innerThStyle: React.CSSProperties = {
  padding: "6px 10px",
  fontSize: 11,
  fontWeight: 700,
  color: "var(--muted)",
  whiteSpace: "nowrap",
};

const innerTdStyle: React.CSSProperties = { padding: "7px 10px", verticalAlign: "top", whiteSpace: "nowrap" };
