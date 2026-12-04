import { describe, expect, it } from "vitest";
import { hasPos } from "./geo.ts";

describe("hasPos", () => {
  it("accepts an ordinary position", () => {
    expect(hasPos({ latitudeI: -62_000_000, longitudeI: 1_067_000_000 })).toBe(
      true,
    );
  });

  it("accepts the exact WGS84 limits", () => {
    expect(hasPos({ latitudeI: 900_000_000, longitudeI: 1_800_000_000 })).toBe(
      true,
    );
    expect(
      hasPos({ latitudeI: -900_000_000, longitudeI: -1_800_000_000 }),
    ).toBe(true);
  });

  it("rejects missing coordinates and the 0,0 placeholder", () => {
    expect(hasPos(undefined)).toBe(false);
    expect(hasPos({ latitudeI: 10 })).toBe(false);
    expect(hasPos({ latitudeI: 0, longitudeI: 0 })).toBe(false);
  });

  it("rejects out-of-range coordinates that would crash MapLibre", () => {
    expect(hasPos({ latitudeI: 900_000_001, longitudeI: 0 })).toBe(false);
    expect(hasPos({ latitudeI: -1_500_000_000, longitudeI: 10 })).toBe(false);
    expect(hasPos({ latitudeI: 10, longitudeI: 1_800_000_001 })).toBe(false);
  });

  it("rejects non-finite coordinates", () => {
    expect(hasPos({ latitudeI: Number.NaN, longitudeI: 10 })).toBe(false);
  });
});
