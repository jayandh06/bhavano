import type { CallbackKind } from "@bhavano/types/callbackRequest";
import { withBasePath } from "@/lib/basePath";

/** The steps of "Request a callback", plus a logged-out tap on View contact or Message, which stops at the sign-in. */
export type CallbackEvent = "tapped" | "code_sent" | "sent" | "contact_login" | "message_login";

/** Written as a synthetic page visit so admin Page visits shows it in the visitor's trail, like reportPostAction. Best-effort. */
export function reportCallback(event: CallbackEvent, kind: CallbackKind | null) {
  void fetch(withBasePath("/api/analytics/pageview"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: `/callback-request?event=${event}${kind ? `&kind=${kind}` : ""}` }),
    keepalive: true,
  }).catch(() => undefined);
}
