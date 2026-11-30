import { readdirSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

/** The US site is served under "/us". Next prefixes its own links; the addresses below are the ones it does not. */
describe("keeping an address inside the build's base path", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const load = async (basePath: string) => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", basePath);
    return import("@/lib/basePath");
  };

  it("changes nothing for India", async () => {
    const { underBasePath } = await load("");
    for (const path of ["/", "/post?from=x", "/auth/google"]) expect(underBasePath(path)).toBe(path);
  });

  it.each([
    ["/", "/us"],
    ["/auth/google", "/us/auth/google"],
    ["/post?from=x", "/us/post?from=x"],
    ["/user-guide", "/us/user-guide"],
    ["/us", "/us"],
    ["/us/post", "/us/post"],
    ["/us?city=austin-tx", "/us?city=austin-tx"],
  ])("turns %s into %s for the US, never twice", async (path, expected) => {
    const { underBasePath } = await load("/us");
    expect(underBasePath(path)).toBe(expected);
  });
});

describe("hand-written addresses in the website", () => {
  const source = join(__dirname, "..");
  const files = readdirSync(source, { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file));
  /** Each starts a root-relative address that nothing prefixes. Wrap it in `underBasePath` or `withBasePath`. */
  const UNPREFIXED = [
    /window\.open\(\s*["'`]\//,
    /location\.(assign|replace)\(\s*["'`]\//,
    /location(\.href)?\s*=\s*["'`]\//,
    /\bfetch\(\s*["'`]\/(?!\/)/,
    /sendBeacon\(\s*["'`]\//,
    /redirectTo:\s*["'`]\//,
  ];

  it("are found", () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it("all go through a base-path helper", () => {
    const found: string[] = [];
    for (const file of files) {
      const text = readFileSync(join(source, file), "utf8");
      for (const pattern of UNPREFIXED) {
        const match = text.match(pattern);
        if (match) found.push(`${file.split(sep).join("/")}: ${match[0]}`);
      }
    }
    // The helper's own file quotes the mistake in its comments.
    expect(found.filter((line) => !line.startsWith("lib/basePath.ts:"))).toEqual([]);
  });
});
