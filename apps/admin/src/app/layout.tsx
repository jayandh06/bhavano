import type { Metadata } from "next";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import { AdminNav } from "@/components/AdminNav";
import { MarketProvider } from "@/components/MarketContext";
import { currentUserFrom } from "@/lib/currentUser";
import { ADMIN_MARKET_GLOBAL, adminMarket } from "@/lib/market";
import { THEME_COOKIE, parseTheme, themeAttribute } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bhavano Admin",
  description: "Listing moderation for Bhavano.",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Read on the server so the page is sent already in the chosen theme (no flash of light on load). With no choice
  // made, no attribute, and globals.css follows the device's prefers-color-scheme.
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const marketId = adminMarket().id;
  const session = await auth();
  const currentUser = session?.accessToken ? currentUserFrom(session.user) : null;
  return (
    <html lang="en" data-theme={themeAttribute(theme)}>
      <body>
        {/* Runs before hydration, so shared helpers called from client components (formatDateTime, the date-range
          * presets) know the market in the browser too and render the same zone the server did. The value is one of
          * the fixed market ids, so the JSON is safe to inline. */}
        <script dangerouslySetInnerHTML={{ __html: `window.${ADMIN_MARKET_GLOBAL}=${JSON.stringify(marketId)};` }} />
        <MarketProvider id={marketId}>
          <AdminNav theme={theme} currentUser={currentUser} />
          <main className="admin-page-content">{children}</main>
        </MarketProvider>
      </body>
    </html>
  );
}
