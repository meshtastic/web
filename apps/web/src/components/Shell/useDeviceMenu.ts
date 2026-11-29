import { useNodesAsProto } from "@core/hooks/useNodesAsProto.ts";
import { useActiveClient } from "@core/kmp/hooks";
import { rememberedAdminAccess } from "@core/nodes/adminAccess.ts";
import { useAppStore, useDeviceStore, useLocalDevice } from "@core/stores";
import { useConnections } from "@pages/Connections/useConnections.ts";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  type DeviceListEntry,
  type DeviceMenuActionId,
  type DeviceSummary,
  deviceListEntries,
  type RemoteAdminEntry,
  remoteAdminEntries,
} from "./deviceSummary.ts";
import { useDeviceSummary } from "./useDeviceSummary.ts";

export interface DeviceMenuController {
  summary: DeviceSummary;
  /** Radios to connect to directly. */
  devices: readonly DeviceListEntry[];
  /** Nodes the connected radio can manage over the mesh. */
  remoteNodes: readonly RemoteAdminEntry[];
  runAction: (action: DeviceMenuActionId) => void;
  /** Connects to a radio directly, ending the current connection. */
  selectDevice: (deviceId: number) => void;
  /** Opens a node's settings over the mesh, keeping the connection. */
  manageRemotely: (nodeNum: number) => void;
  connectAnother: () => void;
}

/** Device menu data and the existing app actions its items trigger. */
export function useDeviceMenu(): DeviceMenuController {
  const { t } = useTranslation("common");
  const summary = useDeviceSummary();
  const navigate = useNavigate();
  const client = useActiveClient();
  const { connect, disconnect } = useConnections();
  const activeConnectionId = useDeviceStore((s) => s.activeConnectionId);
  const savedConnections = useDeviceStore((s) => s.savedConnections);
  const storedDevices = useDeviceStore((s) => s.devices);
  const local = useLocalDevice();
  const { setDialogOpen } = local;
  const openConnections = useAppStore((s) => s.openConnections);
  const selectedDeviceId = useAppStore((s) => s.selectedDeviceId);
  const nodes = useNodesAsProto();

  const knownRadios = useMemo(
    () =>
      Array.from(storedDevices.values(), (device) => {
        const myNodeNum = device.myNodeNum ?? device.hardware.myNodeNum;
        const connection =
          savedConnections.find((c) => c.id === device.connectionId) ??
          savedConnections.find(
            (c) => myNodeNum !== 0 && c.nodeNum === myNodeNum,
          );
        return {
          id: device.id,
          myNodeNum,
          connectionId: connection?.id,
          connectionName: connection?.name,
        };
      }),
    [storedDevices, savedConnections],
  );
  const namesFor = useCallback(
    (nodeNum: number) => nodes.find((node) => node.num === nodeNum)?.user,
    [nodes],
  );
  const fallbackName = useCallback(
    (last4: string) => t("fallbackName", { last4 }),
    [t],
  );

  const devices = useMemo(
    () =>
      deviceListEntries(knownRadios, selectedDeviceId, namesFor, fallbackName),
    [knownRadios, selectedDeviceId, namesFor, fallbackName],
  );

  const managingNodeNum = summary.managingRemotely?.nodeNum;
  const remoteNodes = useMemo(
    () =>
      remoteAdminEntries(
        rememberedAdminAccess(local, local.config.security?.publicKey),
        namesFor,
        fallbackName,
        managingNodeNum,
      ),
    [local, namesFor, fallbackName, managingNodeNum],
  );

  // Runs straight from the click, so a Bluetooth or USB picker can open.
  const selectDevice = useCallback(
    (deviceId: number) => {
      if (deviceId === selectedDeviceId) {
        // Already connected: just leave another node's settings, if open.
        if (managingNodeNum !== undefined) {
          void navigate({ to: "/settings", search: { node: undefined } });
        }
        return;
      }
      const connectionId = knownRadios.find(
        (radio) => radio.id === deviceId,
      )?.connectionId;
      if (connectionId === undefined) {
        openConnections("add");
        return;
      }
      // Ends the current connection and selects this radio once it's up.
      void connect(connectionId, { allowPrompt: true });
    },
    [
      selectedDeviceId,
      managingNodeNum,
      knownRadios,
      navigate,
      openConnections,
      connect,
    ],
  );

  const manageRemotely = useCallback(
    (nodeNum: number) => {
      void navigate({ to: "/settings", search: { node: nodeNum } });
    },
    [navigate],
  );

  const runAction = useCallback(
    (action: DeviceMenuActionId) => {
      switch (action) {
        case "deviceSettings":
          void navigate({ to: "/settings/device" });
          return;
        case "manageConnections":
          openConnections();
          return;
        case "reboot":
          setDialogOpen("reboot", true);
          return;
        case "disconnect": {
          // Through the connection manager, so the saved connection is
          // marked disconnected and session teardowns run; a bare client
          // disconnect would read as a lost connection.
          const done = activeConnectionId
            ? disconnect(activeConnectionId)
            : client?.disconnect();
          void Promise.resolve(done).catch((error: unknown) => {
            console.error("Failed to disconnect:", error);
          });
          return;
        }
      }
    },
    [
      navigate,
      openConnections,
      setDialogOpen,
      activeConnectionId,
      disconnect,
      client,
    ],
  );

  return {
    summary,
    devices,
    remoteNodes,
    runAction,
    selectDevice,
    manageRemotely,
    connectAnother: () => openConnections("add"),
  };
}
