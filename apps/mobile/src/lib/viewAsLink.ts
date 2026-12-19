import { isMarketId, type MarketId } from "@bhavano/types/market";
import { bhavanoSitePath } from "@bhavano/types/messageFormat";

export interface ViewAsLink {
  code: string;
  market: MarketId;
}

/**
 * The admin site's "View as user" link, or null for any other link. Two forms: `https://www.bhavano.com/impersonate#app=1&market=us&code=…`
 * (the QR code) and `bhavano://impersonate?market=us&code=…` (the website's "Open in the app" button). A website handoff link opened on a phone
 * lands here too: it has no `market`, so the path says which. See docs/plans/admin-view-as-user.md.
 */
export function parseViewAsLink(raw: string): ViewAsLink | null {
  const scheme = /^bhavano:\/*(.*)$/i.exec(raw);
  const path = scheme ? `/${scheme[1]}` : bhavanoSitePath(raw);
  const match = path && /^(\/us)?\/impersonate\/?(?=[?#]|$)(.*)$/.exec(path);
  if (!match) return null;
  const value = (name: string) => new RegExp(`[?#&]${name}=([A-Za-z0-9_-]+)`).exec(match[2])?.[1];
  const code = value("code");
  if (!code) return null;
  const market = value("market");
  return { code, market: market && isMarketId(market) ? market : match[1] ? "us" : "in" };
}

/** The app screen that asks before starting (app/impersonate.tsx). */
export function viewAsRoute({ code, market }: ViewAsLink): string {
  return `/impersonate?market=${market}&code=${code}`;
}
