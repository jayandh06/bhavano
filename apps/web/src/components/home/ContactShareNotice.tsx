"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { shouldAskContactShare, type ContactSharePreferenceDto } from "@bhavano/types/seekerContact";
import { getContactSharePreferenceAction, saveContactShareAction } from "@/app/actions/users";
import { pushDataLayerEvent } from "@/lib/gtm";
import { useMarket } from "@/lib/useMarket";

/** Under the contact area of a listing page, for a logged-in visitor, while the owner-sees-your-number feature is on:
 * - shareable: one line saying owners of Featured ads may call them, with Manage;
 * - opt-in mode, not chosen yet, verified phone: a small inline Yes / No thanks prompt, asked once (either answer is saved, so it never comes back).
 * Fetched after load (it is about the visitor, not the ad), so the server-rendered listing page is unchanged. Inline, never an overlay. */
export function ContactShareNotice() {
  const market = useMarket();
  const [pref, setPref] = useState<ContactSharePreferenceDto | null>(null);
  const [asked, setAsked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    void getContactSharePreferenceAction().then((p) => {
      if (cancelled || !p) return;
      setPref(p);
      if (shouldAskContactShare(p)) {
        setAsked(true);
        pushDataLayerEvent("contact_share_prompt", { action: "shown" });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Nothing is sold in this market, so Featured is not offered.
  if (!market.paymentsEnabled || !pref?.enabled) return null;

  function answer(sharing: boolean) {
    setError(null);
    startTransition(async () => {
      const result = await saveContactShareAction(sharing);
      if (result.success && result.preference) {
        setPref(result.preference);
        pushDataLayerEvent("contact_share_prompt", { action: sharing ? "yes" : "no" });
      } else setError(result.error ?? "Could not save. Try again.");
    });
  }

  if (asked && pref.choice === "unset") {
    return (
      <div className="mt-3 border-[1.5px] border-border rounded-lg p-3 bg-surface">
        <p className="m-0 text-[13px] font-bold text-text">Let owners call you?</p>
        <p className="m-0 mt-1 text-[12.5px] text-text-soft">
          Owners of Featured ads you show interest in could see your verified number and call or text you. You can change this any time in your profile.
        </p>
        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => answer(true)}
            className="px-3.5 py-1.5 rounded-lg bg-green text-white text-[13px] font-bold disabled:opacity-60"
          >
            Yes, they can call me
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => answer(false)}
            className="px-3.5 py-1.5 rounded-lg border-[1.5px] border-border text-text text-[13px] font-bold disabled:opacity-60"
          >
            No thanks
          </button>
        </div>
        {error && <p className="m-0 mt-2 text-[12.5px] text-danger">{error}</p>}
      </div>
    );
  }

  if (asked && pref.choice === "no") {
    return (
      <p className="m-0 mt-1 text-[12px] text-muted">
        Got it, owners won&apos;t see your number.{" "}
        <Link href="/profile" className="font-bold text-green underline">
          Change
        </Link>
      </p>
    );
  }

  if (!pref.sharing || pref.phoneVerified === false) return null;
  return (
    <p className="m-0 mt-1 text-[12px] text-muted">
      Owners of Featured ads may call you on your verified number.{" "}
      <Link href="/profile" className="font-bold text-green underline">
        Manage
      </Link>
    </p>
  );
}
