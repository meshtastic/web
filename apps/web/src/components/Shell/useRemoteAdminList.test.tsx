import { base64Encode } from "@bufbuild/protobuf/wire";
import type { AdminAccessRefusal } from "@components/Nodes/useAdminAccessCheck.ts";
import type { NodeInfoWithStatus } from "@core/hooks/useNodesAsProto.ts";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useRemoteAdminList } from "./useRemoteAdminList.tsx";

const LOCAL_KEY = new Uint8Array(32).fill(7);
const GARAGE = 0x2222;
const KITCHEN = 0x3333;

const env = vi.hoisted(() => ({
  navigate: vi.fn(),
  toast: vi.fn(),
  check: vi.fn(),
  checking: new Set<number>(),
  onRefused: undefined as
    | ((refusal: { name: string; localPublicKey: string }) => void)
    | undefined,
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => env.navigate,
}));

vi.mock("@core/hooks/useToast.ts", () => ({
  useToast: () => ({ toast: env.toast }),
}));

vi.mock("@components/Nodes/useAdminAccessCheck.ts", () => ({
  useAdminAccessCheck: (onRefused: (refusal: AdminAccessRefusal) => void) => {
    env.onRefused = onRefused;
    return {
      check: env.check,
      isChecking: (nodeNum: number) => env.checking.has(nodeNum),
    };
  },
}));

vi.mock("@core/stores", () => ({
  useLocalDevice: () => ({
    config: { security: { publicKey: LOCAL_KEY } },
    adminAccessNodes: [GARAGE],
    adminAccessKey: base64Encode(LOCAL_KEY),
  }),
}));

const DIRECT_RADIOS = [0x1111, KITCHEN];
const NODES = [
  { num: GARAGE, user: { longName: "Garage", publicKey: new Uint8Array([1]) } },
  {
    num: KITCHEN,
    user: { longName: "Kitchen", publicKey: new Uint8Array([2]) },
  },
] as unknown as readonly NodeInfoWithStatus[];

const renderList = () =>
  renderHook(() =>
    useRemoteAdminList({
      nodes: NODES,
      directRadios: DIRECT_RADIOS,
      myNodeNum: 0x1111,
      managingNodeNum: undefined,
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  env.checking = new Set();
});

describe("useRemoteAdminList", () => {
  it("lists confirmed nodes and direct radios worth checking", () => {
    env.checking = new Set([KITCHEN]);
    const { result } = renderList();
    expect(
      result.current.items.map(({ name, access, checking }) => ({
        name,
        access,
        checking,
      })),
    ).toEqual([
      { name: "Garage", access: "confirmed", checking: false },
      { name: "Kitchen", access: "unchecked", checking: true },
    ]);
  });

  it("opens a confirmed node's settings", () => {
    const { result } = renderList();
    act(() => result.current.manage(GARAGE));
    expect(env.navigate).toHaveBeenCalledWith({
      to: "/settings",
      search: { node: GARAGE },
    });
  });

  it("checks only unchecked nodes, by name", () => {
    const { result } = renderList();
    act(() => result.current.checkAccess(GARAGE));
    act(() => result.current.checkAccess(0xabcd));
    expect(env.check).not.toHaveBeenCalled();

    act(() => result.current.checkAccess(KITCHEN));
    expect(env.check).toHaveBeenCalledWith(KITCHEN, "Kitchen");
  });

  it("explains a refusal in a toast, with the key to add", () => {
    renderList();
    act(() => env.onRefused?.({ name: "Kitchen", localPublicKey: "a2V5" }));
    expect(env.toast).toHaveBeenCalledWith({
      title: expect.stringContaining("Kitchen"),
      description: "a2V5",
      action: expect.anything(),
    });
  });
});
