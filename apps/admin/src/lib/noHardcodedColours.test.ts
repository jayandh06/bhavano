import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { nextTheme, parseTheme, themeAttribute } from "./theme";

/** Every admin colour comes from the theme tokens in globals.css, so the dark theme only has to change those. A hex or
 * coloured rgba() literal in a component would stay the same in both themes, which is how a dark page ends up with an
 * unreadable dark-red label. Use a token (`var(--danger)`, `var(--green)`, …) or add one to globals.css instead. */

const SRC = join(__dirname, "..");

/** Files where a fixed colour is right in both themes. */
const ALLOWED_FILES = new Set([
  "components/GoogleIcon.tsx", // Google's brand colours
  "components/RotatablePhotoGrid.tsx", // white-on-black controls drawn over photos
]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/** Hex colours, and rgb()/rgba() other than translucent black (a shadow or a backdrop dims the same in both themes). */
const COLOUR = /#[0-9a-fA-F]{3,8}\b(?![-\w])|rgba?\((?!\s*0\s*,\s*0\s*,\s*0\s*[,)])[^)]*\)/g;

describe("admin colours", () => {
  it("come from theme tokens, not literals", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(SRC)) {
      const rel = relative(SRC, file).split(sep).join("/");
      if (ALLOWED_FILES.has(rel)) continue;
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          // Skip comments and url-encoded data URIs (`%23` is `#` in an SVG data URL, never matched anyway).
          const code = line.replace(/\/\/.*$/, "").replace(/^\s*\*.*$/, "");
          for (const m of code.matchAll(COLOUR)) offenders.push(`${rel}:${i + 1} ${m[0]}`);
        });
    }
    expect(offenders).toEqual([]);
  });
});

describe("theme cookie", () => {
  it("reads only known values, defaulting to system", () => {
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme(undefined)).toBe("system");
    expect(parseTheme("purple")).toBe("system");
  });

  it("leaves the html attribute off for system, so the device decides", () => {
    expect(themeAttribute("system")).toBeUndefined();
    expect(themeAttribute("dark")).toBe("dark");
  });

  it("cycles system → light → dark → system", () => {
    expect(nextTheme("system")).toBe("light");
    expect(nextTheme("light")).toBe("dark");
    expect(nextTheme("dark")).toBe("system");
  });
});
