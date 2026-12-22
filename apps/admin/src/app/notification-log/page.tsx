import {
  NOTIFICATION_CATEGORIES,
  notificationKindInfo,
  type NotificationCounts,
  type NotificationKindSummaryDto,
  type NotificationRecipientDto,
} from "@bhavano/types/notificationLog";
import { formatDateTime, marketZoneLabel } from "@/lib/formatDateTime";
import { requireAdmin } from "@/lib/requireAdmin";
import { fetchNotificationKinds, fetchNotificationOverview } from "@/lib/bff";
import { str, type SearchParams } from "@/lib/searchParams";
import { categoryAndKind, groupKinds, notificationLogHref, percent } from "@/lib/notificationLog";
import { marketDaysAgo, marketDayEnd, marketDayStart, marketToday } from "@/lib/dateRangeDefaults";
import { CLEAR_FILTERS_PARAM } from "@/lib/rememberedFilters";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { NotificationLogTable } from "@/components/NotificationLogTable";
import { FullPageLink } from "@/components/FullPageLink";
import { SelectField } from "@/components/SelectField";
import { UserPicker } from "@/components/UserPicker";

/** Everything the system sent to users (`ListingNotificationLog` and `UserNotificationLog`), grouped by what it was for: welcome, promotion,
 * request, user activity and so on (docs/plans/admin-notification-log-categories.md). The category tiles filter everything below them.
 * 7-day default, same reasoning as post-funnel's: a single day's counts are too small to be very informative on their own. One day's actual
 * messages are fetched only when that day is clicked — see NotificationLogTable.
 *
 * Filter links are full page loads, not `<Link>`s: the filter form's fields are uncontrolled, so a soft navigation would leave them (and the
 * day table's per-day cache) on the previous filters. */
export default async function NotificationLogPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { accessToken } = await requireAdmin();
  const sp = await searchParams;

  const from = str(sp.from) ?? marketDaysAgo(7);
  const to = str(sp.to) ?? marketToday();
  // "any" is this page's own sentinel for "no filter" (the <select>'s own default option) — see
  // post-funnel/page.tsx's identical convention.
  const rawChannel = str(sp.channel);
  const channel = rawChannel && rawChannel !== "any" ? rawChannel : undefined;
  const { category, kind } = categoryAndKind(sp);
  const userId = str(sp.userId) || undefined;
  const userLabel = str(sp.userLabel);

  const [overview, kinds] = await Promise.all([
    fetchNotificationOverview(accessToken, {
      from: marketDayStart(from),
      to: marketDayEnd(to),
      channel,
      category,
      kind,
      userId,
    }),
    fetchNotificationKinds(accessToken),
  ]);

  const { totals } = overview;
  const picked = NOTIFICATION_CATEGORIES.find((c) => c.id === category);
  const all = overview.categories.reduce(
    (sum, c) => ({
      total: sum.total + c.total,
      read: sum.read + c.read,
      trackable: sum.trackable + c.trackable,
      failed: sum.failed + c.failed,
    }),
    { total: 0, read: 0, trackable: 0, failed: 0 },
  );
  const showing = kind ? notificationKindInfo(kind).label : (picked?.label ?? "All messages");

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <FullPageLink href="/" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          ← Back to dashboard
        </FullPageLink>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 6px" }}>Notification log</h1>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 20px", maxWidth: 820 }}>
          What we sent to users and why. Pick a group to see only those messages, then click a day to see who got them. Login
          codes, referral alerts and outreach campaigns are not logged here.
        </p>

        <form method="get" autoComplete="off">
          {/* Keeps the picked tile across "Apply filters". A chosen message type overrides it with its own category. */}
          <input type="hidden" name="category" value={category ?? "any"} />
          <div style={{ ...cardStyle, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end", marginBottom: 20 }}>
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
                <option value="sms">SMS</option>
                <option value="in_app">In-app message</option>
                <option value="skipped">Not sent (held back)</option>
              </SelectField>
            </Field>

            <Field label="Message type">
              <SelectField name="kind" defaultValue={kind ?? "any"} style={{ ...selectStyle, minWidth: 220 }}>
                <option value="any">{picked ? `Every type in ${picked.label}` : "Every type"}</option>
                {groupKinds(kinds).map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.kinds.map((k) => (
                      <option key={k.value} value={k.value}>
                        {k.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </SelectField>
            </Field>

            <Field label="User">
              <UserPicker name="userId" labelName="userLabel" defaultUserId={userId} defaultLabel={userLabel} />
            </Field>

            <button type="submit" style={applyButtonStyle}>
              Apply filters
            </button>
            <FullPageLink
              href={`/notification-log?${CLEAR_FILTERS_PARAM}=1`}
              style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)", paddingBottom: 10 }}
            >
              Reset
            </FullPageLink>
          </div>
        </form>

        <nav
          aria-label="Message groups"
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(clamp(150px, 22vw, 230px), 1fr))", gap: 12, marginBottom: 24 }}
        >
          <CategoryTile
            href={notificationLogHref(sp, { category: "any", kind: undefined })}
            active={!category}
            icon="✉️"
            label="All messages"
            description="Every group, added up."
            counts={all}
            daily={overview.dates.map((_, i) => overview.categories.reduce((sum, c) => sum + c.daily[i], 0))}
            dates={overview.dates}
          />
          {NOTIFICATION_CATEGORIES.map((c) => {
            const counts = overview.categories.find((row) => row.category === c.id);
            if (!counts) return null;
            // Only worth a tile when a kind turns up that nobody has sorted into a group yet.
            if (c.id === "other" && counts.total + counts.notSent === 0 && category !== "other") return null;
            return (
              <CategoryTile
                key={c.id}
                href={notificationLogHref(sp, { category: c.id, kind: undefined })}
                active={category === c.id}
                icon={c.icon}
                label={c.label}
                description={c.description}
                counts={counts}
                share={percent(counts.total, all.total)}
                daily={counts.daily}
                dates={overview.dates}
              />
            );
          })}
        </nav>

        <h2 style={{ fontSize: 17, fontWeight: 700, margin: "0 0 10px" }}>
          {showing}
          {userId && <span style={{ fontWeight: 400, color: "var(--muted)" }}> to {userLabel || "one user"}</span>}
        </h2>
        <div style={{ ...cardStyle, display: "flex", flexWrap: "wrap", gap: "14px 36px", marginBottom: 20 }}>
          <Stat label="Messages" value={totals.total.toLocaleString()} />
          <Stat label="People messaged" value={overview.people.toLocaleString()} />
          <Stat
            label="Read"
            value={percent(totals.read, totals.trackable) ?? "—"}
            note={
              totals.trackable > 0
                ? `${totals.read.toLocaleString()} of ${totals.trackable.toLocaleString()} on WhatsApp and in-app`
                : "Only WhatsApp and in-app report this"
            }
          />
          <Stat label="Failed" value={totals.failed.toLocaleString()} danger={totals.failed > 0} />
          <Stat label="Not sent" value={totals.notSent.toLocaleString()} note="Held back, e.g. the ad was already Featured" />
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start", marginBottom: 24 }}>
          <section style={{ flex: "3 1 560px", minWidth: 0 }}>
            <h3 style={h3Style}>By message type</h3>
            <KindsTable kinds={overview.kinds} sp={sp} />
          </section>
          {!userId && (
            <section style={{ flex: "1 1 280px", minWidth: 0 }}>
              <h3 style={h3Style}>Most messaged people</h3>
              <RecipientsList recipients={overview.topRecipients} sp={sp} />
            </section>
          )}
        </div>

        <h3 style={h3Style}>By day</h3>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 10px" }}>
          One row per {marketZoneLabel()} calendar day. Click a day to see each message and who it went to.
        </p>
        <div style={{ overflowX: "auto", border: "1px solid var(--border)", borderRadius: 10 }}>
          <table style={tableStyle}>
            <thead>
              <tr style={{ background: "var(--surface-alt)", textAlign: "left" }}>
                <th style={thStyle}>Date ({marketZoneLabel()})</th>
                {["Email", "WhatsApp", "Push", "SMS", "In-app", "Total", "Read", "Failed", "Not sent"].map((h) => (
                  <th key={h} style={{ ...thStyle, textAlign: "right" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <NotificationLogTable items={overview.days} filters={{ channel, category, kind, userId }} />
          </table>
        </div>
      </div>
    </div>
  );
}

function CategoryTile({
  href,
  active,
  icon,
  label,
  description,
  counts,
  share,
  daily,
  dates,
}: {
  href: string;
  active: boolean;
  icon: string;
  label: string;
  description: string;
  counts: Pick<NotificationCounts, "total" | "read" | "trackable" | "failed">;
  share?: string | null;
  daily: number[];
  dates: string[];
}) {
  const read = percent(counts.read, counts.trackable);
  const facts = [
    counts.total > 0 && share ? `${share} of all` : null,
    read ? `${read} read` : null,
    counts.failed > 0 ? `${counts.failed.toLocaleString()} failed` : null,
  ].filter(Boolean);
  return (
    <a
      href={href}
      aria-current={active ? "true" : undefined}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        padding: 14,
        borderRadius: 10,
        textDecoration: "none",
        color: "var(--text)",
        background: "var(--surface)",
        border: `1px solid ${active ? "var(--green)" : "var(--border)"}`,
        boxShadow: active ? "inset 0 0 0 1px var(--green)" : "none",
      }}
    >
      <span style={{ fontSize: 13, fontWeight: 700 }}>
        <span aria-hidden="true">{icon}</span> {label}
      </span>
      <span style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, height: 30 }}>
        <span style={{ fontSize: 26, fontWeight: 700, lineHeight: 1, color: counts.total > 0 ? "var(--text)" : "var(--muted)" }}>
          {counts.total.toLocaleString()}
        </span>
        {dates.length > 1 && counts.total > 0 && <DailyBars daily={daily} dates={dates} />}
      </span>
      <span style={{ fontSize: 12, color: "var(--text-soft)", minHeight: 16 }}>{facts.join(" · ")}</span>
      <span style={{ fontSize: 11.5, color: "var(--muted)", lineHeight: 1.4 }}>{description}</span>
    </a>
  );
}

/** A tile's trend: one bar per day, scaled to the tile's own busiest day. The exact numbers are in the day table. */
function DailyBars({ daily, dates }: { daily: number[]; dates: string[] }) {
  const max = Math.max(...daily);
  return (
    <span
      aria-hidden="true"
      style={{ display: "flex", justifyContent: "flex-end", gap: dates.length > 31 ? 0 : 2, height: "100%", flex: "0 1 110px", minWidth: 0 }}
    >
      {daily.map((n, i) => (
        // The full-height column is the hover target, so a short bar is as easy to point at as a tall one.
        <span
          key={dates[i]}
          title={`${dates[i]}: ${n.toLocaleString()}`}
          style={{ flex: "1 1 0", maxWidth: 14, height: "100%", display: "flex", alignItems: "flex-end" }}
        >
          <span
            style={{
              width: "100%",
              height: n === 0 ? 1 : `${Math.max(8, (n / max) * 100)}%`,
              background: n === 0 ? "var(--border)" : "var(--series-1)",
              borderRadius: n === 0 ? 0 : "2px 2px 0 0",
            }}
          />
        </span>
      ))}
    </span>
  );
}

function Stat({ label, value, note, danger }: { label: string; value: string; note?: string; danger?: boolean }) {
  return (
    <div>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--muted)" }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, color: danger ? "var(--danger)" : "var(--text)" }}>{value}</div>
      {note && <div style={{ fontSize: 11.5, color: "var(--muted)" }}>{note}</div>}
    </div>
  );
}

function KindsTable({ kinds, sp }: { kinds: NotificationKindSummaryDto[]; sp: SearchParams }) {
  if (kinds.length === 0) return <p style={emptyStyle}>Nothing matches these filters.</p>;
  return (
    <div style={{ overflowX: "auto", border: "1px solid var(--border)", borderRadius: 10 }}>
      <table style={tableStyle}>
        <thead>
          <tr style={{ background: "var(--surface-alt)", textAlign: "left" }}>
            <th style={thStyle}>Message</th>
            <th style={thStyle}>Channels</th>
            <th style={{ ...thStyle, textAlign: "right" }}>Sent</th>
            <th style={{ ...thStyle, textAlign: "right" }}>Read</th>
            <th style={{ ...thStyle, textAlign: "right" }}>Failed</th>
            <th style={thStyle}>Last</th>
          </tr>
        </thead>
        <tbody>
          {kinds.map((k) => {
            const info = notificationKindInfo(k.kind);
            const group = NOTIFICATION_CATEGORIES.find((c) => c.id === info.category);
            return (
              <tr key={k.kind} style={{ borderTop: "1px solid var(--border)" }}>
                <td style={{ ...tdStyle, minWidth: 220, maxWidth: 340 }}>
                  <a href={notificationLogHref(sp, { kind: k.kind, category: undefined })} style={linkStyle}>
                    {info.label}
                  </a>
                  <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 2 }}>
                    {group?.label} · {info.description}
                  </div>
                </td>
                <td style={{ ...tdStyle, color: "var(--text-soft)", maxWidth: 180 }}>{channelMix(k)}</td>
                <td style={numStyle}>
                  <strong>{k.total.toLocaleString()}</strong>
                  {k.notSent > 0 && <div style={{ fontSize: 11.5, color: "var(--muted)" }}>{k.notSent.toLocaleString()} not sent</div>}
                </td>
                <td
                  style={numStyle}
                  title={k.trackable > 0 ? `${k.read} of ${k.trackable} on WhatsApp and in-app` : "Not tracked on these channels"}
                >
                  {percent(k.read, k.trackable) ?? "—"}
                </td>
                <td style={{ ...numStyle, color: k.failed > 0 ? "var(--danger)" : "var(--muted)" }}>{k.failed.toLocaleString()}</td>
                <td style={{ ...tdStyle, whiteSpace: "nowrap" }}>{formatDateTime(k.lastAt)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function channelMix(c: NotificationCounts): string {
  const parts: [string, number][] = [
    ["Email", c.email],
    ["WhatsApp", c.whatsapp],
    ["Push", c.push],
    ["SMS", c.sms],
    ["In-app", c.inApp],
  ];
  return (
    parts
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([label, n]) => `${label} ${n.toLocaleString()}`)
      .join(", ") || "—"
  );
}

function RecipientsList({ recipients, sp }: { recipients: NotificationRecipientDto[]; sp: SearchParams }) {
  if (recipients.length === 0) return <p style={emptyStyle}>No one in this range.</p>;
  return (
    <ol style={{ ...cardStyle, listStyle: "none", margin: 0, padding: "4px 14px", fontSize: 12.5 }}>
      {recipients.map((r, i) => {
        const name = r.userName ?? r.userPhone ?? r.userEmail ?? r.userId;
        return (
          <li
            key={r.userId}
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              padding: "8px 0",
              borderTop: i ? "1px solid var(--border)" : "none",
            }}
          >
            <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
              <a href={notificationLogHref(sp, { userId: r.userId, userLabel: name })} style={linkStyle} title="See only this person's messages">
                {name}
              </a>{" "}
              <a href={`/users/${r.userId}`} style={{ fontSize: 11.5, color: "var(--muted)" }}>
                profile
              </a>
            </span>
            <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>
              <strong>{r.total.toLocaleString()}</strong>
              {r.promotions > 0 && r.promotions < r.total && (
                <span style={{ display: "block", fontSize: 11.5, color: "var(--muted)" }}>
                  {r.promotions.toLocaleString()} promotion{r.promotions === 1 ? "" : "s"}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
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

const cardStyle: React.CSSProperties = {
  padding: 16,
  border: "1px solid var(--border)",
  borderRadius: 10,
  background: "var(--surface)",
};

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

const h3Style: React.CSSProperties = { fontSize: 14, fontWeight: 700, margin: "0 0 8px" };
const emptyStyle: React.CSSProperties = { ...cardStyle, fontSize: 13, color: "var(--muted)", margin: 0 };
const tableStyle: React.CSSProperties = { width: "100%", borderCollapse: "collapse", fontSize: 12.5 };
const thStyle: React.CSSProperties = { padding: "10px 12px", fontSize: 11.5, fontWeight: 700, color: "var(--muted)", whiteSpace: "nowrap" };
const tdStyle: React.CSSProperties = { padding: "9px 12px", verticalAlign: "top" };
const numStyle: React.CSSProperties = { ...tdStyle, textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
const linkStyle: React.CSSProperties = { color: "var(--green)", fontWeight: 700 };
