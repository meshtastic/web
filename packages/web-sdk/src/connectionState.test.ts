import { describe, expect, it } from "vitest";
import {
  connectErrorKind,
  reconnectAttempt,
  toConnectionStatus,
} from "./connectionState.ts";
import { state } from "./testing/fakeClient.ts";

describe("toConnectionStatus", () => {
  it("maps every SDK state onto a saved-connection status", () => {
    expect(toConnectionStatus(state("disconnected"))).toBe("disconnected");
    expect(toConnectionStatus(state("connecting", { attempt: 1 }))).toBe(
      "connecting",
    );
    expect(toConnectionStatus(state("configuring", { phase: "Stage2" }))).toBe(
      "configuring",
    );
    expect(toConnectionStatus(state("connected"))).toBe("configured");
    expect(toConnectionStatus(state("reconnecting", { attempt: 3 }))).toBe(
      "connecting",
    );
  });
});

describe("reconnectAttempt", () => {
  it("exposes attempt n of maxAttempts only while reconnecting", () => {
    expect(
      reconnectAttempt(state("reconnecting", { attempt: 4, maxAttempts: 10 })),
    ).toEqual({ attempt: 4, maxAttempts: 10 });
    expect(reconnectAttempt(state("connecting", { attempt: 1 }))).toBe(
      undefined,
    );
  });
});

function named(name: string): Error {
  const error = new Error(name);
  error.name = name;
  return error;
}

describe("connectErrorKind", () => {
  it("reads the SDK's exception kind from the error name", () => {
    expect(connectErrorKind(named("lna-denied"))).toBe("lna-denied");
    expect(connectErrorKind(named("serial-busy"))).toBe("serial-busy");
  });

  it("classifies anything else as a transport error", () => {
    expect(connectErrorKind(new Error("boom"))).toBe("transport");
    expect(connectErrorKind(named("SomethingElse"))).toBe("transport");
    expect(connectErrorKind("oops")).toBe("transport");
  });
});
