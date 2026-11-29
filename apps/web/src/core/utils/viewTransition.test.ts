import { describe, expect, it, vi } from "vitest";
import { updateWithViewTransition } from "./viewTransition.ts";

describe("updateWithViewTransition", () => {
  it("runs the update inside a view transition when the browser has one", async () => {
    const update = vi.fn();
    const startViewTransition = vi.fn((callback: () => void) => {
      callback();
      return { updateCallbackDone: Promise.resolve() } as ViewTransition;
    });
    const done = updateWithViewTransition(
      update,
      { startViewTransition },
      false,
    );
    expect(startViewTransition).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledOnce();
    await expect(done).resolves.toBeUndefined();
  });

  it("runs the update directly without view transitions", () => {
    const update = vi.fn();
    expect(updateWithViewTransition(update, {}, false)).toBeUndefined();
    expect(update).toHaveBeenCalledOnce();
  });

  it("runs the update directly when the user prefers reduced motion", () => {
    const update = vi.fn();
    const startViewTransition = vi.fn();
    updateWithViewTransition(update, { startViewTransition }, true);
    expect(startViewTransition).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledOnce();
  });
});
