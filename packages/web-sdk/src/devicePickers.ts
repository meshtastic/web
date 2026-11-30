import { Result } from "better-result";

/** The Meshtastic GATT service, which every Meshtastic radio advertises. */
export const MESHTASTIC_BLE_SERVICE = "6ba1b218-15a8-461f-9fa8-5dcae273eafd";

/**
 * Why a picker returned no device: the browser lacks the API, the user
 * closed the picker, it was opened outside a user gesture, or anything else.
 */
export type DevicePickerErrorKind =
  | "unsupported"
  | "cancelled"
  | "not-allowed"
  | "failed";

export class DevicePickerError extends Error {
  constructor(
    readonly kind: DevicePickerErrorKind,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "DevicePickerError";
  }
}

type PickerResult<T> = Promise<Result<T, DevicePickerError>>;

/**
 * Shows the browser's serial port picker. Call it from a click handler, and
 * before awaiting anything else there, or the browser refuses to open it.
 * Meshtastic radios use many USB chips, so the picker lists every port.
 */
export function requestSerialPort(): PickerResult<SerialPort> {
  if (!("serial" in navigator)) {
    return unsupported("Web Serial is not supported in this browser");
  }
  return settlePicker(navigator.serial.requestPort({ filters: [] }));
}

/**
 * Shows the browser's Bluetooth picker, listing only Meshtastic radios. The
 * same click-handler rule as {@link requestSerialPort} applies.
 */
export function requestBluetoothDevice(): PickerResult<BluetoothDevice> {
  if (!("bluetooth" in navigator)) {
    return unsupported("Web Bluetooth is not supported in this browser");
  }
  return settlePicker(
    navigator.bluetooth.requestDevice({
      filters: [{ services: [MESHTASTIC_BLE_SERVICE] }],
    }),
  );
}

function unsupported(message: string): PickerResult<never> {
  return Promise.resolve(
    Result.err(new DevicePickerError("unsupported", message)),
  );
}

function settlePicker<T>(picked: Promise<T>): PickerResult<T> {
  return picked.then(
    (device) => Result.ok(device),
    (cause: unknown) => Result.err(pickerError(cause)),
  );
}

function pickerError(cause: unknown): DevicePickerError {
  const message = cause instanceof Error ? cause.message : String(cause);
  const name = cause instanceof Error ? cause.name : "";
  switch (name) {
    // The user closed the picker without choosing.
    case "NotFoundError":
      return new DevicePickerError("cancelled", message, { cause });
    // No user gesture, or a permissions policy blocks the API.
    case "SecurityError":
    case "NotAllowedError":
      return new DevicePickerError("not-allowed", message, { cause });
    default:
      return new DevicePickerError("failed", message, { cause });
  }
}
