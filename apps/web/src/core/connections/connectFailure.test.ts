import { describe, expect, it, vi } from "vitest";
import { connectFailure } from "./connectFailure.ts";

vi.mock("i18next", () => ({ t: (key: string) => key }));

function named(name: string, message = name): Error {
  const error = new Error(message);
  error.name = name;
  return error;
}

describe("connectFailure", () => {
  it("treats a denied Local Network Access permission as terminal", () => {
    expect(connectFailure(named("lna-denied"))).toEqual({
      status: "error",
      error: "connections:errors.localNetworkDenied",
      errorKind: "lna-denied",
    });
  });

  it("leaves a connection disconnected when the permission still needs a prompt", () => {
    expect(connectFailure(named("lna-prompt"))).toMatchObject({
      status: "disconnected",
      errorKind: "network",
    });
  });

  it("surfaces handshake timeouts and firmware errors", () => {
    expect(connectFailure(named("handshake-timeout"))).toEqual({
      status: "error",
      error: "connections:errors.handshakeTimeout",
      errorKind: "interrupted",
    });
    expect(
      connectFailure(
        named("firmware-too-old", "Firmware requires newer client"),
      ),
    ).toEqual({
      status: "error",
      error: "Firmware requires newer client",
      errorKind: undefined,
    });
  });

  it("marks a serial port held by another tab or app as busy", () => {
    expect(connectFailure(named("serial-busy"))).toEqual({
      status: "error",
      error: "connections:errors.serialBusy",
      errorKind: "busy",
    });
  });

  it("classifies anything else as a network error with its message", () => {
    expect(connectFailure(new Error("boom"))).toEqual({
      status: "error",
      error: "boom",
      errorKind: "network",
    });
    expect(connectFailure("oops")).toMatchObject({ error: "oops" });
  });
});
