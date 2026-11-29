/** Where the client's diagnostics go: one method per level, console-style arguments. */
export interface Logger {
  trace(...args: unknown[]): void;
  debug(...args: unknown[]): void;
  info(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
}

/** Builds the logger for one part of the client, such as `session` or `sdk`. */
export type LoggerFactory = (name: string) => Logger;

type LogLevel = keyof Logger;

const ignore = (): void => {};

const silentLogger: Logger = {
  trace: ignore,
  debug: ignore,
  info: ignore,
  warn: ignore,
  error: ignore,
};

const createSilentLogger: LoggerFactory = () => silentLogger;

let loggerFactory: LoggerFactory = createSilentLogger;
const loggers = new Map<string, Logger>();

function resolveLogger(name: string): Logger {
  let logger = loggers.get(name);
  if (!logger) {
    logger = loggerFactory(name);
    loggers.set(name, logger);
  }
  return logger;
}

/**
 * Sends every client log line to loggers `factory` builds, replacing the
 * silent default. Loggers made before the call switch over too.
 */
export function setLoggerFactory(factory: LoggerFactory): void {
  loggerFactory = factory;
  loggers.clear();
}

/** Restores the silent default. */
export function resetLoggerFactory(): void {
  setLoggerFactory(createSilentLogger);
}

/**
 * A named logger that forwards to whichever factory is current when it
 * logs, so module-level loggers follow a later `setLoggerFactory`.
 */
export function createNamedLogger(name: string): Logger {
  const forward =
    (level: LogLevel) =>
    (...args: unknown[]): void => {
      resolveLogger(name)[level](...args);
    };
  return {
    trace: forward("trace"),
    debug: forward("debug"),
    info: forward("info"),
    warn: forward("warn"),
    error: forward("error"),
  };
}
