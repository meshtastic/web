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
  /** Its public key is known, so it can be asked about admin access. */
  readonly hasPublicKey: boolean;
}

export interface RemoteAdminListInput {
  /** Nodes that accepted this radio's key (`rememberedAdminAccess`). */
  readonly confirmed: readonly number[];
  /** Node numbers of radios this app has connected to directly. */
  readonly directRadios: readonly number[];
  readonly heardNodes: readonly HeardNode[];
  /** The connected radio's own node number. */
  readonly myNodeNum: number | undefined;
  /** The connected radio has a key pair, so it can check anything at all. */
  readonly canCheck: boolean;
  readonly managingNodeNum: number | undefined;
  readonly fallbackName: (idSuffix: string) => string;
}

/**
 * The device menu's "Remotely managed" list: confirmed nodes first, then
 * radios worth checking. A radio is worth checking when it isn't the
 * connected one, isn't confirmed already, and is heard on the mesh with a
 * known public key. Each node appears once.
 */
export function remoteAdminEntries(
  input: RemoteAdminListInput,
): readonly RemoteAdminEntry[] {
  const heard = new Map(input.heardNodes.map((node) => [node.num, node]));
  const confirmed = new Set(input.confirmed);

  const isWorthChecking = (nodeNum: number): boolean => {
    if (!input.canCheck) return false;
    if (nodeNum === 0 || nodeNum === input.myNodeNum) return false;
    if (confirmed.has(nodeNum)) return false;
    return heard.get(nodeNum)?.hasPublicKey === true;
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
