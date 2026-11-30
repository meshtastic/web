import { Result } from "better-result";
import { afterEach, describe, expect, it } from "vitest";
import {
  DevicePickerError,
  MESHTASTIC_BLE_SERVICE,
  requestBluetoothDevice,
  requestSerialPort,
} from "./devicePickers.ts";
import {
  FakeBluetoothDevice,
  installBluetooth,
  installSerial,
  uninstallBrowserDevices,
} from "./testing/fakeBrowserDevices.ts";

function expectPickerError(
  result: Result<unknown, DevicePickerError>,
): DevicePickerError {
  if (Result.isOk(result)) throw new Error("expected the picker to fail");
  expect(result.error).toBeInstanceOf(DevicePickerError);
  return result.error;
}

describe("requestSerialPort", () => {
  afterEach(uninstallBrowserDevices);

  it("returns the port the user picked", async () => {
    const serial = installSerial();
    const port = {} as SerialPort;
    serial.requestPort.mockResolvedValue(port);

    const result = await requestSerialPort();

    expect(Result.isOk(result) && result.value).toBe(port);
    expect(serial.requestPort).toHaveBeenCalledWith({ filters: [] });
  });

  it("reports a closed picker as cancelled", async () => {
    const serial = installSerial();
    serial.requestPort.mockRejectedValue(
      new DOMException("No port selected by the user.", "NotFoundError"),
    );

    expect(expectPickerError(await requestSerialPort()).kind).toBe("cancelled");
  });

  it("reports a picker opened outside a click as not allowed", async () => {
    const serial = installSerial();
    serial.requestPort.mockRejectedValue(
      new DOMException("Must be handling a user gesture.", "SecurityError"),
    );

    expect(expectPickerError(await requestSerialPort()).kind).toBe(
      "not-allowed",
    );
  });

  it("reports a browser without Web Serial as unsupported", async () => {
    expect(expectPickerError(await requestSerialPort()).kind).toBe(
      "unsupported",
    );
  });
});

describe("requestBluetoothDevice", () => {
  afterEach(uninstallBrowserDevices);

  it("asks only for radios with the Meshtastic service", async () => {
    const bluetooth = installBluetooth();
    const device = new FakeBluetoothDevice("radio-1");
    bluetooth.requestDevice.mockResolvedValue(device);

    const result = await requestBluetoothDevice();

    expect(Result.isOk(result) && result.value).toBe(device);
    expect(bluetooth.requestDevice).toHaveBeenCalledWith({
      filters: [{ services: [MESHTASTIC_BLE_SERVICE] }],
    });
  });

  it("keeps any other picker failure as failed", async () => {
    const bluetooth = installBluetooth();
    const cause = new DOMException("Adapter off", "NotSupportedError");
    bluetooth.requestDevice.mockRejectedValue(cause);

    const error = expectPickerError(await requestBluetoothDevice());

    expect(error.kind).toBe("failed");
    expect(error.cause).toBe(cause);
  });

  it("reports a browser without Web Bluetooth as unsupported", async () => {
    expect(expectPickerError(await requestBluetoothDevice()).kind).toBe(
      "unsupported",
    );
  });
});
