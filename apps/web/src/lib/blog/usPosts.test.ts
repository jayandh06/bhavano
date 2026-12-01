import { describe, expect, it } from "vitest";
import { US_POSTS } from "@bhavano/types/usBlogPosts";
import { motifFor } from "@bhavano/types/blogCovers";
import { DEFAULT_BYLINE, POSTS, bylineFor, newestFirst, parseInline, postsFor, relatedPosts, type BlogBlock } from "./posts";

const textsOf = (block: BlogBlock) => (block.type === "ul" || block.type === "ol" ? block.items : [block.text]);
const allText = (post: (typeof US_POSTS)[number]) => [post.title, post.description, ...post.body.flatMap(textsOf)].join(" ");

/** Pages that answered 200 on the US website on 2026-12-01. Add a route here when an article needs to link to it. */
const US_ROUTES = new Set([
  "/contact",
  "/trust",
  "/post",
  "/plot",
  "/room",
  "/buy/house",
  "/buy/condo",
  "/buy/townhouse",
  "/buy/manufactured",
  ...US_POSTS.map((p) => `/blog/${p.slug}`),
]);

describe("each market's articles", () => {
  it("are its own, with no address shared between the two", () => {
    // By address: the test loader may hold two copies of the India list.
    const slugsOf = (posts: { slug: string }[]) => posts.map((p) => p.slug);
    expect(slugsOf(postsFor("us"))).toEqual(slugsOf(US_POSTS));
    expect(slugsOf(postsFor("in"))).toEqual(slugsOf(POSTS));
    const india = new Set(POSTS.map((p) => p.slug));
    expect(US_POSTS.filter((p) => india.has(p.slug))).toEqual([]);
  });

  it("only relate to each other", () => {
    const us = new Set(US_POSTS.map((p) => p.slug));
    for (const post of US_POSTS) {
      const related = relatedPosts(post, 4, US_POSTS);
      expect(related.length, post.slug).toBe(4);
      for (const other of related) expect(us.has(other.slug) && other.slug !== post.slug, `${post.slug}: ${other.slug}`).toBe(true);
    }
  });
});

describe("US blog posts", () => {
  it("number at least ten, with unique, URL-safe slugs", () => {
    const slugs = US_POSTS.map((p) => p.slug);
    expect(slugs.length).toBeGreaterThanOrEqual(10);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(newestFirst(US_POSTS).length).toBe(slugs.length);
  });

  it("have a title, a description of sensible length, a date and a body", () => {
    for (const post of US_POSTS) {
      expect(post.title.length, post.slug).toBeGreaterThan(10);
      expect(post.description.length, post.slug).toBeLessThanOrEqual(170);
      expect(post.published, post.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(post.body.length, post.slug).toBeGreaterThan(3);
    }
  });

  it("only link to US pages that exist, with no broken link markers", () => {
    for (const post of US_POSTS) {
      for (const text of post.body.flatMap(textsOf)) {
        const parts = parseInline(text);
        for (const part of parts) if (part.kind === "link") expect(US_ROUTES.has(part.href), `${post.slug}: ${part.href}`).toBe(true);
        expect(parts.filter((p) => p.kind === "text").map((p) => p.text).join(""), post.slug).not.toMatch(/\]\(|\[[^\]]*\]/);
      }
    }
  });

  it("carry the editorial byline and quote no prices or percentages", () => {
    for (const post of US_POSTS) {
      expect(bylineFor(post), post.slug).toBe(DEFAULT_BYLINE);
      expect(post.reviewedBy, post.slug).toBeUndefined();
      expect(allText(post), post.slug).not.toMatch(/\$\s?\d|\d\s?%/);
    }
  });

  it("carry nothing India-only, and claim no checks the US does not run", () => {
    for (const post of US_POSTS) {
      expect(allText(post), post.slug).not.toMatch(/₹|\bRERA\b|\blakh|\bcrore|\bPG\b|\bIndia/i);
      expect(allText(post), post.slug).not.toMatch(/we (check|verify|inspect) (every )?listings/i);
    }
  });

  it("end with a note, and have a cover scene chosen for them", () => {
    for (const post of US_POSTS) expect(post.body[post.body.length - 1].type, post.slug).toBe("note");
    expect(new Set(US_POSTS.map((p) => motifFor(p.slug))).size).toBeGreaterThanOrEqual(8);
  });
});
