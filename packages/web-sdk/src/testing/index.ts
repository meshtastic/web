/**
 * Test doubles for code built on @meshtastic/web-sdk: a scripted Kotlin
 * client, an admin-request interceptor for it, and fake Web Serial and Web
 * Bluetooth devices. The browser-device fakes use vitest's `vi.fn`.
 */

export {
  adminFailed,
  adminOk,
  FakeAdmin,
  FakeKmpClient,
  state,
} from "./fakeClient.ts";
export {
  type AdminInterceptor,
  type HeldSend,
  interceptAdmin,
} from "./adminInterceptor.ts";
export {
  FakeBluetooth,
  FakeBluetoothDevice,
  FakeRadio,
  FakeSerial,
  FakeSerialPort,
  FrameSplitter,
  framed,
  installBluetooth,
  installSerial,
  uninstallBrowserDevices,
} from "./fakeBrowserDevices.ts";
