import { flushSync } from "react-dom";

type ViewTransitionDocument = Pick<Document, "startViewTransition">;

const prefersReducedMotion = (): boolean =>
  globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/**
 * Runs a React state update inside a view transition, so elements with a
 * `view-transition-name` animate from their old size and place to the new.
 * The update is flushed synchronously, because the browser snapshots the new
 * state as soon as the callback returns. Without support, or when the user
 * prefers reduced motion, the update runs as usual.
 *
 * Returns a promise that settles once the update has run, or undefined
 * when it already has. The browser runs it a frame later, so callers that
 * dispatch more updates meanwhile must wait for it to keep their order.
 */
export function updateWithViewTransition(
  update: () => void,
  doc: Partial<ViewTransitionDocument> | undefined = globalThis.document,
  reducedMotion: boolean = prefersReducedMotion(),
): Promise<void> | undefined {
  if (!doc?.startViewTransition || reducedMotion) {
    update();
    return undefined;
  }
  const transition = doc.startViewTransition(() => flushSync(update));
  // Settles even if the update throws, so nothing queued behind it waits
  // forever.
  return transition.updateCallbackDone.catch(() => {});
}
