import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { appViewAsUrl } from "./viewAsLink";

beforeEach(() => vi.stubEnv("PUBLIC_SITE_URL", ""));
afterEach(() => vi.unstubAllEnvs());

it.each(["in", "us"] as const)("links the %s app through the address both phones hand to it", (market) => {
  expect(appViewAsUrl("aB3_-x", market)).toBe(`https://www.bhavano.com/impersonate#app=1&market=${market}&code=aB3_-x`);
});
