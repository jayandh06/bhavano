"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ListingPublishState, ListingStatus, MessageDto, ModerationState } from "@bhavano/types";
import {
  approveListingAction,
  deleteListingAction,
  flagListingAction,
  forcePublishListingAction,
  sendThreadMessageAction,
  setListingStatusAction,
  setReviewedAction,
} from "@/app/actions/admin";
import { formatDateTime } from "@/lib/formatDateTime";
import { MessageBody } from "./MessageBody";
import { SelectField } from "./SelectField";

const LISTING_STATUSES: ListingStatus[] = ["active", "sold", "rented", "deactivated"];

export function ModerationPanel({
  listingId,
  status,
  moderationState,
  adminReviewed,
  publishState,
  previewOnly,
  photosPending,
  messages,
  currentUserId,
  ownerId,
}: {
  listingId: string;
  status: ListingStatus;
  moderationState: ModerationState;
  adminReviewed: boolean;
  /** When `pending_checkout`, show the force-publish override (waive payment / settle offline). */
  publishState: ListingPublishState;
  /** The seller saw Preview and never asked to post this ad. */
  previewOnly?: boolean;
  /** Saved to add photos later: cannot be published by anyone until it has them. */
  photosPending?: boolean;
  messages: MessageDto[];
  currentUserId: string;
  /** Messages from anyone other than the owner are staff messages and show whether the owner has
   * read them. Falls back to "sent by the viewing admin" when the owner isn't known. */
  ownerId?: string;
}) {
  const router = useRouter();
  const [flagMessage, setFlagMessage] = useState("");
  const [showFlagBox, setShowFlagBox] = useState(false);
  const [showDeleteBox, setShowDeleteBox] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [showForcePublishBox, setShowForcePublishBox] = useState(false);
  const [reply, setReply] = useState("");
  const [statusChoice, setStatusChoice] = useState<ListingStatus>(status);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // `useState(status)` only seeds the initial value — it won't track a `status` prop that
  // changes later on a re-render (e.g. this page revalidating after a completely unrelated
  // action, or another admin's edit). Without this, the dropdown could silently drift from the
  // real current status, and worse, "Update status" could re-enable and let someone submit a
  // stale local choice that reverts a change they never made themselves.
  useEffect(() => {
    setStatusChoice(status);
  }, [status]);

  async function onToggleReviewed() {
    setPending(true);
    setError(null);
    const result = await setReviewedAction(listingId, !adminReviewed);
    setPending(false);
    if (!result.success) setError(result.error);
  }

  async function onFlag() {
    if (!flagMessage.trim()) return;
    setPending(true);
    setError(null);
    const result = await flagListingAction(listingId, flagMessage.trim());
    setPending(false);
    if (result.success) {
      setFlagMessage("");
      setShowFlagBox(false);
    } else {
      setError(result.error);
    }
  }

  async function onApprove() {
    setPending(true);
    setError(null);
    const result = await approveListingAction(listingId);
    setPending(false);
    if (!result.success) setError(result.error);
  }

  async function onForcePublish() {
    setPending(true);
    setError(null);
    const result = await forcePublishListingAction(listingId);
    setPending(false);
    if (result.success) setShowForcePublishBox(false);
    else setError(result.error);
  }

  async function onSetStatus() {
    if (statusChoice === status) return;
    setPending(true);
    setError(null);
    const result = await setListingStatusAction(listingId, statusChoice);
    setPending(false);
    if (!result.success) setError(result.error);
  }

  async function onDelete() {
    if (deleteConfirm.trim().toUpperCase() !== "DELETE") return;
    setPending(true);
    setError(null);
    const result = await deleteListingAction(listingId);
    if (result.success) {
      router.push("/");
      return; // leave `pending` true — the page is navigating away
    }
    setPending(false);
    setError(result.error);
  }

  async function onSendReply() {
    if (!reply.trim()) return;
    setPending(true);
    setError(null);
    const result = await sendThreadMessageAction(listingId, reply.trim());
    setPending(false);
    if (result.success) setReply("");
    else setError(result.error);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button onClick={onToggleReviewed} disabled={pending} style={outlineButtonStyle}>
          {adminReviewed ? "Mark as needing review" : "Mark reviewed"}
        </button>

        {moderationState === "approved" ? (
          <button onClick={() => setShowFlagBox((v) => !v)} disabled={pending} style={dangerButtonStyle}>
            Flag & message owner
          </button>
        ) : (
          <button onClick={onApprove} disabled={pending} style={primaryButtonStyle}>
            Approve — make live again
          </button>
        )}

        <SelectField
          value={statusChoice}
          onChange={(e) => setStatusChoice(e.target.value as ListingStatus)}
          disabled={pending}
          style={selectStyle}
        >
          {LISTING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </SelectField>
        <button
          onClick={onSetStatus}
          disabled={pending || statusChoice === status}
          style={outlineButtonStyle}
        >
          Update status
        </button>

        <button
          onClick={() => setShowDeleteBox((v) => !v)}
          disabled={pending}
          style={{ ...dangerButtonStyle, marginLeft: "auto" }}
        >
          Delete permanently
        </button>
      </div>

      {photosPending && (
        <p style={{ fontSize: 13, color: "var(--text-soft)", margin: 0 }}>
          This ad is <strong>not live</strong>: the seller saved it to add photos later. It can be published once it has them.
        </p>
      )}
      {!photosPending && (publishState === "pending_checkout" || publishState === "scheduled") && (
        <div
          style={{
            border: "1.5px solid var(--danger)",
            borderRadius: 10,
            padding: 14,
            background: "var(--surface)",
          }}
        >
          <p style={{ fontSize: 13, color: "var(--text-soft)", margin: "0 0 10px" }}>
            {publishState === "scheduled" ? (
              <>
                This ad is <strong>scheduled</strong> — it is held off the site until the Posted
                confirmation time passes. Publishing now puts it live straight away; the owner will see a
                note in the moderation thread.
              </>
            ) : previewOnly ? (
              <>
                This ad is <strong>not live</strong> — the seller saw the preview but <strong>never posted it</strong>. Publish
                it only if they have asked you to; they will see a note in the moderation thread.
              </>
            ) : (
              <>
                This ad is <strong>not live</strong> — publish payment is still pending. Override only
                when the fee was waived or settled offline; the owner will see a note in the
                moderation thread.
              </>
            )}
          </p>
          {!showForcePublishBox ? (
            <button
              onClick={() => setShowForcePublishBox(true)}
              disabled={pending}
              style={primaryButtonStyle}
            >
              {publishState === "scheduled" ? "Publish now" : "Publish without payment"}
            </button>
          ) : (
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button onClick={onForcePublish} disabled={pending} style={primaryButtonStyle}>
                {pending ? "Publishing…" : "Confirm — make live now"}
              </button>
              <button
                onClick={() => setShowForcePublishBox(false)}
                disabled={pending}
                style={outlineButtonStyle}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      )}

      {showDeleteBox && (
        <div style={{ border: "1.5px solid var(--danger)", borderRadius: 10, padding: 14, background: "var(--surface)" }}>
          <p style={{ fontSize: 13, color: "var(--text-soft)", margin: "0 0 10px" }}>
            Removes the listing, its photos and videos (storage + CDN), all views, favourites,
            conversations, boosts and renewal history. Payments are kept but unlinked. This{" "}
            <strong>cannot be undone</strong> and the owner is not notified. Use{" "}
            <em>Flag &amp; message owner</em> instead for anything fixable.
          </p>
          <input
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            placeholder="Type DELETE to confirm"
            style={{ ...inputStyle, flex: "unset", width: "100%", marginBottom: 8 }}
          />
          <button
            onClick={onDelete}
            disabled={pending || deleteConfirm.trim().toUpperCase() !== "DELETE"}
            style={{ ...dangerButtonStyle, background: "var(--danger)", color: "var(--on-danger)", borderColor: "var(--danger)", opacity: pending || deleteConfirm.trim().toUpperCase() !== "DELETE" ? 0.5 : 1 }}
          >
            {pending ? "Deleting…" : "Permanently delete this listing"}
          </button>
        </div>
      )}

      {showFlagBox && (
        <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 14, background: "var(--surface)" }}>
          <textarea
            value={flagMessage}
            onChange={(e) => setFlagMessage(e.target.value)}
            placeholder="Explain what's wrong with this listing — the owner will see this message and can fix and resubmit."
            rows={3}
            style={textareaStyle}
          />
          <button onClick={onFlag} disabled={pending || !flagMessage.trim()} style={{ ...dangerButtonStyle, marginTop: 8 }}>
            {pending ? "Sending…" : "Take offline & send"}
          </button>
        </div>
      )}

      {error && <p style={{ color: "var(--danger)", fontSize: 13, margin: 0 }}>{error}</p>}

      <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 16, background: "var(--surface)" }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>Conversation with owner</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
          {messages.length === 0 && <p style={{ fontSize: 13, color: "var(--muted)" }}>No messages yet.</p>}
          {messages.map((m) => {
            const isMine = m.senderId === currentUserId;
            const fromStaff = ownerId ? m.senderId !== ownerId : isMine;
            return (
              <div
                key={m.id}
                style={{
                  alignSelf: isMine ? "flex-end" : "flex-start",
                  maxWidth: "80%",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: isMine ? "flex-end" : "flex-start",
                  gap: 3,
                }}
              >
                <div
                  style={{
                    background: isMine ? "var(--green-fill)" : "var(--surface-alt)",
                    color: isMine ? "var(--on-green)" : "var(--text)",
                    borderRadius: 10,
                    padding: "8px 12px",
                    fontSize: 13.5,
                    // Embedded "\n" is invisible by default — pre-line is what actually turns it
                    // into a line break, same as web's MessageThread bubble.
                    whiteSpace: "pre-line",
                    overflowWrap: "break-word",
                  }}
                >
                  {m.body ? <MessageBody body={m.body} /> : <em>Message deleted</em>}
                </div>
                {/* readAt is when the owner opened this thread, which marks every earlier staff
                  * message read at once; it doesn't prove each one was read. */}
                <span style={{ fontSize: 11.5, color: "var(--muted)" }}>
                  {formatDateTime(m.createdAt)}
                  {fromStaff && (
                    <>
                      {" · "}
                      {m.readAt ? (
                        <span title="When the owner opened this conversation">Read {formatDateTime(m.readAt)}</span>
                      ) : (
                        <span style={{ fontWeight: 700 }}>Not read yet</span>
                      )}
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
          {/* A <textarea>, not the <input> this replaced — an <input> can't hold a newline at
              all, so a multi-line reply was never possible regardless of any key handling. No
              onKeyDown to intercept Return: a textarea already wraps to a new line on its own
              (it only submits on Enter inside a <form>, which this isn't), which is exactly the
              "Return wraps, doesn't send" behaviour wanted — Send is the only way to send. */}
          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Send a message to the owner…"
            rows={2}
            style={{ ...textareaStyle, flex: 1 }}
          />
          <button onClick={onSendReply} disabled={pending || !reply.trim()} style={primaryButtonStyle}>
            Send
          </button>
        </div>
      </div>
    </div>
  );
}

const primaryButtonStyle: React.CSSProperties = {
  background: "var(--green-fill)",
  color: "var(--on-green)",
  border: "none",
  borderRadius: 8,
  padding: "10px 16px",
  fontSize: 13.5,
  fontWeight: 700,
  cursor: "pointer",
  whiteSpace: "nowrap",
};

const selectStyle: React.CSSProperties = {
  border: "1.5px solid var(--border)",
  borderRadius: 8,
  padding: "10px 12px",
  fontSize: 13.5,
  background: "var(--surface)",
  color: "var(--text)",
};

const outlineButtonStyle: React.CSSProperties = {
  background: "var(--surface)",
  color: "var(--text)",
  border: "1.5px solid var(--border)",
  borderRadius: 8,
  padding: "10px 16px",
  fontSize: 13.5,
  fontWeight: 700,
  cursor: "pointer",
};

const dangerButtonStyle: React.CSSProperties = {
  background: "var(--surface)",
  color: "var(--danger)",
  border: "1.5px solid var(--danger)",
  borderRadius: 8,
  padding: "10px 16px",
  fontSize: 13.5,
  fontWeight: 700,
  cursor: "pointer",
};

const textareaStyle: React.CSSProperties = {
  width: "100%",
  border: "1px solid var(--border)",
  borderRadius: 9,
  padding: "10px 12px",
  fontSize: 13.5,
  outline: "none",
  background: "var(--surface)",
  color: "var(--text)",
  fontFamily: "inherit",
  resize: "vertical",
};

const inputStyle: React.CSSProperties = {
  flex: 1,
  border: "1px solid var(--border)",
  borderRadius: 9,
  padding: "10px 12px",
  fontSize: 13.5,
  outline: "none",
  background: "var(--surface)",
  color: "var(--text)",
};
