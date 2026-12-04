import { toReadonly } from "@core/kmp/signals.ts";
import { signal } from "@preact/signals-core";

/**
 * How far a settings save has got. A save to this radio sends the changes,
 * then the radio restarts to apply them (firmware commits an edit
 * transaction with a reboot 7s later) and the app reconnects and reloads
 * its settings. A save to a remote node stops at sending. Pure.
 */
export type SaveProgress =
  | { readonly stage: "idle" }
  | { readonly stage: "sending" }
  | { readonly stage: "restarting" }
  | { readonly stage: "reconnecting" }
  | { readonly stage: "loading" }
  | { readonly stage: "saved" }
  /** Saved, but the radio hasn't come back. */
  | { readonly stage: "unreachable" };

export type SaveStage = SaveProgress["stage"];

/**
 * The radio link as the save sees it: `up` once configured, `loading`
 * while the handshake streams settings, `down` while dropped or
 * reconnecting, `failed` once the app gave up reconnecting.
 */
export type SaveLink = "up" | "loading" | "down" | "failed";

export type SaveProgressEvent =
  | { readonly type: "send" }
  /** The radio took the changes; `restarts` when it restarts to apply them. */
  | { readonly type: "sent"; readonly restarts: boolean }
  /** The save failed; the page says why. */
  | { readonly type: "notSent" }
  | { readonly type: "link"; readonly link: SaveLink }
  /** No drop came after sending: the radio applied them without one. */
  | { readonly type: "restartNotSeen" }
  | { readonly type: "reconnectTimedOut" }
  | { readonly type: "dismiss" };

export const IDLE_SAVE: SaveProgress = { stage: "idle" };

/** Long enough for firmware's 7s restart delay and the drop to show. */
export const RESTART_WAIT_MS = 15_000;
/** How long reconnecting may take before the save says the radio is away. */
export const RECONNECT_WAIT_MS = 90_000;
/** How long "Saved" stays up. */
export const SAVED_SHOWN_MS = 2_500;

const onLink = (stage: SaveStage, link: SaveLink): SaveProgress | undefined => {
  if (link === "failed") return { stage: "unreachable" };
  switch (stage) {
    case "restarting":
      // Still up: the restart hasn't begun.
      return link === "up"
        ? undefined
        : { stage: link === "down" ? "reconnecting" : "loading" };
    case "reconnecting":
    case "loading":
      return link === "up"
        ? { stage: "saved" }
        : { stage: link === "down" ? "reconnecting" : "loading" };
    default:
      return undefined;
  }
};

export const nextSaveProgress = (
  progress: SaveProgress,
  event: SaveProgressEvent,
): SaveProgress => {
  const { stage } = progress;
  switch (event.type) {
    case "send":
      return { stage: "sending" };
    case "sent":
      return stage === "sending"
        ? { stage: event.restarts ? "restarting" : "saved" }
        : progress;
    case "notSent":
      return stage === "sending" ? IDLE_SAVE : progress;
    case "link": {
      // While sending, a drop is the send failing; `notSent` says so.
      const next = onLink(stage, event.link);
      return next && next.stage !== stage ? next : progress;
    }
    case "restartNotSeen":
      return stage === "restarting" ? { stage: "saved" } : progress;
    case "reconnectTimedOut":
      return stage === "reconnecting" ? { stage: "unreachable" } : progress;
    case "dismiss":
      return stage === "saved" || stage === "unreachable"
        ? IDLE_SAVE
        : progress;
  }
};

/** Steps of a save that restarts the radio, in order. */
export const SAVE_STEPS = [
  "sending",
  "restarting",
  "reconnecting",
  "loading",
] as const satisfies readonly SaveStage[];

/** Whether a save is under way: Save and Reset wait for it. */
export const isSaving = (progress: SaveProgress): boolean =>
  (SAVE_STEPS as readonly SaveStage[]).includes(progress.stage);

/** Whether the radio is restarting from a save, so the save shows it. */
export const isRestartingFromSave = (progress: SaveProgress): boolean =>
  progress.stage === "restarting" ||
  progress.stage === "reconnecting" ||
  progress.stage === "loading";

const restartingFromSaveStore = signal(false);

/**
 * True while the settings page shows a save's restart and reconnect, so
 * the full-screen reconnecting overlay stays out of its way.
 */
export const restartingFromSave = toReadonly(restartingFromSaveStore);

export const setRestartingFromSave = (value: boolean): void => {
  restartingFromSaveStore.value = value;
};
