// Phase 0 baseline: HTML size, crawler outline, JS/CSS weight for homepage variants.
// Usage: node apps/web/scripts/homepage-baseline.mjs [origin] > out.json   (default https://www.bhavano.com)
// See docs/plans/homepage-modernization.md (Phase 0).
import { gzipSync } from "node:zlib";

const origin = process.argv[2] ?? "https://www.bhavano.com";
const UA = {
  mobile: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  googlebot:
    "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
};
const PATHS = ["/", "/?city=bengaluru", "/?category=rentLease", "/us"];

const strip = (s) => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const all = (re, s) => [...s.matchAll(re)];

async function get(url, ua) {
  const t0 = Date.now();
  const r = await fetch(url, { headers: { "user-agent": ua, "accept-encoding": "identity" }, redirect: "manual" });
  const body = await r.text();
  return { status: r.status, ms: Date.now() - t0, body, headers: r.headers };
}

const assetCache = new Map();
async function assetSize(src) {
  const url = new URL(src, origin).href;
  if (!assetCache.has(url)) {
    assetCache.set(
      url,
      fetch(url, { headers: { "user-agent": UA.mobile, "accept-encoding": "identity" } })
        .then((r) => r.arrayBuffer())
        .then((b) => ({ raw: b.byteLength, gzip: gzipSync(Buffer.from(b)).byteLength }))
        .catch(() => ({ raw: 0, gzip: 0 })),
    );
  }
  return assetCache.get(url);
}

const out = { origin, at: new Date().toISOString(), pages: {} };
for (const p of PATHS) {
  const res = {};
  for (const [who, ua] of Object.entries(UA)) {
    const { status, ms, body, headers } = await get(origin + p, ua);
    const html = body;
    const headings = all(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi, html).map((m) => `h${m[1]}: ${strip(m[2])}`);
    const jsonLd = all(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi, html).map((m) => {
      try {
        const j = JSON.parse(m[1]);
        return [].concat(j["@graph"] ?? j).map((x) => x["@type"]).join("+");
      } catch {
        return "unparseable";
      }
    });
    const links = all(/<a\b[^>]*href="([^"#]*)"/gi, html).map((m) => m[1]);
    const internal = links.filter((h) => h.startsWith("/") || h.startsWith(origin));
    const scripts = [...new Set(all(/<script\b[^>]*src="([^"]+)"/gi, html).map((m) => m[1]))];
    const firstParty = scripts.filter((s) => s.startsWith("/_next/") || s.startsWith(origin) || s.startsWith("/us/_next/"));
    const css = [...new Set(all(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/gi, html).map((m) => m[1]))];
    let js = { raw: 0, gzip: 0 }, cssSz = { raw: 0, gzip: 0 };
    for (const s of firstParty) { const a = await assetSize(s); js.raw += a.raw; js.gzip += a.gzip; }
    for (const s of css) { const a = await assetSize(s); cssSz.raw += a.raw; cssSz.gzip += a.gzip; }
    const meta = (name) => html.match(new RegExp(`<meta[^>]*(?:name|property)="${name}"[^>]*content="([^"]*)"`, "i"))?.[1];
    res[who] = {
      status,
      responseMs: ms,
      xRobotsTag: headers.get("x-robots-tag"),
      htmlBytes: Buffer.byteLength(html),
      htmlGzip: gzipSync(html).byteLength,
      title: strip(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? ""),
      description: meta("description"),
      robots: meta("robots"),
      canonical: html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]*)"/i)?.[1],
      h1Count: headings.filter((h) => h.startsWith("h1")).length,
      headings,
      jsonLd,
      links: { total: links.length, internal: internal.length, uniqueInternal: new Set(internal).size },
      images: all(/<img\b/gi, html).length,
      preloadedImages: all(/<link\b[^>]*rel="preload"[^>]*as="image"/gi, html).length,
      inlineStyleAttrs: all(/\sstyle="/g, html).length,
      firstPartyScripts: firstParty.length,
      thirdPartyScripts: scripts.length - firstParty.length,
      firstPartyJs: js,
      css: { files: css.length, ...cssSz },
    };
  }
  out.pages[p] = res;
}
console.log(JSON.stringify(out, null, 2));
