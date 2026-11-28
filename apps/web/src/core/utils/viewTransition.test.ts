import { describe, expect, it, vi } from "vitest";
import { updateWithViewTransition } from "./viewTransition.ts";

describe("updateWithViewTransition", () => {
  it("runs the update inside a view transition when the browser has one", () => {
    const update = vi.fn();
    const startViewTransition = vi.fn((callback: () => void) => {
      callback();
      return {} as ViewTransition;
    });
    updateWithViewTransition(update, { startViewTransition }, false);
    expect(startViewTransition).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledOnce();
  });

  it("runs the update directly without view transitions", () => {
    const update = vi.fn();
    updateWithViewTransition(update, {}, false);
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
