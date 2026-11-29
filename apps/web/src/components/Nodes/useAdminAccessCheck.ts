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
  // Checks are this radio's: keyed by its key, so switching radios mid-check
  // neither shows nor blocks the other radio's check.
  const keyText = useMemo(
    () =>
      localPublicKey && localPublicKey.length > 0
        ? base64Encode(localPublicKey)
        : undefined,
    [localPublicKey],
  );
  const inFlight = useSyncExternalStore(
    checksInFlight.subscribe,
    checksInFlight.get,
  );

  const isChecking = useCallback(
    (nodeNum: number) =>
      keyText !== undefined && inFlight.has(checkKey(keyText, nodeNum)),
    [inFlight, keyText],
  );

  const check = useCallback(
    (nodeNum: number, name: string) => {
      if (!connection) return;
      if (keyText === undefined) return;
      const key = checkKey(keyText, nodeNum);
      // The shared set, not this render's copy: a double click is one check.
      if (checksInFlight.get().has(key)) return;

      checksInFlight.set(key, true);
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
      )
        .then((result) => {
          if (Result.isError(result)) {
            toast({ title: t("toast.adminAccessFailed", { name }) });
            return;
          }
          report(result.value);
        })
        .catch(() => toast({ title: t("toast.adminAccessFailed", { name }) }))
        // Whatever happened, the node mustn't stay "Checking…".
        .finally(() => checksInFlight.set(key, false));
    },
    [connection, keyText, setAdminAccess, onRefused, toast, t],
  );

  return useMemo(() => ({ isChecking, check }), [isChecking, check]);
}

/** One radio's check of one node. */
const checkKey = (localKeyText: string, nodeNum: number): string =>
  `${localKeyText}:${nodeNum}`;

/**
 * Checks in flight anywhere in the app, by `checkKey`. Shared, so a check
 * outlives the menu or panel that started it: reopening shows it still
 * running, and the same node isn't asked twice at once.
 */
const checksInFlight = (() => {
  let keys: ReadonlySet<string> = new Set();
  const listeners = new Set<() => void>();
  return {
    get: (): ReadonlySet<string> => keys,
    set: (key: string, present: boolean): void => {
      if (keys.has(key) === present) return;
      const next = new Set(keys);
      if (present) {
        next.add(key);
      } else {
        next.delete(key);
      }
      keys = next;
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
