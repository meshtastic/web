import type {
  Connection,
  ConnectionStatus,
} from "@app/core/stores/deviceStore/types";
import { connectErrorKind } from "@core/kmp/connectionState.ts";
import { t } from "i18next";

export interface ConnectFailure {
  status: ConnectionStatus;
  error: string;
  errorKind: Connection["errorKind"];
}

/**
 * Saved-connection fields for a failed connect. A denied Local Network
 * Access permission is terminal (only the user can lift it); a pending
 * prompt means an automatic connect stopped short of prompting, so the
 * connection just stays disconnected until the user clicks Connect.
 */
export function connectFailure(error: unknown): ConnectFailure {
  const kind = connectErrorKind(error);
  const message = error instanceof Error ? error.message : String(error);
  switch (kind) {
    case "lna-denied":
      return {
        status: "error",
        error: t("connections:errors.localNetworkDenied"),
        errorKind: "lna-denied",
      };
    case "lna-prompt":
      return {
        status: "disconnected",
        error: t("connections:errors.localNetworkPrompt"),
        errorKind: "network",
      };
    case "handshake-timeout":
      return {
        status: "error",
        error: t("connections:errors.handshakeTimeout"),
        errorKind: "interrupted",
      };
    case "firmware-too-old":
      return { status: "error", error: message, errorKind: undefined };
    // Another tab, possibly on another site, or another app holds the port.
    case "serial-busy":
      return {
        status: "error",
        error: t("connections:errors.serialBusy"),
        errorKind: "busy",
      };
    default:
      return { status: "error", error: message, errorKind: "network" };
  }
}
