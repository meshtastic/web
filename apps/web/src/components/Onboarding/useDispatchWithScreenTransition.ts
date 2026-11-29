import {
  isSameScreen,
  type WizardEvent,
  type WizardState,
  wizardReducer,
} from "@core/onboarding/wizard.ts";
import { updateWithViewTransition } from "@core/utils/viewTransition.ts";
import { useCallback, useLayoutEffect, useRef } from "react";

/**
 * Wraps the wizard's dispatch so an event that moves to another screen runs
 * in a view transition: the card (`onboarding-card` in index.css) animates
 * to the new step's height. Edits within a screen, like typing an address
 * or picking a choice, apply at once. The returned dispatch is stable.
 *
 * The browser runs a transition's update a frame later, so events that
 * arrive meanwhile wait for it and run in order. Otherwise a picker that
 * fails right after Connect would report the failure before the wizard
 * reached the pairing step, which ignores it.
 */
export function useDispatchWithScreenTransition(
  state: WizardState,
  dispatch: (event: WizardEvent) => void,
): (event: WizardEvent) => void {
  const latestState = useRef(state);
  useLayoutEffect(() => {
    latestState.current = state;
  });
  // The pending transition's update, and any events queued behind it.
  const pending = useRef<Promise<void>>(undefined);

  return useCallback(
    (event: WizardEvent) => {
      const dispatchInOrder = (): Promise<void> | undefined => {
        const current = latestState.current;
        if (isSameScreen(current.step, wizardReducer(current, event).step)) {
          dispatch(event);
          return undefined;
        }
        return updateWithViewTransition(() => dispatch(event));
      };
      const queued = pending.current
        ? pending.current.then(dispatchInOrder)
        : dispatchInOrder();
      if (!queued) return;
      pending.current = queued;
      void queued.finally(() => {
        if (pending.current === queued) pending.current = undefined;
      });
    },
    [dispatch],
  );
}
