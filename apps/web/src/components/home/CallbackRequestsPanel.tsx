"use client";

import { useState } from "react";
import { callbackDetailLines, type CallbackRequestDto } from "@bhavano/types/callbackRequest";
import { marketDateFormatter } from "@bhavano/types/market";
import { whatsAppChatUrl } from "@bhavano/types/whatsapp";
import { fetchCallbackRequestsAction, markCallbackContactedAction } from "@/app/actions/callbackRequests";
import { useMarket } from "@/lib/useMarket";

const actionButton = "text-[12.5px] font-bold text-green border-[1.5px] border-green rounded-lg px-3 py-1.5 bg-transparent no-underline";

/** On My listings: the people who asked this owner to call, with their confirmed numbers. Free on every ad. See docs/plans/callback-requests.md */
export function CallbackRequestsPanel({ listingId, listingTitle, count, newCount }: { listingId: string; listingTitle: string; count: number; newCount: number }) {
  const market = useMarket();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<CallbackRequestDto[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  if (count <= 0) return null;

  async function toggle() {
    setOpen(!open);
    if (open || items || loading) return;
    setLoading(true);
    const loaded = await fetchCallbackRequestsAction(listingId).catch(() => null);
    setLoading(false);
    setFailed(!loaded);
    setItems(loaded);
  }

  function onContact(id: string) {
    setItems((rows) => rows?.map((r) => (r.id === id && !r.contactedAt ? { ...r, contactedAt: new Date().toISOString() } : r)) ?? null);
    void markCallbackContactedAction(id);
  }

  const time = marketDateFormatter(market.id, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

  return (
    <div className="mt-3 w-full basis-full">
      <button type="button" aria-expanded={open} onClick={() => void toggle()} className="text-[12.5px] font-bold text-green bg-transparent border-none p-0 cursor-pointer underline">
        {open ? "Hide" : "Show"} callback requests ({count})
      </button>
      {newCount > 0 && !items && (
        <span className="ml-2 text-[11px] font-bold text-on-green bg-green rounded-full px-2 py-0.5 align-middle">{newCount} new</span>
      )}
      {open && (
        <div className="mt-2 border border-border rounded-lg p-3 flex flex-col gap-3 bg-surface">
          {loading && <p className="m-0 text-[13px] text-muted">Loading…</p>}
          {failed && <p className="m-0 text-[13px] text-danger">Couldn&rsquo;t load the callback requests. Close this and try again.</p>}
          {items?.map((row) => {
            const chat = whatsAppChatUrl(row.phone, `Hi ${row.name}, you asked for a callback about "${listingTitle}" on Bhavano.`);
            return (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-text">
                    {row.name} · {row.phone}
                  </div>
                  {callbackDetailLines(row).length > 0 && <div className="text-[12.5px] text-text-soft">{callbackDetailLines(row).join(" · ")}</div>}
                  <div className="text-[11.5px] text-muted">
                    Asked {time.format(new Date(row.requestedAt))}
                    {row.contactedAt && " · You contacted them"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a href={`tel:+91${row.phone}`} onClick={() => onContact(row.id)} className={actionButton}>
                    Call
                  </a>
                  {chat && (
                    <a href={chat} target="_blank" rel="noopener noreferrer" onClick={() => onContact(row.id)} className={actionButton}>
                      WhatsApp
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
