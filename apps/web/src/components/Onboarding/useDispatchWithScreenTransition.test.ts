import { transportSupport } from "@core/onboarding/capabilities.ts";
import { initWizard, wizardReducer } from "@core/onboarding/wizard.ts";
import { act, renderHook } from "@testing-library/react";
import { useReducer } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useDispatchWithScreenTransition } from "./useDispatchWithScreenTransition.ts";

const support = transportSupport({ bluetooth: true, serial: true });

/** A browser that runs each transition's update only when told to. */
const deferredTransitions = () => {
  const updates: Array<() => void> = [];
  Object.defineProperty(document, "startViewTransition", {
    configurable: true,
    value: (update: () => void) => {
      let done!: () => void;
      const updateCallbackDone = new Promise<void>((resolve) => {
        done = resolve;
      });
      updates.push(() => {
        update();
        done();
      });
      return { updateCallbackDone } as ViewTransition;
    },
  });
  return {
    runNext: async () => {
      await act(async () => {
        updates.shift()?.();
      });
    },
  };
};

const renderWizard = () =>
  renderHook(() => {
    const [state, dispatchNow] = useReducer(wizardReducer, undefined, () => ({
      ...initWizard({ support }),
      step: { name: "connect" } as const,
    }));
    return {
      state,
      dispatch: useDispatchWithScreenTransition(state, dispatchNow),
    };
  });

afterEach(() => {
  Reflect.deleteProperty(document, "startViewTransition");
});

describe("useDispatchWithScreenTransition", () => {
  it("applies an edit within a screen at once", () => {
    deferredTransitions();
    const { result } = renderWizard();
    act(() => {
      result.current.dispatch({ type: "setHttpAddress", value: "radio.lan" });
    });
    expect(result.current.state.httpAddress).toBe("radio.lan");
  });

  it("reports a picker failure that arrives before the transition runs", async () => {
    const browser = deferredTransitions();
    const { result } = renderWizard();
    act(() => {
      result.current.dispatch({ type: "connectRequested" });
      // The picker rejects before the browser runs the update above.
      result.current.dispatch({ type: "connectFailed", detail: "No adapter" });
    });
    expect(result.current.state.step).toEqual({ name: "connect" });

    await browser.runNext();
    await browser.runNext();
    expect(result.current.state.step).toEqual({
      name: "pairingError",
      detail: "No adapter",
      inUse: undefined,
    });
  });
});
