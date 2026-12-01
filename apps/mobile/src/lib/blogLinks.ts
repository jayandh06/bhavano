import type { MarketId } from "@bhavano/types/market";
import { postsFor } from "@bhavano/types/usBlogPosts";

/** Website paths an article may link to that have a screen in the app. */
const SCREEN_FOR_SITE_PATH = {
  "/blog": "/blog",
  "/post": "/post",
  "/contact": "/contact",
  "/help": "/help",
  "/about": "/about",
} as const;

export type ArticleLinkTarget =
  | { screen: (typeof SCREEN_FOR_SITE_PATH)[keyof typeof SCREEN_FOR_SITE_PATH] }
  | { article: string }
  /** Anything else opens the website: most of the site's landing pages have no app equivalent. */
  | { website: string };

/** Where a link inside an article leads in the app. */
export function articleLinkTarget(path: string, marketId: MarketId): ArticleLinkTarget {
  if (path in SCREEN_FOR_SITE_PATH) return { screen: SCREEN_FOR_SITE_PATH[path as keyof typeof SCREEN_FOR_SITE_PATH] };
  const slug = path.startsWith("/blog/") ? path.slice("/blog/".length) : null;
  if (slug && postsFor(marketId).some((post) => post.slug === slug)) return { article: slug };
  return { website: path };
}
