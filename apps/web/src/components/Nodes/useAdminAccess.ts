import { canCheckAdminAccess } from "@core/nodes/adminAccess.ts";
import type { NodeRow } from "@core/nodes/nodeRow.ts";
import { useLocalDevice } from "@core/stores";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useMemo, useState } from "react";
import {
  type AdminAccessRefusal,
  useAdminAccessCheck,
} from "./useAdminAccessCheck.ts";

export type { AdminAccessRefusal } from "./useAdminAccessCheck.ts";

/** The remote-admin quick action for one node, ready for the panel. */
export interface AdminAccessControl {
  /** The node can be checked at all (see `canCheckAdminAccess`). */
  readonly available: boolean;
  readonly checking: boolean;
  /** It answered an earlier check. */
  readonly authorized: boolean;
  readonly check: () => void;
  /** Opens the node's settings, managed remotely. */
  readonly openRemoteAdmin: () => void;
  readonly refusal?: AdminAccessRefusal;
  readonly dismissRefusal: () => void;
}

/**
 * Checks, on request, whether this radio can manage `node` remotely, and
 * remembers the answer for this radio. Toasts say what happened; a refusal
 * opens an explanation with this radio's key to copy.
 */
export function useAdminAccess(node: NodeRow | undefined): AdminAccessControl {
  const localPublicKey = useLocalDevice().config.security?.publicKey;
  const [refusal, setRefusal] = useState<AdminAccessRefusal | undefined>();
  const { check: checkNode, isChecking } = useAdminAccessCheck(setRefusal);

  const num = node?.num;
  const name = node?.name ?? "";
  const available =
    node !== undefined && canCheckAdminAccess(node, localPublicKey);

  const check = useCallback(() => {
    if (!available || num === undefined) return;
    checkNode(num, name);
  }, [available, num, name, checkNode]);

  const dismissRefusal = useCallback(() => setRefusal(undefined), []);

  const navigate = useNavigate();
  const openRemoteAdmin = useCallback(() => {
    if (num === undefined) return;
    void navigate({ to: "/settings", search: { node: num } });
  }, [navigate, num]);

  const checking = num !== undefined && isChecking(num);
  return useMemo<AdminAccessControl>(
    () => ({
      available,
      checking,
      authorized: node?.hasAdminAccess ?? false,
      check,
      openRemoteAdmin,
      refusal,
      dismissRefusal,
    }),
    [
      available,
      checking,
      node?.hasAdminAccess,
      check,
      openRemoteAdmin,
      refusal,
      dismissRefusal,
    ],
  );
}
