import { marketZoneLabel } from "@/lib/formatDateTime";
import { requireAdmin } from "@/lib/requireAdmin";
import { fetchNotificationDailySummary, fetchNotificationKinds } from "@/lib/bff";
import { str, type SearchParams } from "@/lib/searchParams";
import { marketDaysAgo, marketDayEnd, marketDayStart, marketToday } from "@/lib/dateRangeDefaults";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { NotificationLogTable } from "@/components/NotificationLogTable";
import { FullPageLink } from "@/components/FullPageLink";
import { SelectField } from "@/components/SelectField";
import { UserPicker } from "@/components/UserPicker";

/** Per-day counts of every email/WhatsApp/push notification sent (both `ListingNotificationLog`
 * and `UserNotificationLog` rows), across every notification kind in the system — the existing
 * real-time ones (new message, favourite, interest) as well as the posted-ad reminder and daily
 * activity digest. 7-day default, same reasoning as post-funnel's: a single day's counts are too
 * small to be very informative on their own. Which users/listings were notified on a given day is
 * fetched only when that day's row is clicked — see NotificationLogTable. */
export default async function NotificationLogPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { accessToken } = await requireAdmin();
  const sp = await searchParams;

  const from = str(sp.from) ?? marketDaysAgo(7);
  const to = str(sp.to) ?? marketToday();
  // "any" is this page's own sentinel for "no filter" (the <select>'s own default option) — see
  // post-funnel/page.tsx's identical convention.
  const rawChannel = str(sp.channel);
  const channel = rawChannel && rawChannel !== "any" ? rawChannel : undefined;
  const rawKind = str(sp.kind);
  const kind = rawKind && rawKind !== "any" ? rawKind : undefined;
  const userId = str(sp.userId);
  const userLabel = str(sp.userLabel);

  const [items, kinds] = await Promise.all([
    fetchNotificationDailySummary(accessToken, {
      from: marketDayStart(from),
      to: marketDayEnd(to),
      channel,
      kind,
      userId,
    }),
    fetchNotificationKinds(accessToken),
  ]);

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <FullPageLink href="/" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          ← Back to dashboard
        </FullPageLink>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 6px" }}>Notification log</h1>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 20px" }}>
          One row per {marketZoneLabel()} calendar day. Click a day to load which users and listings were notified
          on each channel.
        </p>

        <form method="get" autoComplete="off">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 12,
              alignItems: "flex-end",
              marginBottom: 24,
              padding: 16,
              border: "1px solid var(--border)",
              borderRadius: 10,
              background: "var(--surface)",
            }}
          >
            <Field label={`Date range (${marketZoneLabel()})`}>
              <DateRangeFilter basePath="/notification-log" sp={sp} currentFrom={from} currentTo={to}>
                <Field label={`From (${marketZoneLabel()})`}>
                  <input type="date" name="from" defaultValue={from} style={dateInputStyle} />
                </Field>
                <Field label={`To (${marketZoneLabel()})`}>
                  <input type="date" name="to" defaultValue={to} style={dateInputStyle} />
                </Field>
              </DateRangeFilter>
            </Field>

            <Field label="Channel">
              <SelectField name="channel" defaultValue={channel ?? "any"} style={selectStyle}>
                <option value="any">Every channel</option>
                <option value="email">Email</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="push">Push</option>
                <option value="in_app">In-app message</option>
              </SelectField>
            </Field>

            <Field label="Kind">
              <SelectField name="kind" defaultValue={kind ?? "any"} style={selectStyle}>
                <option value="any">Every kind</option>
                {kinds.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </SelectField>
            </Field>

            <Field label="User">
              <UserPicker name="userId" labelName="userLabel" defaultUserId={userId} defaultLabel={userLabel} />
            </Field>

            <button type="submit" style={applyButtonStyle}>
              Apply filters
            </button>
          </div>

          <div style={{ overflowX: "auto", border: "1px solid var(--border)", borderRadius: 10 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: "var(--surface-alt)", textAlign: "left" }}>
                  <th style={thStyle}>Date ({marketZoneLabel()})</th>
                  <th style={thStyle}>Email</th>
                  <th style={thStyle}>WhatsApp</th>
                  <th style={thStyle}>Push</th>
                  <th style={thStyle}>In-app</th>
                  <th style={thStyle}>Total</th>
                </tr>
              </thead>
              <NotificationLogTable items={items} filters={{ channel, kind, userId }} />
            </table>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <label style={{ fontSize: 11.5, fontWeight: 700, color: "var(--muted)" }}>{label}</label>
      {children}
    </div>
  );
}

const dateInputStyle: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 9,
  padding: "8px 10px",
  fontSize: 13.5,
  background: "var(--surface)",
  color: "var(--text)",
};

const selectStyle: React.CSSProperties = { ...dateInputStyle, minWidth: 150 };

const applyButtonStyle: React.CSSProperties = {
  background: "var(--green-fill)",
  color: "var(--on-green)",
  border: "none",
  borderRadius: 8,
  padding: "10px 16px",
  fontSize: 13.5,
  fontWeight: 700,
  cursor: "pointer",
};

const thStyle: React.CSSProperties = { padding: "10px 12px", fontSize: 11.5, fontWeight: 700, color: "var(--muted)", whiteSpace: "nowrap" };
