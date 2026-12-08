import type { Metadata } from "next";
import { ImpersonateHandoff } from "@/components/home/ImpersonateHandoff";

/** Where the admin site's "View as user" lands. Never indexed or linked; the one-time code rides
 * in the URL fragment, which the browser never sends here. See docs/plans/admin-view-as-user.md. */
export const metadata: Metadata = {
  title: "Opening account view",
  robots: { index: false, follow: false },
};

export default function ImpersonatePage() {
  return (
    <main style={{ maxWidth: 480, margin: "80px auto", padding: "0 20px", textAlign: "center" }}>
      <ImpersonateHandoff />
    </main>
  );
}
