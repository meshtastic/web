import { useDeviceContext } from "@core/hooks/useDeviceContext.ts";
import { useRemoteSettings } from "@core/settings/remoteContext.ts";
import { type Device, useDeviceStore } from "@core/stores/deviceStore/index.ts";

export {
  CurrentDeviceContext,
  type DeviceContext,
  useDeviceContext,
} from "@core/hooks/useDeviceContext";
export { useAppStore } from "@core/stores/appStore/index.ts";
export { type Device, useDeviceStore } from "@core/stores/deviceStore/index.ts";
export {
  useActiveConnection,
  useActiveConnectionId,
  useAddSavedConnection,
  useConnectionError,
  useConnectionForDevice,
  useConnectionStatus,
  useDefaultConnection,
  useDeviceForConnection,
  useDisplayedConnection,
  useFirstSavedConnection,
  useIsConnected,
  useIsConnecting,
  useRemoveSavedConnection,
  useSavedConnections,
  useUpdateSavedConnection,
} from "@core/stores/deviceStore/selectors.ts";
export type {
  Page,
  ValidConfigType,
  ValidModuleConfigType,
  WaypointWithMetadata,
} from "@core/stores/deviceStore/types.ts";

// Re-export idb-keyval functions for clearing all stores, expand this if we add more local storage types
export { clear as clearAllStores } from "idb-keyval";

/**
 * The connected radio's own record, even while another node's settings
 * are open. For the app's chrome and anything that acts on the radio.
 */
export const useLocalDevice = (): Device => {
  const { deviceId } = useDeviceContext();
  return useDeviceStore((s) => s.getDevice(deviceId) ?? s.addDevice(deviceId));
};

export const useDevice = (): Device => {
  const device = useLocalDevice();
  // Remote settings read another node's config through the same record.
  return useRemoteSettings()?.device ?? device;
};
