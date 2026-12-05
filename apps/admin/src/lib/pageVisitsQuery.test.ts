import { describe, expect, it } from "vitest";
import { pageVisitsExportHref, pageVisitsFilters } from "./pageVisitsQuery";

describe("pageVisitsFilters", () => {
  it("defaults traffic and ignores an unknown highlight", () => {
    const f = pageVisitsFilters({ highlight: "nonsense", from: "2026-12-01", to: "2026-12-05" });
    expect(f.traffic).toBe("humans");
    expect(f.highlight).toBeUndefined();
    expect(f.from).toContain("2026-12-01");
    expect(f.to).toContain("2026-12-05");
  });

  it("keeps a known highlight and the group mode", () => {
    const f = pageVisitsFilters({ highlight: "purchased_here", group: "user" });
    expect(f.highlight).toBe("purchased_here");
    expect(f.groupBy).toBe("user");
  });
});

describe("pageVisitsExportHref", () => {
  it("carries the filters and drops paging, columns and grouping", () => {
    const href = pageVisitsExportHref({ source: "google", page: "3", cols: "time,ip", group: "user", limit: "100", sort: "pages_desc" });
    const params = new URL(href, "http://x").searchParams;
    expect(new URL(href, "http://x").pathname).toBe("/page-visits/export");
    expect(params.get("source")).toBe("google");
    expect(params.get("sort")).toBe("pages_desc");
    for (const gone of ["page", "cols", "group", "limit"]) expect(params.get(gone)).toBeNull();
  });
});
