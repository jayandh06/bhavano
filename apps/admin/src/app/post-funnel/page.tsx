import { marketZoneLabel } from "@/lib/formatDateTime";
import type { PostEntrySource } from "@bhavano/types/postEntry";
import { POST_ENTRY_SOURCES } from "@bhavano/types/postEntry";
import { requireAdmin } from "@/lib/requireAdmin";
import { fetchPostDetailsBlockers, fetchPostFunnel, type PostFunnelQuery } from "@/lib/bff";
import { pinShiftLabel, postFieldTargetLabel, startChoiceLabel } from "@bhavano/types/postFieldEvents";
import { str, type SearchParams } from "@/lib/searchParams";
import { marketDaysAgo, marketDayEnd, marketDayStart, marketToday } from "@/lib/dateRangeDefaults";
import { POST_ENTRY_LABELS } from "@/lib/pageTrail";
import { SelectField } from "@/components/SelectField";
import { DateRangeFilter } from "@/components/DateRangeFilter";
import { FullPageLink } from "@/components/FullPageLink";

const PLATFORM_OPTIONS: { value: PostFunnelQuery["platform"] | "any"; label: string }[] = [
  { value: "any", label: "All platforms" },
  { value: "web", label: "Web" },
  { value: "app", label: "Mobile app" },
];

// Much of `/post`'s traffic from outside India never chooses a category, which makes the top of the funnel
// misleading; see docs/plans/post-ad-simpler-form.md section 2c.
const COUNTRY_OPTIONS: { value: PostFunnelQuery["country"] | "any"; label: string }[] = [
  { value: "any", label: "Any country" },
  { value: "india", label: "India" },
  { value: "other", label: "Outside India (or unknown)" },
];

// Which Details form the session saw. The redesign (v2) is rolled out by percentage, so comparing the two is the point of the split;
// sessions from before it was recorded are in neither. See docs/plans/post-ad-simpler-form.md.
const VARIANT_OPTIONS: { value: PostFunnelQuery["variant"] | "any"; label: string }[] = [
  { value: "any", label: "Every version" },
  { value: "v1", label: "Original form (v1)" },
  { value: "v2", label: "Redesigned form (v2)" },
  { value: "guided", label: "Guided questions" },
];

// The two location steps (docs/plans/faster-location-pin-step.md, phase 2), split by percentage on the website.
const MAP_OPTIONS: { value: PostFunnelQuery["map"] | "any"; label: string }[] = [
  { value: "any", label: "Either" },
  { value: "move", label: "Map moves" },
  { value: "pin", label: "Pin moves" },
];

const LOGGED_IN_OPTIONS: { value: PostFunnelQuery["loggedIn"] | "any"; label: string }[] = [
  { value: "any", label: "Logged in or not" },
  { value: "yes", label: "Logged in at that step" },
  { value: "no", label: "Not logged in at that step" },
];

/** How far many visitors who open `/post` actually get, and which on-site link sent them there —
 * see docs/plans/post-ad-funnel-step-tracking-and-entry-attribution.md. Deliberately a 7-day
 * default (not Page Visits' own 1-day one): `/post` traffic is a small slice of the whole site,
 * and a single day's step counts are too small for the %-of-previous figures to mean much. */
export default async function PostFunnelPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { accessToken } = await requireAdmin();
  const sp = await searchParams;

  const from = str(sp.from) ?? marketDaysAgo(7);
  const to = str(sp.to) ?? marketToday();
  // "any" is this page's own sentinel for "no filter" (the <select>'s own default option) — the
  // BFF's PostFunnelQueryDto only accepts a real entry/platform/loggedIn value or nothing at all.
  const rawEntry = str(sp.entry);
  const entry = rawEntry && rawEntry !== "any" ? (rawEntry as PostEntrySource) : undefined;
  const rawPlatform = str(sp.platform);
  const platform = rawPlatform && rawPlatform !== "any" ? (rawPlatform as PostFunnelQuery["platform"]) : undefined;
  const rawLoggedIn = str(sp.loggedIn);
  const loggedIn = rawLoggedIn && rawLoggedIn !== "any" ? (rawLoggedIn as PostFunnelQuery["loggedIn"]) : undefined;
  const rawCountry = str(sp.country);
  const country = rawCountry && rawCountry !== "any" ? (rawCountry as PostFunnelQuery["country"]) : undefined;
  const rawVariant = str(sp.variant);
  const variant = rawVariant && rawVariant !== "any" ? (rawVariant as PostFunnelQuery["variant"]) : undefined;
  const rawMap = str(sp.map);
  const map = rawMap && rawMap !== "any" ? (rawMap as PostFunnelQuery["map"]) : undefined;

  const [result, details] = await Promise.all([
    fetchPostFunnel(accessToken, {
      from: marketDayStart(from),
      to: marketDayEnd(to),
      entry,
      platform,
      loggedIn,
      country,
      variant,
      map,
    }),
    // The field-level view of Details. Only the date range, platform, country and form version apply to it.
    fetchPostDetailsBlockers(accessToken, { from: marketDayStart(from), to: marketDayEnd(to), platform, country, variant, map }).catch(() => null),
  ]);

  const topOfFunnel = result.steps[0]?.sessions ?? 0;

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <FullPageLink href="/" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          ← Back to dashboard
        </FullPageLink>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 6px" }}>Post-ad funnel</h1>
        <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 20px" }}>
          Each step counts distinct sessions that reached it. The date range is {marketZoneLabel()}. Filtering by
          entry point or logged-in state can undercount the &ldquo;Arrived at /post&rdquo; row
          slightly &mdash; see docs/plans/post-ad-funnel-step-tracking-and-entry-attribution.md
          for why.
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
            <Field label="Entry point">
              <SelectField name="entry" defaultValue={entry ?? "any"} style={selectStyle}>
                <option value="any">Every entry point</option>
                {POST_ENTRY_SOURCES.map((value) => (
                  <option key={value} value={value}>
                    {POST_ENTRY_LABELS[value] ?? value}
                  </option>
                ))}
              </SelectField>
            </Field>

            <Field label="Platform">
              <SelectField name="platform" defaultValue={platform ?? "any"} style={selectStyle}>
                {PLATFORM_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
            </Field>

            <Field label="Country">
              <SelectField name="country" defaultValue={country ?? "any"} style={selectStyle}>
                {COUNTRY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
            </Field>

            <Field label="Form version">
              <SelectField name="variant" defaultValue={variant ?? "any"} style={selectStyle}>
                {VARIANT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
            </Field>

            <Field label="Location step">
              <SelectField name="map" defaultValue={map ?? "any"} style={selectStyle}>
                {MAP_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
            </Field>

            <Field label="Logged in">
              <SelectField name="loggedIn" defaultValue={loggedIn ?? "any"} style={selectStyle}>
                {LOGGED_IN_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
            </Field>

            <Field label={`Date range (${marketZoneLabel()})`}>
              <DateRangeFilter basePath="/post-funnel" sp={sp} currentFrom={from} currentTo={to}>
                <Field label={`From (${marketZoneLabel()})`}>
                  <input type="date" name="from" defaultValue={from} style={dateInputStyle} />
                </Field>
                <Field label={`To (${marketZoneLabel()})`}>
                  <input type="date" name="to" defaultValue={to} style={dateInputStyle} />
                </Field>
              </DateRangeFilter>
            </Field>

            <button type="submit" style={applyButtonStyle}>
              Apply filters
            </button>
          </div>
        </form>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {result.steps.map((step) => (
            <div
              key={step.path}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 16,
                padding: "14px 16px",
                border: "1px solid var(--border)",
                borderRadius: 10,
                background: "var(--surface)",
              }}
            >
              <div style={{ width: 160, fontSize: 13.5, fontWeight: 700 }}>{step.label}</div>
              <div style={{ flex: 1, height: 10, background: "var(--surface-alt)", borderRadius: 6, overflow: "hidden" }}>
                <div
                  style={{
                    height: "100%",
                    width: `${topOfFunnel > 0 ? Math.max(2, (step.sessions / topOfFunnel) * 100) : 0}%`,
                    background: "var(--green-fill)",
                  }}
                />
              </div>
              <div style={{ width: 70, textAlign: "right", fontSize: 14, fontWeight: 700 }}>
                {step.sessions.toLocaleString()}
              </div>
              <div style={{ width: 90, textAlign: "right", fontSize: 12.5, color: "var(--muted)" }}>
                {step.pctOfPrevious === null ? "—" : `${step.pctOfPrevious}% of prev.`}
              </div>
            </div>
          ))}
        </div>

        {details && (
          <div style={{ marginTop: 32 }}>
            <h2 style={{ fontSize: 17, fontWeight: 700, margin: "0 0 6px" }}>Inside the Details step</h2>
            <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 14px" }}>
              From the field-level events the wizards write (docs/plans/post-details-step-experience.md). Entry and
              logged-in filters do not apply here. Events exist only from the release that added them, so early numbers
              are small.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
              <Stat label="Reached Details" value={details.sessionsAtDetails.toLocaleString()} />
              <Stat label="Went on to Preview" value={details.sessionsAtPreview.toLocaleString()} />
              <Stat
                label="Details to Preview"
                value={details.sessionsAtDetails > 0 ? `${Math.round((details.sessionsAtPreview / details.sessionsAtDetails) * 100)}%` : "—"}
              />
              <Stat label="Touched a field" value={details.sessionsTouched.toLocaleString()} />
              <Stat label="Tapped Preview with things left" value={details.sessionsBlocked.toLocaleString()} />
              <Stat
                label="Median time to first field"
                value={details.medianSecondsToFirstTouch === null ? "—" : `${details.medianSecondsToFirstTouch}s`}
              />
              <Stat
                label="Set the map pin"
                value={`${(details.sessionsPinSet ?? 0).toLocaleString()}${
                  details.pinMethods?.length ? ` (${details.pinMethods.map((m) => `${m.method} ${m.sessions}`).join(", ")})` : ""
                }`}
              />
              <Stat label="Pin lookup failed" value={(details.sessionsPinLookupFailed ?? 0).toLocaleString()} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 16 }}>
              {(details.pinSettled?.sessions ?? 0) > 0 && (
                <SimpleTable
                  title={`How far the pin moved from where it first landed. Median: placed ${details.pinSettled.medianMoves ?? "—"} times, ${
                    details.pinSettled.medianSecondsAfterFirst ?? "—"
                  }s after the first pin`}
                  headers={["Distance", "Sessions"]}
                  rows={details.pinSettled.shifts.map((s) => [pinShiftLabel(s.band), s.sessions])}
                  empty="No pins placed yet."
                />
              )}
              <SimpleTable
                title="What blocked Preview"
                headers={["Field", "Category", "Sessions", "Taps"]}
                rows={details.blockers.map((b) => [postFieldTargetLabel(b.field), b.category ?? "—", b.sessions, b.taps])}
                empty="No blocked Preview taps recorded yet."
              />
              <SimpleTable
                title="Where people stopped (left without previewing)"
                headers={["Last field touched", "Sessions", "Median time", "Had set the pin", "Median left"]}
                rows={details.exits.map((x) => [
                  postFieldTargetLabel(x.field),
                  x.sessions,
                  x.medianSeconds === null ? "—" : `${x.medianSeconds}s`,
                  x.withPin ?? 0,
                  x.medianLeft ?? "—",
                ])}
                empty="No exits recorded yet."
              />
            </div>
            {details.startChoices && (details.startChoices.length > 0 || details.startExits.nothingTapped > 0 || (details.startSeen?.sessions ?? 0) > 0) && (
              <div style={{ marginTop: 16 }}>
                {details.startSeen && details.startSeen.sessions > 0 && (
                  <>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 8 }}>
                      <Stat label="Saw the first screen" value={details.startSeen.sessions.toLocaleString()} />
                      <Stat label="Tapped something" value={details.startSeen.tapped.toLocaleString()} />
                      <Stat
                        label="Tapped nothing and stopped there"
                        value={`${details.startSeen.nothingTapped.toLocaleString()} (${Math.round(
                          (details.startSeen.nothingTapped / Math.max(1, details.startSeen.nothingTapped + details.startSeen.tapped)) * 100,
                        )}%)`}
                      />
                      <Stat label="Went on, no tap recorded" value={details.startSeen.wentOnWithoutTap.toLocaleString()} />
                    </div>
                    <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "0 0 14px" }}>
                      Website visits only, since taps were first recorded, leaving out the last 30 minutes. Includes people who switched app and
                      never came back, which the table below cannot see. A visit that went on with no tap is often an automated
                      browser, so the percentage leaves those out.
                    </p>
                  </>
                )}
                <SimpleTable
                  title={`First screen: what was tapped. Left the site from it: ${details.startExits.nothingTapped} tapped nothing, ${details.startExits.afterTapping} after tapping${
                    details.startExits.medianSeconds === null ? "" : ` (median ${details.startExits.medianSeconds}s)`
                  }`}
                  headers={["Choice", "Sessions"]}
                  rows={details.startChoices.map((c) => [startChoiceLabel(c.choice), c.sessions])}
                  empty="Nothing tapped yet."
                />
              </div>
            )}
            {(details.questions ?? []).length > 0 && (
              <div style={{ marginTop: 16 }}>
                <SimpleTable
                  title="Guided questions (docs/plans/post-ad-guided-conversation.md)"
                  headers={["Question", "Answered", "Skipped", "Came back to it", "Left for the full form", "Median time"]}
                  rows={details.questions.map((q) => [
                    q.question,
                    q.doneSessions,
                    q.skippedSessions,
                    q.changedSessions,
                    q.switchedSessions,
                    q.medianSeconds === null ? "—" : `${q.medianSeconds}s`,
                  ])}
                  empty="No guided questions answered yet."
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ padding: "10px 14px", border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", minWidth: 140 }}>
      <div style={{ fontSize: 11.5, color: "var(--muted)", fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 700 }}>{value}</div>
    </div>
  );
}

function SimpleTable({
  title,
  headers,
  rows,
  empty,
}: {
  title: string;
  headers: string[];
  rows: (string | number)[][];
  empty: string;
}) {
  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)", padding: 14 }}>
      <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>{title}</div>
      {rows.length === 0 ? (
        <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{empty}</div>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h} style={{ textAlign: "left", padding: "4px 6px", color: "var(--muted)", fontSize: 11.5 }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} style={{ borderTop: "1px solid var(--border)" }}>
                {row.map((cell, j) => (
                  <td key={j} style={{ padding: "5px 6px" }}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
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

const selectStyle: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 9,
  padding: "8px 10px",
  fontSize: 13.5,
  background: "var(--surface)",
  color: "var(--text)",
  minWidth: 150,
};

const dateInputStyle: React.CSSProperties = { ...selectStyle, minWidth: "auto" };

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
