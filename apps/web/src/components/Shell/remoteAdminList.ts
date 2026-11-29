import { canCheckAdminAccess } from "@core/nodes/adminAccess.ts";
import type { NodeNames } from "@core/utils/nodeIdentity.ts";
import {
  type RemotelyManagedNode,
  remotelyManagedNode,
} from "./deviceSummary.ts";

/**
 * Where a node stands for remote admin from the connected radio:
 * - `confirmed`: it accepted this radio's key on an earlier check;
 * - `unchecked`: a radio this app has connected to directly, heard on the
 *   mesh, that hasn't been checked yet.
 */
export type RemoteAdminAccess = "confirmed" | "unchecked";

export interface RemoteAdminEntry extends RemotelyManagedNode {
  readonly access: RemoteAdminAccess;
  /** Its settings are open now. */
  readonly managing: boolean;
}

/** A node in the connected radio's node DB, as far as this list needs. */
export interface HeardNode {
  readonly num: number;
  readonly names?: NodeNames;
  /** Known once it's heard with one; needed to ask about admin access. */
  readonly publicKey?: Uint8Array;
}

export interface RemoteAdminListInput {
  /** Nodes that accepted this radio's key (`rememberedAdminAccess`). */
  readonly confirmed: readonly number[];
  /** Node numbers of radios this app has connected to directly. */
  readonly directRadios: readonly number[];
  readonly heardNodes: readonly HeardNode[];
  /** The connected radio's own node number. */
  readonly myNodeNum: number | undefined;
  /** The connected radio's public key; without one it can't check. */
  readonly localPublicKey: Uint8Array | undefined;
  readonly managingNodeNum: number | undefined;
  readonly fallbackName: (idSuffix: string) => string;
}

/**
 * The device menu's "Remotely managed" list: confirmed nodes first, then
 * radios worth checking: not confirmed already, heard on the mesh, and
 * checkable by `canCheckAdminAccess`. Each node appears once.
 */
export function remoteAdminEntries(
  input: RemoteAdminListInput,
): readonly RemoteAdminEntry[] {
  const heard = new Map(input.heardNodes.map((node) => [node.num, node]));
  const confirmed = new Set(input.confirmed);

  // Same rule as the node details action, applied to radios not yet checked.
  const isWorthChecking = (nodeNum: number): boolean => {
    if (nodeNum === 0 || confirmed.has(nodeNum)) return false;
    const node = heard.get(nodeNum);
    if (!node) return false;
    return canCheckAdminAccess(
      { isSelf: nodeNum === input.myNodeNum, publicKey: node.publicKey },
      input.localPublicKey,
    );
  };

  const toEntry =
    (access: RemoteAdminAccess) =>
    (nodeNum: number): RemoteAdminEntry => ({
      ...remotelyManagedNode(
        nodeNum,
        heard.get(nodeNum)?.names,
        input.fallbackName,
      ),
      access,
      managing: nodeNum === input.managingNodeNum,
    });

  const unchecked = [...new Set(input.directRadios)].filter(isWorthChecking);
  return [
    ...input.confirmed.map(toEntry("confirmed")),
    ...unchecked.map(toEntry("unchecked")),
  ];
}
