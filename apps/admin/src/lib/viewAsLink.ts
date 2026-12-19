import type { MarketId } from "@bhavano/types/market";
import { publicSiteUrl } from "./pageTrail";

/**
 * The link behind the app's "View as user" QR code. A website address rather than `bhavano://`, which many Android cameras will not open: the
 * installed app takes it over, and otherwise the page offers to open the app. Always the address without `/us`, because iPhones hand the app no
 * `/us` links; `market` says which country's server the code belongs to. The code is in the fragment, which never reaches a server. The app reads
 * it in apps/mobile/src/lib/viewAsLink.ts. See docs/plans/admin-view-as-user.md.
 */
export function appViewAsUrl(code: string, market: MarketId): string {
  return `${publicSiteUrl("/impersonate", "in")}#app=1&market=${market}&code=${encodeURIComponent(code)}`;
}
