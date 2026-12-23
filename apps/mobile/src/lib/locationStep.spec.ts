import { closeEnoughToSet, readPastedLocation, regionAt, zoomOf } from "./locationStep";

describe("readPastedLocation", () => {
  it("uses coordinates and full links at once", () => {
    expect(readPastedLocation("12.971600, 77.594600")).toEqual({ point: { lat: 12.9716, lng: 77.5946 } });
    expect(readPastedLocation("Plot: https://maps.google.com/?q=12.971600,77.594600 call me")).toEqual({ point: { lat: 12.9716, lng: 77.5946 } });
  });

  it("leaves short links to the server", () => {
    expect(readPastedLocation("Here it is https://maps.app.goo.gl/AbC123")).toEqual({ link: "https://maps.app.goo.gl/AbC123" });
  });

  it("leaves an address alone", () => {
    for (const text of ["", "12 MG Road, Bengaluru", "560001", "https://example.com/maps"]) expect(readPastedLocation(text)).toBeNull();
  });
});

describe("map zoom", () => {
  it.each([5, 14, 17])("reads back the zoom %s it was given", (zoom) => {
    expect(zoomOf(regionAt({ lat: 12.97, lng: 77.59 }, zoom, 390).longitudeDelta, 390)).toBeCloseTo(zoom);
  });

  it("does not let a whole town be set", () => {
    const at = (zoom: number) => closeEnoughToSet(regionAt({ lat: 12.97, lng: 77.59 }, zoom, 390).longitudeDelta, 390);
    expect(at(12)).toBe(false);
    expect(at(14)).toBe(true);
  });
});
