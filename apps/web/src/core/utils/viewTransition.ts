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
 */
export function updateWithViewTransition(
  update: () => void,
  doc: Partial<ViewTransitionDocument> | undefined = globalThis.document,
  reducedMotion: boolean = prefersReducedMotion(),
): void {
  if (!doc?.startViewTransition || reducedMotion) {
    update();
    return;
  }
  doc.startViewTransition(() => flushSync(update));
}
