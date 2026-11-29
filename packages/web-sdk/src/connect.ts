import type { ConnectionStateJs, MeshtasticClient } from "@meshtastic/sdk-kmp";
import { Result } from "better-result";
import type { ChannelsClient } from "./channels.ts";
import type { ChatClient } from "./chat.ts";
import {
  createBluetoothClient,
  createHttpClient,
  createSerialClient,
  type SdkStorage,
} from "./client.ts";
import type { ConfigEditor } from "./configEditor.ts";
import { editorFor } from "./configEditorIo.ts";
import { type ConnectErrorKind, connectErrorKind } from "./connectionState.ts";
import type { DeviceClient } from "./device.ts";
import { createNamedLogger } from "./logger.ts";
import type { NodesClient } from "./nodes.ts";
import { MeshSession, type SessionOptions } from "./session.ts";

const log = createNamedLogger("connect");

/** How long `connect` waits for the handshake unless told otherwise. */
export const DEFAULT_CONNECT_TIMEOUT_MS = 60_000;

/** Why `connect` failed: one of the SDK's kinds, or the caller's abort. */
export type ConnectFailureKind = ConnectErrorKind | "aborted";

export class ConnectError extends Error {
  constructor(
    readonly kind: ConnectFailureKind,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "ConnectError";
  }
}

/** Options for waiting on a client's handshake. */
export interface HandshakeOptions {
  /** Repositories and retention for the session; all in memory by default. */
  session?: SessionOptions;
  /** Gives up after this long. Defaults to {@link DEFAULT_CONNECT_TIMEOUT_MS}. */
  timeoutMs?: number;
  /** Aborting stops the connect and releases the radio. */
  signal?: AbortSignal;
}

interface TransportOptions extends HandshakeOptions {
  /** Where the Kotlin SDK keeps its node DB; in memory by default. */
  storage?: SdkStorage;
}

export interface HttpConnectOptions extends TransportOptions {
  transport: "http";
  /** The radio's host name or IP address, without a scheme. */
  address: string;
  /** Use `https://`. The radio's certificate is self-signed. */
  tls?: boolean;
  /**
   * Lets the browser ask for Local Network Access. Defaults to true, since
   * `connect` normally runs from a click.
   */
  allowLocalNetworkPrompt?: boolean;
}

export interface SerialConnectOptions extends TransportOptions {
  transport: "serial";
  /** From `navigator.serial.requestPort()` (or `requestSerialPort`) in a click handler. */
  port: SerialPort;
}

export interface BluetoothConnectOptions extends TransportOptions {
  transport: "bluetooth";
  /** From `navigator.bluetooth.requestDevice()` (or `requestBluetoothDevice`) in a click handler. */
  device: BluetoothDevice;
}

export type ConnectOptions =
  | HttpConnectOptions
  | SerialConnectOptions
  | BluetoothConnectOptions;

/** A radio that finished its handshake, and the session reading it. */
export interface MeshConnection {
  readonly session: MeshSession;
  readonly device: DeviceClient;
  readonly nodes: NodesClient;
  readonly channels: ChannelsClient;
  readonly chat: ChatClient;
  readonly config: MeshSession["config"];
  /** The radio's settings, as the handshake delivered them. */
  readonly configEditor: ConfigEditor;
  /** Closes the link and stops the session; later calls do nothing more. */
  disconnect(): Promise<void>;
}

type ConnectResult = Result<MeshConnection, ConnectError>;

/**
 * Opens a radio and resolves once it has finished its config handshake, so
 * nodes, channels and config are loaded when the result arrives.
 */
export async function connect(options: ConnectOptions): Promise<ConnectResult> {
  if (options.signal?.aborted) return Result.err(abortedError());
  let client: MeshtasticClient;
  try {
    client = await createClientForTransport(options);
  } catch (cause) {
    return Result.err(errorFromThrown(cause));
  }
  return connectClient(client, options);
}

function createClientForTransport(
  options: ConnectOptions,
): Promise<MeshtasticClient> {
  switch (options.transport) {
    case "http":
      return createHttpClient(
        httpUrl(options.address, options.tls ?? false),
        options.allowLocalNetworkPrompt ?? true,
        options.storage,
      );
    case "serial":
      return createSerialClient({ port: options.port }, options.storage);
    case "bluetooth":
      return createBluetoothClient({ device: options.device }, options.storage);
  }
}

function httpUrl(address: string, tls: boolean): string {
  const host = address.trim().replace(/\/+$/, "");
  return `${tls ? "https" : "http"}://${host}`;
}

/**
 * Wraps a client in a session and connects it, resolving once the handshake
 * finishes. On failure the radio is released and the session closed.
 */
export async function connectClient(
  client: MeshtasticClient,
  options: HandshakeOptions = {},
): Promise<ConnectResult> {
  if (options.signal?.aborted) return Result.err(abortedError());
  const session = new MeshSession(client, options.session);
  // Created before connecting so it sees the config the handshake sends.
  const configEditor = editorFor(session);
  const handshake = await waitForHandshake(session, options);
  if (Result.isError(handshake)) {
    await closeSession(session).catch((e: unknown) =>
      log.warn("Releasing the radio after a failed connect failed", e),
    );
    return Result.err(handshake.error);
  }
  return Result.ok(meshConnection(session, configEditor));
}

/**
 * Connects the session's client and settles on the first of: the handshake
 * finishing, the SDK reporting a failure, the timeout, or the abort.
 */
function waitForHandshake(
  session: MeshSession,
  options: HandshakeOptions,
): Promise<Result<void, ConnectError>> {
  return new Promise((resolve) => {
    const cleanups: Array<() => void> = [];
    let settled = false;
    const settle = (result: Result<void, ConnectError>): void => {
      if (settled) return;
      settled = true;
      for (const cleanup of cleanups.splice(0)) cleanup();
      resolve(result);
    };
    const fail = (error: ConnectError): void => settle(Result.err(error));
    const succeedIfConfigured = (): void => {
      if (session.device.isConfigured.peek()) settle(Result.ok(undefined));
    };

    cleanups.push(
      session.device.isConfigured.subscribe(succeedIfConfigured),
      watchForHandshakeFailure(session, fail),
      startTimeout(options.timeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS, fail),
      watchForAbort(options.signal, fail),
    );

    // The SDK may finish inside connect() itself, before any change fires.
    session.kmp
      .connect()
      .then(succeedIfConfigured, (cause: unknown) =>
        fail(errorFromThrown(cause)),
      );
  });
}

/**
 * A `failed` state, or a drop the caller didn't ask for (a requested
 * disconnect passes through `disconnecting` first).
 */
function watchForHandshakeFailure(
  session: MeshSession,
  fail: (error: ConnectError) => void,
): () => void {
  let disconnectRequested = false;
  return session.events.onConnectionState.subscribe((state) => {
    if (state.kind === "disconnecting") {
      disconnectRequested = true;
      return;
    }
    if (state.kind === "failed") {
      fail(errorFromState(state));
      return;
    }
    if (state.kind === "disconnected" && !disconnectRequested) {
      fail(
        new ConnectError(
          "transport",
          "The radio disconnected before the handshake finished",
        ),
      );
    }
  });
}

function startTimeout(
  timeoutMs: number,
  fail: (error: ConnectError) => void,
): () => void {
  const timer = setTimeout(
    () =>
      fail(
        new ConnectError(
          "handshake-timeout",
          `The handshake did not finish within ${timeoutMs} ms`,
        ),
      ),
    timeoutMs,
  );
  return () => clearTimeout(timer);
}

function watchForAbort(
  signal: AbortSignal | undefined,
  fail: (error: ConnectError) => void,
): () => void {
  if (!signal) return () => {};
  const onAbort = (): void => fail(abortedError(signal.reason));
  signal.addEventListener("abort", onAbort, { once: true });
  return () => signal.removeEventListener("abort", onAbort);
}

function abortedError(cause?: unknown): ConnectError {
  return new ConnectError("aborted", "The connect was aborted", { cause });
}

function errorFromThrown(cause: unknown): ConnectError {
  const message = cause instanceof Error ? cause.message : String(cause);
  return new ConnectError(connectErrorKind(cause), message, { cause });
}

/** Classifies a `failed` state the way `connectErrorKind` does a thrown error. */
function errorFromState(state: ConnectionStateJs): ConnectError {
  const reported = new Error(state.error ?? "The handshake failed");
  reported.name = state.errorKind ?? "";
  return new ConnectError(connectErrorKind(reported), reported.message, {
    cause: state,
  });
}

async function closeSession(session: MeshSession): Promise<void> {
  try {
    await session.disconnect();
  } finally {
    session.close();
  }
}

function meshConnection(
  session: MeshSession,
  configEditor: ConfigEditor,
): MeshConnection {
  let disconnecting: Promise<void> | undefined;
  return {
    session,
    device: session.device,
    nodes: session.nodes,
    channels: session.channels,
    chat: session.chat,
    config: session.config,
    configEditor,
    disconnect: () => {
      disconnecting ??= closeSession(session);
      return disconnecting;
    },
  };
}
