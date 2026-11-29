import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createNamedLogger,
  type Logger,
  resetLoggerFactory,
  setLoggerFactory,
} from "./logger.ts";

function recordingLogger(): Logger {
  return {
    trace: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
}

afterEach(() => {
  resetLoggerFactory();
});

describe("createNamedLogger", () => {
  it("is silent until a factory is set", () => {
    expect(() => createNamedLogger("session").warn("dropped")).not.toThrow();
  });

  it("forwards to the factory set after it was created", () => {
    const log = createNamedLogger("session");
    const target = recordingLogger();
    const factory = vi.fn(() => target);
    setLoggerFactory(factory);

    log.warn("undecodable packet", { portnum: 1 });
    log.info("connected");

    expect(factory).toHaveBeenCalledTimes(1);
    expect(factory).toHaveBeenCalledWith("session");
    expect(target.warn).toHaveBeenCalledWith("undecodable packet", {
      portnum: 1,
    });
    expect(target.info).toHaveBeenCalledWith("connected");
  });

  it("builds a fresh logger when the factory changes", () => {
    const log = createNamedLogger("sdk");
    const first = recordingLogger();
    const second = recordingLogger();
    setLoggerFactory(() => first);
    log.debug("one");
    setLoggerFactory(() => second);
    log.debug("two");

    expect(first.debug).toHaveBeenCalledWith("one");
    expect(second.debug).toHaveBeenCalledWith("two");
    expect(first.debug).not.toHaveBeenCalledWith("two");
  });
});
