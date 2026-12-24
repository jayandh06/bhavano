import { notificationKindInfo } from "@bhavano/types/notificationLog";
import { notificationChannelLabel } from "@/lib/notificationLog";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/requireAdmin";
import type { ListingEditLogEntryDto, ListingEngagementRowDto } from "@bhavano/types";
import { formatInrWithWords, listingPriceText } from "@bhavano/types/priceWords";
import { ChangeNote } from "@/components/ChangeNote";
import {
  fetchDistrictSchoolNames,
  fetchListingById,
  fetchListingConversations,
  fetchListingEditHistory,
  fetchListingEngagement,
  fetchListingNotificationHistory,
  fetchListingOwner,
  fetchPayments,
  fetchMessages,
  fetchThread,
} from "@/lib/bff";
import { buildPageHref, parsePage, parsePageSize, str, type SearchParams } from "@/lib/searchParams";
import { ModerationPanel } from "@/components/ModerationPanel";
import { GrantFeaturedForm } from "@/components/GrantFeaturedForm";
import { RotatablePhotoGrid } from "@/components/RotatablePhotoGrid";
import { ConversationsTable } from "@/components/ConversationsTable";
import { PurchasesPanel } from "@/components/PurchasesPanel";
import { Pagination } from "@/components/Pagination";
import { formatDate, formatDateTime } from "@/lib/formatDateTime";

import { FullPageLink } from "@/components/FullPageLink";
import { CopyButton } from "@/components/CopyButton";
import { SKIP_REMEMBER_PARAM } from "@/lib/rememberedFilters";
import { adminMarket } from "@/lib/market";
import { SCHOOL_DISTRICT_ID_KEY, schoolNamesToReview } from "@bhavano/types/assignedSchools";
/** Styling for each `ListingEngagementRowDto.action` value — gold for contact reveals since
 * that's the paid-feature action (same color `boostPromo`/gold-tier UI elsewhere in admin uses
 * for anything tied to a paid credit), green for a free like, muted for a plain view. */
const ENGAGEMENT_ACTION_STYLES: Record<ListingEngagementRowDto["action"], { label: string; color: string }> = {
  liked: { label: "Liked", color: "var(--green)" },
  viewed: { label: "Viewed", color: "var(--text-soft)" },
  contact_revealed: { label: "Contact revealed", color: "var(--gold)" },
  lead_opened: { label: "Owner opened their number", color: "var(--muted)" },
};

const LIKED_PARAM_NAMES = { page: "likedPage", limit: "likedLimit" };
const MSG_PARAM_NAMES = { page: "msgPage", limit: "msgLimit" };
const HISTORY_PARAM_NAMES = { page: "historyPage", limit: "historyLimit" };

const ACTION_LABELS: Record<string, string> = {
  created: "Created",
  updated: "Edited",
  approved: "Approved",
  flagged: "Flagged",
  status_changed: "Status changed",
  photo_added: "Photo added",
  photo_removed: "Photo removed",
  video_added: "Video added",
  video_removed: "Video removed",
  claimed: "Claimed by seller",
  published_by_staff: "Published by staff without payment",
};

/** `changes` values are `unknown` (see ListingFieldChange) since different actions touch
 * completely different field types — stringified generically rather than assuming a shape. */
function formatChangeValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/** `price` is logged as the stored whole-rupee total; 0 is "Contact for price". */
function formatPriceChangeValue(value: unknown): string {
  if (typeof value !== "number") return formatChangeValue(value);
  return value === 0 ? "Contact for price" : formatInrWithWords(value, adminMarket().id);
}

/** `attributes` diffs as one field/change pair — `diffFields` (listings.service.ts) treats the
 * whole attributes object as a single value, so before/after here are the FULL before/after
 * attribute maps, not just what changed. Editing one field (e.g. price) used to dump both
 * complete objects as raw JSON in the history tab even though every other key was identical.
 * Diffed key-by-key here instead, so only the attributes that actually changed show up, each as
 * its own name/old/new line — same shape as every other field's history entry. */
function diffAttributeObjects(before: unknown, after: unknown): { key: string; before: unknown; after: unknown }[] {
  const beforeObj = before && typeof before === "object" ? (before as Record<string, unknown>) : {};
  const afterObj = after && typeof after === "object" ? (after as Record<string, unknown>) : {};
  const keys = new Set([...Object.keys(beforeObj), ...Object.keys(afterObj)]);
  const diffs: { key: string; before: unknown; after: unknown }[] = [];
  for (const key of keys) {
    if (JSON.stringify(beforeObj[key]) !== JSON.stringify(afterObj[key])) {
      diffs.push({ key, before: beforeObj[key], after: afterObj[key] });
    }
  }
  return diffs;
}

/** One logged change in green (added) and red (removed): a word diff for title/description, +/− chips for lists, old → new otherwise. */
function HistoryChange({ field, before, after, show }: { field: string; before: unknown; after: unknown; show: (v: unknown) => string }) {
  if (Array.isArray(before) || Array.isArray(after)) {
    const toList = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
    return <ChangeNote kind="list" before={toList(before)} after={toList(after)} />;
  }
  const isText = (field === "title" || field === "description") && (typeof before === "string" || before == null) && (typeof after === "string" || after == null);
  if (isText) return <ChangeNote kind="text" before={(before as string | null) ?? ""} after={(after as string | null) ?? ""} />;
  const b = before === null || before === undefined ? "" : show(before);
  const a = after === null || after === undefined ? "" : show(after);
  return <ChangeNote kind="value" before={b} after={a} />;
}

function EditHistoryEntry({ entry }: { entry: ListingEditLogEntryDto }) {
  const actorLabel =
    entry.actorType === "system"
      ? "System (bulk import)"
      : entry.actorName
        ? `${entry.actorName} (${entry.actorType})`
        : `Unknown ${entry.actorType}`;
  return (
    <div style={{ borderTop: "1px solid var(--border)", padding: "10px 0" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
        <span style={{ fontWeight: 700 }}>{ACTION_LABELS[entry.action] ?? entry.action}</span>
        <span style={{ color: "var(--muted)" }}>{formatDateTime(entry.createdAt)}</span>
      </div>
      <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>{actorLabel}</div>
      {entry.changes && Object.keys(entry.changes).length > 0 && (
        <ul style={{ margin: "6px 0 0", padding: 0, listStyle: "none", fontSize: 12 }}>
          {Object.entries(entry.changes).map(([field, change]) => {
            if (field === "attributes") {
              const attrDiffs = diffAttributeObjects(change.before, change.after);
              if (attrDiffs.length === 0) return null;
              return (
                <li key={field} style={{ color: "var(--text-soft)" }}>
                  <strong>Attributes</strong>
                  <ul style={{ margin: "4px 0 0", padding: "0 0 0 14px", listStyle: "none" }}>
                    {attrDiffs.map((d) => (
                      <li key={d.key}>
                        {d.key}
                        <HistoryChange field={d.key} before={d.before} after={d.after} show={formatChangeValue} />
                      </li>
                    ))}
                  </ul>
                </li>
              );
            }
            const show = field === "price" ? formatPriceChangeValue : formatChangeValue;
            return (
              <li key={field} style={{ color: "var(--text-soft)" }}>
                <strong>{field}</strong>
                <HistoryChange field={field} before={change.before} after={change.after} show={show} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default async function ListingModerationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { accessToken, userId } = await requireAdmin();

  const listing = await fetchListingById(accessToken, id).catch(() => null);
  if (!listing) notFound();

  // A real school's name can contain a flagged word, so a name from the district's own list is not warned about.
  const flagged = schoolNamesToReview(listing.attributes);
  const districtId = listing.attributes[SCHOOL_DISTRICT_ID_KEY];
  const listed = flagged.length > 0 && typeof districtId === "string" ? await fetchDistrictSchoolNames(districtId) : [];
  const schoolsToCheck = flagged.filter((name) => !listed.includes(name));

  const likedPage = parsePage(str(sp.likedPage));
  const likedLimit = parsePageSize(str(sp.likedLimit));
  const msgPage = parsePage(str(sp.msgPage));
  const msgLimit = parsePageSize(str(sp.msgLimit));
  const historyPage = parsePage(str(sp.historyPage));
  const historyLimit = parsePageSize(str(sp.historyLimit));

  const [thread, owner, engagement, conversations, history, notificationHistory, purchases] = await Promise.all([
    fetchThread(accessToken, id),
    fetchListingOwner(accessToken, id),
    fetchListingEngagement(accessToken, id, {
      offset: (likedPage - 1) * likedLimit,
      limit: likedLimit,
    }),
    fetchListingConversations(accessToken, id, {
      offset: (msgPage - 1) * msgLimit,
      limit: msgLimit,
    }),
    fetchListingEditHistory(accessToken, id, {
      offset: (historyPage - 1) * historyLimit,
      limit: historyLimit,
    }),
    fetchListingNotificationHistory(accessToken, id),
    fetchPayments(accessToken, { listingId: id, limit: 25 }).catch(() => ({ items: [], total: 0 })),
  ]);
  // No thread yet means nothing has been sent to the owner; opening the listing must not create an empty one.
  const messages = thread.id ? await fetchMessages(accessToken, thread.id) : [];
  const likedTotalPages = Math.max(1, Math.ceil(engagement.total / likedLimit));
  const msgTotalPages = Math.max(1, Math.ceil(conversations.total / msgLimit));
  const historyTotalPages = Math.max(1, Math.ceil(history.total / historyLimit));

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 24px" }}>
        <FullPageLink href="/" style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16, display: "inline-block" }}>
          ← Back to queue
        </FullPageLink>

        <div style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 20, marginBottom: 20, background: "var(--surface)" }}>
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: "0 0 8px" }}>{listing.title}</h1>
          <div style={{ fontSize: 14, color: "var(--text-soft)", marginBottom: 4 }}>
            {listingPriceText(listing, "full")} {listing.priceQualifier} · {listing.category} · {listing.transactionType}
          </div>
          <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 12 }}>
            {listing.area}, {listing.cityName}
          </div>
          {listing.specs.length > 0 && (
            <div style={{ fontSize: 13, color: "var(--text-soft)", marginBottom: 8 }}>Specs: {listing.specs.join(", ")}</div>
          )}
          {schoolsToCheck.length > 0 && (
            <p style={{ fontSize: 13, color: "var(--danger)", fontWeight: 600 }}>
              Check the school answers: {schoolsToCheck.join("; ")} reads like a rating or praise, not a name.
            </p>
          )}
          {Object.keys(listing.attributes).length > 0 && (
            <div style={{ fontSize: 13, color: "var(--text-soft)", marginBottom: 8 }}>
              {Object.entries(listing.attributes)
                .filter(([k]) => k !== SCHOOL_DISTRICT_ID_KEY)
                .map(([k, v]) => `${k}: ${v}`)
                .join(" · ")}
            </div>
          )}
          <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: listing.photosFull.length > 0 || listing.videos.length > 0 ? 12 : 0 }}>
            Status: {listing.status} · Posted {formatDate(listing.createdAt)}
            {listing.photosFull.length > 0 ? ` · ${listing.photosFull.length} photo(s)` : " · no photos"}
            {listing.videos.length > 0 && ` · ${listing.videos.length} video(s)`}
          </div>

          {listing.photosFull.length > 0 && (
            <div style={{ marginBottom: listing.videos.length > 0 ? 10 : 0 }}>
              <RotatablePhotoGrid
                listingId={listing.id}
                title={listing.title}
                photos={listing.photosFull.map((url, i) => ({
                  url,
                  photoNo: listing.photoNos[i],
                  updatedAt: listing.photoUpdatedAts[i],
                }))}
              />
            </div>
          )}

          {listing.videos.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
              {listing.videos.map((video) => (
                <div key={video.id} style={{ border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden" }}>
                  {video.status === "done" ? (
                    // Plain <video>, same reasoning as the photo grid above — a moderation
                    // target, not site content.
                    <video src={video.url} poster={video.posterUrl} controls style={{ width: "100%", height: 140, objectFit: "cover", display: "block" }} />
                  ) : (
                    <div
                      style={{
                        width: "100%",
                        height: 140,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 12.5,
                        color: "var(--muted)",
                        background: "var(--surface-alt)",
                      }}
                    >
                      {video.status === "failed" ? "Processing failed" : "Processing…"}
                    </div>
                  )}
                  <div style={{ fontSize: 11.5, color: "var(--muted)", padding: "4px 8px" }}>
                    Video {video.videoNo} · {video.durationSec}s · {video.status}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {listing.assisted && (
          <div
            style={{
              border: "1px solid var(--gold, var(--border))",
              borderRadius: 10,
              padding: "12px 16px",
              marginBottom: 12,
              background: "var(--surface)",
              fontSize: 13,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div>
              <strong>
                {listing.assisted.claimedAt
                  ? `Assisted, claimed ${formatDateTime(listing.assisted.claimedAt)}`
                  : "Assisted, awaiting claim"}
              </strong>{" "}
              by {listing.assisted.claimName ?? "the seller"} ({listing.assisted.claimPhone}
              {listing.assisted.claimSellerType ? `, ${listing.assisted.claimSellerType}` : ""})
              {listing.assisted.preparedByName && `, prepared by ${listing.assisted.preparedByName}`}
            </div>
            {!listing.assisted.claimedAt && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <code style={{ fontSize: 12, wordBreak: "break-all" }}>{listing.assisted.claimUrl}</code>
                <CopyButton text={listing.assisted.claimUrl} label="Copy claim link" />
              </div>
            )}
          </div>
        )}

        {owner && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              border: "1px solid var(--border)",
              borderRadius: 10,
              padding: "12px 16px",
              marginBottom: 20,
              background: "var(--surface)",
            }}
          >
            <div style={{ fontSize: 13 }}>
              <span style={{ color: "var(--muted)" }}>Owner: </span>
              {owner.name ?? "Unnamed"} {[owner.phone, owner.email].filter(Boolean).length > 0 && `(${[owner.phone, owner.email].filter(Boolean).join(", ")})`}
            </div>
            <Link href={`/users/${owner.id}`} style={{ fontSize: 13, fontWeight: 700, color: "var(--green)" }}>
              View owner activity →
            </Link>
          </div>
        )}

        <ModerationPanel
          listingId={listing.id}
          status={listing.status}
          moderationState={listing.moderationState}
          adminReviewed={listing.adminReviewed}
          publishState={listing.publishState}
          previewOnly={listing.previewOnly}
          photosPending={listing.photosPending}
          messages={messages}
          currentUserId={userId}
          ownerId={owner?.id}
        />

        {listing.publishState === "live" && listing.status === "active" && (
          <GrantFeaturedForm listingId={listing.id} boostedUntil={listing.boostedUntil ?? null} expiresAt={listing.expiresAt} />
        )}

        <section style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 16, marginTop: 20, background: "var(--surface)" }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>
            Notification history ({notificationHistory.length})
          </div>
          {listing.publishState === "pending_checkout" && (
            <div
              style={{
                padding: "10px 12px",
                marginBottom: 12,
                borderRadius: 8,
                background: "var(--surface-alt)",
                fontSize: 12.5,
              }}
            >
              <strong>Pending-checkout reminder: </strong>
              {notificationHistory.some((entry) => entry.kind === "pending_checkout_reminder")
                ? `recorded on ${[
                    ...new Set(
                      notificationHistory
                        .filter((entry) => entry.kind === "pending_checkout_reminder")
                        .map((entry) => entry.channel),
                    ),
                  ].join(", ")}.`
                : "no send recorded yet. Reminders become eligible after 3 hours pending and are checked hourly."}
            </div>
          )}
          {notificationHistory.length === 0 ? (
            <p style={{ color: "var(--muted)", fontSize: 13, margin: 0 }}>No listing notifications are recorded.</p>
          ) : (
            <div style={{ overflowX: "auto", border: "1px solid var(--border)", borderRadius: 8 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                <thead>
                  <tr style={{ background: "var(--surface-alt)", textAlign: "left" }}>
                    {["When", "Notification", "Channel", "Recipient", "Delivery status"].map((heading) => (
                      <th key={heading} style={engagementThStyle}>{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {notificationHistory.map((entry, index) => (
                    <tr key={`${entry.kind}-${entry.channel}-${entry.sentAt}-${index}`} style={{ borderTop: "1px solid var(--border)" }}>
                      <td style={{ ...engagementTdStyle, whiteSpace: "nowrap" }}>{formatDateTime(entry.sentAt)}</td>
                      <td style={engagementTdStyle} title={notificationKindInfo(entry.kind).description}>{notificationKindInfo(entry.kind).label}</td>
                      <td style={engagementTdStyle}>{notificationChannelLabel(entry.channel)}</td>
                      <td style={engagementTdStyle}>
                        {entry.userName ?? entry.userPhone ?? entry.userEmail ?? (entry.userId ? "User" : "Unknown")}
                      </td>
                      <td style={engagementTdStyle}>
                        {entry.deliveryStatus
                          ? `${entry.deliveryStatus}${entry.deliveryStatusAt ? ` · ${formatDateTime(entry.deliveryStatusAt)}` : ""}`
                          : "No delivery receipt"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p style={{ color: "var(--muted)", fontSize: 11.5, margin: "10px 0 0" }}>
            Entries show notifications recorded by the system; delivery/read receipts are shown only when the provider reports them.
          </p>
        </section>

        <div style={{ marginTop: 16 }}>
          <Link href={`/listings/${listing.id}/edit`} style={outlineButtonStyle}>
            Edit listing details
          </Link>
        </div>

        <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 16, marginTop: 20, background: "var(--surface)" }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>
            Liked, viewed &amp; contact revealed ({engagement.total})
          </div>
          {engagement.items.length === 0 ? (
            <p style={{ color: "var(--muted)", fontSize: 14 }}>
              No liked, viewed, or contact-reveal activity from logged-in users yet.{listing.viewCount > 0 &&
                ` (${listing.viewCount} total views, including anonymous.)`}
            </p>
          ) : (
            <div style={{ overflowX: "auto", border: "1px solid var(--border)", borderRadius: 10 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                <thead>
                  <tr style={{ background: "var(--surface-alt)", textAlign: "left" }}>
                    {["User", "Action", "When"].map((h) => (
                      <th key={h} style={engagementThStyle}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {engagement.items.map((row, i) => {
                    const style = ENGAGEMENT_ACTION_STYLES[row.action];
                    return (
                      <tr key={`${row.userId}-${row.action}-${i}`} style={{ borderTop: "1px solid var(--border)" }}>
                        <td style={engagementTdStyle}>{row.userName ?? row.userPhone ?? row.userEmail ?? "Unknown"}</td>
                        <td style={engagementTdStyle}>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              color: style.color,
                              border: `1px solid ${style.color}`,
                              borderRadius: 6,
                              padding: "2px 8px",
                            }}
                          >
                            {style.label}
                          </span>
                        </td>
                        <td style={{ ...engagementTdStyle, whiteSpace: "nowrap" }}>{formatDateTime(row.at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pagination
            currentPage={likedPage}
            totalPages={likedTotalPages}
            buildHref={(p) => buildPageHref(`/listings/${id}`, sp, p, LIKED_PARAM_NAMES)}
            pageSize={likedLimit}
            sp={sp}
            paramNames={LIKED_PARAM_NAMES}
          />
        </div>

        <div style={{ marginTop: 20 }}>
          <PurchasesPanel
            items={purchases.items}
            total={purchases.total}
            showPerson
            seeAllHref={`/subscriptions?listingTitle=${encodeURIComponent(listing.title)}&from=&to=&${SKIP_REMEMBER_PARAM}=1`}
          />
        </div>

        <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 16, marginTop: 20, background: "var(--surface)" }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>
            Messages ({conversations.total}){" "}
            <Link
              href={`/messages?listingId=${encodeURIComponent(id)}&type=any&from=&to=&${SKIP_REMEMBER_PARAM}=1`}
              style={{ color: "var(--green)", fontSize: 12.5, fontWeight: 700, marginLeft: 8 }}
            >
              Open in Messages &rarr;
            </Link>
          </div>
          <ConversationsTable
            listingId={id}
            items={conversations.items}
            ownerId={owner?.id ?? ""}
            ownerName={owner?.name ?? null}
          />
          <Pagination
            currentPage={msgPage}
            totalPages={msgTotalPages}
            buildHref={(p) => buildPageHref(`/listings/${id}`, sp, p, MSG_PARAM_NAMES)}
            pageSize={msgLimit}
            sp={sp}
            paramNames={MSG_PARAM_NAMES}
          />
        </div>

        <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 16, marginTop: 20, background: "var(--surface)" }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>History ({history.total})</div>
          <p style={{ fontSize: 12, color: "var(--muted)", margin: "0 0 8px" }}>
            Every edit, moderation action, and status change on this listing — who, what, and when.
          </p>
          {history.items.length === 0 ? (
            <p style={{ color: "var(--muted)", fontSize: 14 }}>No history recorded yet.</p>
          ) : (
            history.items.map((entry) => <EditHistoryEntry key={entry.id} entry={entry} />)
          )}
          <Pagination
            currentPage={historyPage}
            totalPages={historyTotalPages}
            buildHref={(p) => buildPageHref(`/listings/${id}`, sp, p, HISTORY_PARAM_NAMES)}
            pageSize={historyLimit}
            sp={sp}
            paramNames={HISTORY_PARAM_NAMES}
          />
        </div>
      </div>
    </div>
  );
}

const engagementThStyle: React.CSSProperties = {
  padding: "10px 12px",
  fontSize: 11.5,
  fontWeight: 700,
  color: "var(--muted)",
  whiteSpace: "nowrap",
};
const engagementTdStyle: React.CSSProperties = { padding: "9px 12px", verticalAlign: "top" };

const outlineButtonStyle: React.CSSProperties = {
  display: "inline-block",
  background: "var(--surface)",
  color: "var(--text)",
  border: "1.5px solid var(--border)",
  borderRadius: 8,
  padding: "10px 16px",
  fontSize: 13.5,
  fontWeight: 700,
  textDecoration: "none",
};
