import { defineConfig } from "tsdown";

const ENTRIES = {
  index: "src/index.ts",
  "messaging/index": "src/messaging/index.ts",
  "testing/index": "src/testing/index.ts",
  "testing/fakeBrowserDevices": "src/testing/fakeBrowserDevices.ts",
};

/**
 * The public types mention `SerialPort` and `BluetoothDevice`, so each
 * entry's declarations pull in the DOM typings that define them.
 */
const DEVICE_TYPE_REFERENCES = [
  '/// <reference types="w3c-web-serial" />',
  '/// <reference types="web-bluetooth" />',
].join("\n");

const ENTRY_DECLARATIONS = new Set(
  Object.keys(ENTRIES).map((entry) => `${entry}.d.ts`),
);

export default defineConfig({
  entry: ENTRIES,
  format: "esm",
  platform: "browser",
  dts: true,
  unbundle: true,
  banner: ({ fileName }) =>
    ENTRY_DECLARATIONS.has(fileName)
      ? { dts: DEVICE_TYPE_REFERENCES }
      : undefined,
});
