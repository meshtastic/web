import { describe, expect, it } from "vitest";
import {
  formatNodeId,
  initialsFor,
  nodeDisplayName,
  nodeIdSuffix,
} from "./nodeIdentity.ts";

const NUM = 0x71275a97;

describe("node ids", () => {
  it("formats the canonical id", () => {
    expect(formatNodeId(NUM)).toBe("!71275a97");
    expect(formatNodeId(0xab)).toBe("!000000ab");
  });

  it("takes the last four hex digits", () => {
    expect(nodeIdSuffix(NUM)).toBe("5A97");
    expect(nodeIdSuffix(0xab)).toBe("00AB");
  });

  it("treats numbers above 2^31 like unsigned", () => {
    expect(formatNodeId(0xfffffffe)).toBe("!fffffffe");
    expect(formatNodeId(-2)).toBe("!fffffffe");
  });
});

describe("initialsFor", () => {
  it("prefers the short name, verbatim", () => {
    expect(initialsFor({ shortName: "EAO1", longName: "Downtown" }, NUM)).toBe(
      "EAO1",
    );
    expect(initialsFor({ shortName: "ab" }, NUM)).toBe("ab");
  });

  it("caps at four characters without splitting emoji", () => {
    expect(initialsFor({ shortName: "👋👋👋👋👋" }, NUM)).toBe("👋👋👋👋");
  });

  it("falls back to long-name initials", () => {
    expect(initialsFor({ longName: "coulls base station" }, NUM)).toBe("CB");
    expect(initialsFor({ shortName: "  ", longName: "Hike" }, NUM)).toBe("H");
  });

  it("falls back to the id suffix", () => {
    expect(initialsFor({}, NUM)).toBe("5A97");
    expect(initialsFor({ shortName: null, longName: null }, NUM)).toBe("5A97");
  });
});

describe("nodeDisplayName", () => {
  const fallback = (suffix: string) => `Meshtastic ${suffix}`;

  it.each([
    [{ longName: "COULLS_BASE", shortName: "0c40" }, "COULLS_BASE"],
    [{ longName: "", shortName: "0c40" }, "0c40"],
    [{ longName: "  ", shortName: null }, "Meshtastic 5A97"],
    [{}, "Meshtastic 5A97"],
  ])("%j → %s", (names, expected) => {
    expect(nodeDisplayName(names, NUM, fallback)).toBe(expected);
  });
});
