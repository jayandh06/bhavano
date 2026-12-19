import { parseViewAsLink, viewAsRoute } from "./viewAsLink";
import { routeSystemPath } from "./marketLinks";

const CODE = "aB3_-xyz";

describe("a View as user link", () => {
  it.each([
    [`https://www.bhavano.com/impersonate#app=1&market=us&code=${CODE}`, "us"],
    [`https://www.bhavano.com/impersonate#app=1&market=in&code=${CODE}`, "in"],
    [`bhavano://impersonate?market=us&code=${CODE}`, "us"],
    [`bhavano:///impersonate?code=${CODE}&market=in`, "in"],
    // The website's own handoff link, opened on a phone with the app.
    [`https://www.bhavano.com/impersonate#code=${CODE}`, "in"],
    [`https://www.bhavano.com/us/impersonate#code=${CODE}`, "us"],
    [`https://www.bhavano.com/impersonate#code=${CODE}&market=fr`, "in"],
  ])("%s is for %s", (url, market) => {
    expect(parseViewAsLink(url)).toEqual({ code: CODE, market });
  });

  it.each([
    "https://www.bhavano.com/impersonate",
    "https://www.bhavano.com/impersonate#code=",
    `https://www.bhavano.com/impersonate-me#code=${CODE}`,
    `https://example.com/impersonate#code=${CODE}`,
    `https://www.bhavano.com/help#code=${CODE}`,
    `bhavano://listing/impersonate?code=${CODE}`,
    "/",
  ])("%s is not one", (url) => {
    expect(parseViewAsLink(url)).toBeNull();
  });

  it("opens the confirm screen from either country, never the switch screen", () => {
    const url = `https://www.bhavano.com/impersonate#app=1&market=us&code=${CODE}`;
    const route = viewAsRoute({ code: CODE, market: "us" });
    expect(route).toBe(`/impersonate?market=us&code=${CODE}`);
    expect(routeSystemPath(url, "in")).toBe(route);
    expect(routeSystemPath(url, "us")).toBe(route);
  });
});
