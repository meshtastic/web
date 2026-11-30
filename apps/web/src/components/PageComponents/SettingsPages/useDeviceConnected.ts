import { useDevice } from "@core/stores";
import { Types } from "@meshtastic/web-sdk";

/** True once the active node is connected and configured. */
export function useDeviceConnected(): boolean {
  const { status } = useDevice();
  return status === Types.DeviceStatusEnum.DeviceConfigured;
}
