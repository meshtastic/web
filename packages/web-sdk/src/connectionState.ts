import type { ConnectionStateJs } from "@meshtastic/sdk-kmp";

/**
 * How a connect failure is classified. The facade sets `error.name` to one
 * of the SDK's exception kinds; everything else is a plain transport error.
 */
export type ConnectErrorKind =
  | "lna-denied"
  | "lna-prompt"
  | "handshake-timeout"
  | "firmware-too-old"
  | "serial-busy"
  | "protocol"
  | "transport";

const ERROR_KINDS: ReadonlySet<string> = new Set<ConnectErrorKind>([
  "lna-denied",
  "lna-prompt",
  "handshake-timeout",
  "firmware-too-old",
  "serial-busy",
  "protocol",
  "transport",
]);

function isConnectErrorKind(name: string): name is ConnectErrorKind {
  return ERROR_KINDS.has(name);
}

export function connectErrorKind(error: unknown): ConnectErrorKind {
  if (error instanceof Error && isConnectErrorKind(error.name)) {
    return error.name;
  }
  return "transport";
}

/** Where a session's link stands, as a connection list shows it. */
export type SessionConnectionStatus =
  | "connecting"
  | "configuring"
  | "configured"
  | "disconnected";

/**
 * Collapses the SDK's connection state into a status to show. `configuring`
 * is the SDK handshake and `connected` means it finished, which is reported
 * as `configured`. A `sleeping` radio is one the SDK keeps reconnecting to
 * while it sleeps.
 */
export function toConnectionStatus(
  state: ConnectionStateJs,
): SessionConnectionStatus {
  switch (state.kind) {
    case "connecting":
    case "reconnecting":
    case "sleeping":
      return "connecting";
    case "configuring":
      return "configuring";
    case "connected":
      return "configured";
    default:
      return "disconnected";
  }
}

/** The reconnect attempt the SDK is on, as `attempt/maxAttempts`, if any. */
export function reconnectAttempt(
  state: ConnectionStateJs,
): { attempt: number; maxAttempts: number } | undefined {
  if (state.kind !== "reconnecting") {
    return undefined;
  }
  return { attempt: state.attempt, maxAttempts: state.maxAttempts };
}
