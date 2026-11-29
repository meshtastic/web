import { useToast } from "@core/hooks/useToast.ts";
import { useActiveClient } from "@core/kmp/hooks";
import { type AdminAccess, checkAdminAccess } from "@core/nodes/adminAccess.ts";
import { useLocalDevice } from "@core/stores";
import { base64Encode } from "@bufbuild/protobuf/wire";
import { Result } from "better-result";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

/** A node that refused this radio's key, for the caller to explain. */
export interface AdminAccessRefusal {
  readonly name: string;
  /** This radio's public key, base64. */
  readonly localPublicKey: string;
}

/** Checks of admin access on any node, as one shared in-flight set. */
export interface AdminAccessCheck {
  readonly isChecking: (nodeNum: number) => boolean;
  /**
   * Asks the node whether it accepts this radio's key and remembers the
   * answer. Success, silence and errors are toasted; a refusal goes to the
   * caller, which knows how to explain it where it is shown.
   */
  readonly check: (nodeNum: number, name: string) => void;
}

/**
 * The admin access check behind the node details action and the device
 * menu. Always runs against the connected radio, even while another node's
 * settings are open.
 */
export function useAdminAccessCheck(
  onRefused: (refusal: AdminAccessRefusal) => void,
): AdminAccessCheck {
  const { t } = useTranslation("nodes");
  const connection = useActiveClient();
  const { toast } = useToast();
  const { config, setAdminAccess } = useLocalDevice();
  const localPublicKey = config.security?.publicKey;
  const inFlight = useSyncExternalStore(
    checksInFlight.subscribe,
    checksInFlight.get,
  );

  const isChecking = useCallback(
    (nodeNum: number) => inFlight.has(nodeNum),
    [inFlight],
  );

  const check = useCallback(
    (nodeNum: number, name: string) => {
      if (!connection) return;
      if (!localPublicKey || localPublicKey.length === 0) return;
      // The shared set, not this render's copy: a double click is one check.
      if (checksInFlight.get().has(nodeNum)) return;

      checksInFlight.set(nodeNum, true);
      const keyText = base64Encode(localPublicKey);
      const report = (outcome: AdminAccess) => {
        switch (outcome) {
          case "authorized":
            toast({ title: t("toast.adminAccessGranted", { name }) });
            return;
          case "unauthorized":
            onRefused({ name, localPublicKey: keyText });
            return;
          case "unreachable":
            toast({ title: t("toast.adminAccessUnreachable", { name }) });
            return;
        }
      };

      void checkAdminAccess(
        {
          sendAdmin: (variant, dest) => connection.sendAdmin(variant, dest),
          setAdminAccess: (num, authorized) =>
            setAdminAccess(num, authorized, keyText),
        },
        nodeNum,
      ).then((result) => {
        checksInFlight.set(nodeNum, false);
        if (Result.isError(result)) {
          toast({ title: t("toast.adminAccessFailed", { name }) });
          return;
        }
        report(result.value);
      });
    },
    [connection, localPublicKey, setAdminAccess, onRefused, toast, t],
  );

  return useMemo(() => ({ isChecking, check }), [isChecking, check]);
}

/**
 * Checks in flight anywhere in the app. Shared, so a check outlives the
 * menu or panel that started it: reopening shows it still running, and the
 * same node isn't asked twice at once.
 */
const checksInFlight = (() => {
  let nodes: ReadonlySet<number> = new Set();
  const listeners = new Set<() => void>();
  return {
    get: (): ReadonlySet<number> => nodes,
    set: (nodeNum: number, present: boolean): void => {
      if (nodes.has(nodeNum) === present) return;
      const next = new Set(nodes);
      if (present) {
        next.add(nodeNum);
      } else {
        next.delete(nodeNum);
      }
      nodes = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
})();
