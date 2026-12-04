import {
  isRestartingFromSave,
  nextSaveProgress,
  RECONNECT_WAIT_MS,
  RESTART_WAIT_MS,
  SAVED_SHOWN_MS,
  type SaveLink,
  type SaveProgress,
  type SaveProgressEvent,
  setRestartingFromSave,
  IDLE_SAVE,
} from "@core/settings/saveProgress.ts";
import { useEffect, useReducer } from "react";

/**
 * A save's progress on the settings page, moved on by `link` and by the
 * waits each stage allows. While it shows the radio restarting, the app's
 * reconnecting overlay stands aside; leaving the page hands back to it.
 */
export function useSaveProgress(
  link: SaveLink,
): [SaveProgress, (event: SaveProgressEvent) => void] {
  const [progress, dispatch] = useReducer(nextSaveProgress, IDLE_SAVE);
  const { stage } = progress;

  useEffect(() => {
    dispatch({ type: "link", link });
  }, [link]);

  useEffect(() => {
    const wait =
      stage === "restarting"
        ? { ms: RESTART_WAIT_MS, event: { type: "restartNotSeen" } as const }
        : stage === "reconnecting"
          ? {
              ms: RECONNECT_WAIT_MS,
              event: { type: "reconnectTimedOut" } as const,
            }
          : stage === "saved"
            ? { ms: SAVED_SHOWN_MS, event: { type: "dismiss" } as const }
            : undefined;
    if (!wait) return;
    const timer = setTimeout(() => dispatch(wait.event), wait.ms);
    return () => clearTimeout(timer);
  }, [stage]);

  const restarting = isRestartingFromSave(progress);
  useEffect(() => {
    setRestartingFromSave(restarting);
    return () => setRestartingFromSave(false);
  }, [restarting]);

  return [progress, dispatch];
}
