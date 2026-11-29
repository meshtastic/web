import { act, renderHook } from "@testing-library/react";
import { Result } from "better-result";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAdminAccessCheck } from "./useAdminAccessCheck.ts";

const NODE = 0x0c40;

const env = vi.hoisted(() => ({
  sendAdmin: vi.fn(),
  setAdminAccess: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@core/kmp/hooks", () => ({
  useActiveClient: () => ({ sendAdmin: env.sendAdmin }),
}));

vi.mock("@core/hooks/useToast.ts", () => ({
  useToast: () => ({ toast: env.toast }),
}));

vi.mock("@core/stores", () => ({
  useLocalDevice: () => ({
    config: { security: { publicKey: new Uint8Array([1, 2, 3]) } },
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
});
