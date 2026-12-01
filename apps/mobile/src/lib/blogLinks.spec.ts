import { postsFor } from "@bhavano/types/usBlogPosts";
import { parseInline } from "@bhavano/types/blogPosts";
import { articleLinkTarget } from "./blogLinks";

describe("the app's blog", () => {
  it("has each market's own articles", () => {
    const india = postsFor("in").map((p) => p.slug);
    const us = postsFor("us").map((p) => p.slug);
    expect(us.length).toBeGreaterThanOrEqual(10);
    expect(india.filter((slug) => us.includes(slug))).toEqual([]);
  });

  it("opens an article of the same market in the app, and the other market's on the website", () => {
    expect(articleLinkTarget("/blog/steps-to-buying-a-home", "us")).toEqual({ article: "steps-to-buying-a-home" });
    expect(articleLinkTarget("/blog/pg-hunting-checklist", "in")).toEqual({ article: "pg-hunting-checklist" });
    expect(articleLinkTarget("/blog/pg-hunting-checklist", "us")).toEqual({ website: "/blog/pg-hunting-checklist" });
  });

  it("opens the app's own screens, and the website for the rest", () => {
    expect(articleLinkTarget("/post", "us")).toEqual({ screen: "/post" });
    expect(articleLinkTarget("/contact", "us")).toEqual({ screen: "/contact" });
    expect(articleLinkTarget("/buy/house", "us")).toEqual({ website: "/buy/house" });
  });

  it("has somewhere to go for every link in the US articles", () => {
    for (const post of postsFor("us")) {
      for (const block of post.body) {
        for (const text of block.type === "ul" || block.type === "ol" ? block.items : [block.text]) {
          for (const part of parseInline(text)) {
            if (part.kind !== "link" || !part.href.startsWith("/blog/")) continue;
            expect(articleLinkTarget(part.href, "us")).toHaveProperty("article");
          }
        }
      }
    }
  });
});
