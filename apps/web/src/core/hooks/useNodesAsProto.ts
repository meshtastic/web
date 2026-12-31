import { create } from "@bufbuild/protobuf";
import type { Node as SdkNode } from "@core/storage/types.ts";
import { Protobuf } from "@core/protobuf.ts";
import { useMemo } from "react";
import { useActiveClient, useSignal } from "@core/kmp/hooks";
import { useRemoteSettings } from "@core/settings/remoteContext.ts";

/**
 * Adapter hooks that surface SDK-managed nodes in the
 * `Protobuf.Mesh.NodeInfo` shape consumed by web components today.
 *
 * Wraps the SDK Node into the legacy proto shape so the existing
 * components keep working without rewrites. Removed once every consumer
 * reads `Node` from the SDK directly.
 *
 * Reads through `useActiveClient()` so that, when no client is active
 * (e.g. inside isolated component tests or before any device connects),
 * the hooks return safe empty values instead of throwing.
 */

const EMPTY_NODES: ReadonlyArray<SdkNode> = [];

function useSdkNodesSafe(): ReadonlyArray<SdkNode> {
  const client = useActiveClient();
  // Always pass *something* to useSignal so the hook count stays stable
  // across the with-client / without-client branches.
  return useSignal(
    client?.nodes.list ?? {
      value: EMPTY_NODES,
      peek: () => EMPTY_NODES,
      subscribe: () => () => {},
    },
  );
}

function useMyNodeNumSafe(): number | undefined {
  const client = useActiveClient();
  return useSignal(
    client?.device.myNodeNum ?? {
      value: undefined,
      peek: () => undefined,
      subscribe: () => () => {},
    },
  );
}

export function useNodesAsProto(): NodeInfoWithStatus[] {
  const nodes = useSdkNodesSafe();
  return useMemo(() => nodes.map(toNodeInfo), [nodes]);
}

export function useNodeAsProto(
  nodeNum: number | undefined,
): NodeInfoWithStatus | undefined {
  const nodes = useSdkNodesSafe();
  return useMemo(() => {
    const found = nodes.find((n) => n.num === nodeNum);
    return found ? toNodeInfo(found) : undefined;
  }, [nodes, nodeNum]);
}

/**
 * "My node" — the node info for the locally-connected device, if its
 * NodeInfo packet has been observed yet. Returns undefined while the
 * device is still configuring or there is no active client. Inside remote
 * settings it is the node being managed; see {@link useLocalNodeAsProto}.
 */
export function useMyNodeAsProto(): NodeInfoWithStatus | undefined {
  const localNodeNum = useMyNodeNumSafe();
  const remoteNodeNum = useRemoteSettings()?.remote.nodeNum;
  return useNodeByNum(remoteNodeNum ?? localNodeNum);
}

/** The locally-connected device's node info, even inside remote settings. */
export function useLocalNodeAsProto(): NodeInfoWithStatus | undefined {
  return useNodeByNum(useMyNodeNumSafe());
}

function useNodeByNum(
  myNodeNum: number | undefined,
): NodeInfoWithStatus | undefined {
  const nodes = useSdkNodesSafe();
  return useMemo(() => {
    if (myNodeNum === undefined) return undefined;
    const found = nodes.find((n) => n.num === myNodeNum);
    return found ? toNodeInfo(found) : undefined;
  }, [myNodeNum, nodes]);
}

/**
 * The proto NodeInfo plus SDK-only fields the proto has no slot for.
 * `status` is the node's latest status message (NODE_STATUS_APP); `viaUdp`
 * records the transport of its latest live packet.
 */
export type NodeInfoWithStatus = Protobuf.Mesh.NodeInfo & {
  status?: string;
  viaUdp?: boolean;
};

export function toNodeInfo(node: SdkNode): NodeInfoWithStatus {
  const info: NodeInfoWithStatus = create(Protobuf.Mesh.NodeInfoSchema, {
    num: node.num,
    user: node.user,
    position: node.position,
    deviceMetrics: node.deviceMetrics,
    snr: node.snr ?? 0,
    lastHeard: node.lastHeard ?? 0,
    channel: node.channel ?? 0,
    viaMqtt: node.viaMqtt ?? false,
    hopsAway: node.hopsAway,
    isFavorite: node.isFavorite,
    isIgnored: node.isIgnored,
    isKeyManuallyVerified: node.isKeyManuallyVerified ?? false,
    isMuted: node.isMuted ?? false,
    hasXeddsaSigned: node.hasXeddsaSigned ?? false,
    // proto3 bools default to false, which would read as "unheard"; the SDK
    // leaves it undefined only when it has no answer, so treat that as heard.
    heardOnCurrentLora: node.heardOnCurrentLora ?? true,
  });
  info.viaUdp = node.viaUdp;
  if (node.status) {
    info.status = node.status;
  }
  return info;
}
