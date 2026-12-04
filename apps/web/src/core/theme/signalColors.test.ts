import { describe, expect, it } from "vitest";
import { signalLineColor, signalLineToken } from "./signalColors.ts";

describe("signalLineColor", () => {
  it("resolves each quality to the Android app's status colour", () => {
    expect(signalLineColor("good", "dark")).toBe("#3fb86d");
    expect(signalLineColor("fair", "light")).toBe("#e8a33e");
    expect(signalLineColor("bad", "dark")).toBe("#e07000");
    expect(signalLineColor("bad", "light")).toBe("#ff8800");
    expect(signalLineColor("none", "dark")).toBe("#e05252");
  });

  it("draws every quality in a distinct colour", () => {
    expect(new Set(Object.values(signalLineToken)).size).toBe(4);
  });
});
