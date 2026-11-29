import {
  type AdminAccessRefusal,
  useAdminAccessCheck,
} from "@components/Nodes/useAdminAccessCheck.ts";
import { ToastAction } from "@components/UI/Toast.tsx";
import { useCopyToClipboard } from "@core/hooks/useCopyToClipboard.ts";
import type { NodeInfoWithStatus } from "@core/hooks/useNodesAsProto.ts";
import { useToast } from "@core/hooks/useToast.ts";
import { rememberedAdminAccess } from "@core/nodes/adminAccess.ts";
import { useLocalDevice } from "@core/stores";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  type HeardNode,
  type RemoteAdminEntry,
  remoteAdminEntries,
} from "./remoteAdminList.ts";

export interface RemoteAdminListItem extends RemoteAdminEntry {
  /** An admin access check on it is in flight. */
  readonly checking: boolean;
}

export interface RemoteAdminList {
  readonly items: readonly RemoteAdminListItem[];
  /** Opens a confirmed node's settings over the mesh. */
  readonly manage: (nodeNum: number) => void;
  /** Asks an unchecked node whether it accepts this radio's key. */
  readonly checkAccess: (nodeNum: number) => void;
}

export interface RemoteAdminListOptions {
  /** The connected radio's node DB. */
  readonly nodes: readonly NodeInfoWithStatus[];
  /** Node numbers of radios this app has connected to directly. */
  readonly directRadios: readonly number[];
  readonly myNodeNum: number | undefined;
  readonly managingNodeNum: number | undefined;
}

/**
 * The device menu's "Remotely managed" list and its two actions. A node
 * that passes a check moves from unchecked to confirmed on its own: the
 * check remembers it for this radio.
 */
export function useRemoteAdminList({
  nodes,
  directRadios,
  myNodeNum,
  managingNodeNum,
}: RemoteAdminListOptions): RemoteAdminList {
  const { t } = useTranslation(["common", "nodes"]);
  const { toast } = useToast();
  const navigate = useNavigate();
  const local = useLocalDevice();

  // The menu has no room for the explanation dialog; a toast says it,
  // with the key to add on the node and a way to copy it.
  const { copy } = useCopyToClipboard();
  const onRefused = useCallback(
    ({ name, localPublicKey }: AdminAccessRefusal) =>
      toast({
        title: t("nodes:adminAccess.refusedTitle", { name }),
        description: localPublicKey,
        action: (
          <ToastAction
            altText={t("nodes:adminAccess.copyKey")}
            onClick={() => void copy(localPublicKey)}
          >
            {t("nodes:adminAccess.copyKey")}
          </ToastAction>
        ),
      }),
    [toast, t, copy],
  );
  const { check, isChecking } = useAdminAccessCheck(onRefused);

  const localPublicKey = local.config.security?.publicKey;
  const entries = useMemo(
    () =>
      remoteAdminEntries({
        confirmed: rememberedAdminAccess(local, localPublicKey),
        directRadios,
        heardNodes: nodes.map((node): HeardNode => ({
          num: node.num,
          names: node.user,
          publicKey: node.user?.publicKey?.length
            ? node.user.publicKey
            : undefined,
        })),
        myNodeNum,
        localPublicKey,
        managingNodeNum,
        fallbackName: (last4) => t("common:fallbackName", { last4 }),
      }),
    [local, localPublicKey, directRadios, nodes, myNodeNum, managingNodeNum, t],
  );

  const items = useMemo(
    () =>
      entries.map((entry) => ({
        ...entry,
        checking: isChecking(entry.nodeNum),
      })),
    [entries, isChecking],
  );

  const manage = useCallback(
    (nodeNum: number) => {
      void navigate({ to: "/settings", search: { node: nodeNum } });
    },
    [navigate],
  );

  const checkAccess = useCallback(
    (nodeNum: number) => {
      const entry = entries.find((candidate) => candidate.nodeNum === nodeNum);
      if (entry?.access !== "unchecked") return;
      check(nodeNum, entry.name);
    },
    [entries, check],
  );

  return useMemo(
    () => ({ items, manage, checkAccess }),
    [items, manage, checkAccess],
  );
}
