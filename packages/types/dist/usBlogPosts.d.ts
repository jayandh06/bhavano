/** The US website's blog. Same shape and rules as the India posts in blogPosts.ts: general advice in plain words, no prices or statistics,
 * no legal or financial advice, and a byline only for a real person. Two more for the US:
 *  - Fair Housing: never say who a home or neighborhood suits, and never describe people.
 *  - Claim nothing the US product does not do (it does not check or verify listings, see UsTrust.tsx).
 * Federal rules named here were checked against official or official-citing sources on 2026-12-01; the sources are listed in
 * docs/plans/us-blog.md. Re-check them when a post is revised. Written in US spelling. */
import type { BlogPost } from "./blogPosts";
export declare const US_POSTS: BlogPost[];
