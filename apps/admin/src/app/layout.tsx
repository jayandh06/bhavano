import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AdminNav } from "@/components/AdminNav";
import { MarketProvider } from "@/components/MarketContext";
import { adminMarket } from "@/lib/market";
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
  return (
    <html lang="en" data-theme={themeAttribute(theme)}>
      <body>
        <MarketProvider id={adminMarket().id}>
          <AdminNav theme={theme} />
          <main className="admin-page-content">{children}</main>
        </MarketProvider>
      </body>
    </html>
  );
}
