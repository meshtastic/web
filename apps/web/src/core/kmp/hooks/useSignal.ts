import type { ReadonlySignal } from "@meshtastic/web-sdk";
import { useSyncExternalStore } from "react";

/** Subscribes a component to a signal and returns its current value. */
export function useSignal<T>(sig: ReadonlySignal<T>): T {
  return useSyncExternalStore(
    sig.subscribe,
    () => sig.value,
    () => sig.peek(),
  );
}
