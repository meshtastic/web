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
 */
export function useDispatchWithScreenTransition(
  state: WizardState,
  dispatch: (event: WizardEvent) => void,
): (event: WizardEvent) => void {
  const latestState = useRef(state);
  useLayoutEffect(() => {
    latestState.current = state;
  });
  return useCallback(
    (event: WizardEvent) => {
      const current = latestState.current;
      if (isSameScreen(current.step, wizardReducer(current, event).step)) {
        dispatch(event);
      } else {
        updateWithViewTransition(() => dispatch(event));
      }
    },
    [dispatch],
  );
}
