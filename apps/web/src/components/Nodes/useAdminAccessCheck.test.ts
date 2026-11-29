import { act, renderHook } from "@testing-library/react";
import { Result } from "better-result";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAdminAccessCheck } from "./useAdminAccessCheck.ts";

const NODE = 0x0c40;

const env = vi.hoisted(() => ({
  sendAdmin: vi.fn(),
  setAdminAccess: vi.fn(),
  toast: vi.fn(),
  localKey: new Uint8Array([1, 2, 3]),
}));

vi.mock("@core/kmp/hooks", () => ({
  useActiveClient: () => ({ sendAdmin: env.sendAdmin }),
}));

vi.mock("@core/hooks/useToast.ts", () => ({
  useToast: () => ({ toast: env.toast }),
}));

vi.mock("@core/stores", () => ({
  useLocalDevice: () => ({
    config: { security: { publicKey: env.localKey } },
    setAdminAccess: env.setAdminAccess,
  }),
}));

/** A send the test answers when it's ready. */
const pendingSend = () => {
  let answer!: () => void;
  env.sendAdmin.mockImplementation(
    () =>
      new Promise((resolve) => {
        answer = () => resolve(Result.ok({}));
      }),
  );
  return { answer: () => answer() };
};

beforeEach(() => {
  vi.clearAllMocks();
  env.localKey = new Uint8Array([1, 2, 3]);
});

describe("useAdminAccessCheck", () => {
  it("keeps a check running past the view that started it", async () => {
    const send = pendingSend();
    const menu = renderHook(() => useAdminAccessCheck(vi.fn()));
    act(() => menu.result.current.check(NODE, "IB North"));
    menu.unmount();

    // Reopened: still running, and not asked a second time.
    const reopened = renderHook(() => useAdminAccessCheck(vi.fn()));
    expect(reopened.result.current.isChecking(NODE)).toBe(true);
    act(() => reopened.result.current.check(NODE, "IB North"));
    expect(env.sendAdmin).toHaveBeenCalledOnce();

    await act(async () => send.answer());
    expect(reopened.result.current.isChecking(NODE)).toBe(false);
    expect(env.setAdminAccess).toHaveBeenCalledWith(NODE, true, "AQID");
  });

  it("asks once for a double click", async () => {
    const send = pendingSend();
    const { result } = renderHook(() => useAdminAccessCheck(vi.fn()));
    act(() => {
      result.current.check(NODE, "IB North");
      result.current.check(NODE, "IB North");
    });
    expect(env.sendAdmin).toHaveBeenCalledOnce();
    await act(async () => send.answer());
  });

  it("stops checking even when remembering the answer throws", async () => {
    const send = pendingSend();
    env.setAdminAccess.mockImplementation(() => {
      throw new Error("store");
    });
    const { result } = renderHook(() => useAdminAccessCheck(vi.fn()));
    act(() => result.current.check(NODE, "IB North"));
    await act(async () => send.answer());
    expect(result.current.isChecking(NODE)).toBe(false);
    expect(env.toast).toHaveBeenCalledOnce();
  });

  it("keeps one radio's check from showing on another", async () => {
    const send = pendingSend();
    const { result, rerender } = renderHook(() => useAdminAccessCheck(vi.fn()));
    act(() => result.current.check(NODE, "IB North"));

    env.localKey = new Uint8Array([4, 5, 6]);
    rerender();
    expect(result.current.isChecking(NODE)).toBe(false);
    await act(async () => send.answer());
  });
});
