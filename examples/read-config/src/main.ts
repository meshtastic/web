/**
 * Connects over any transport and shows three settings read from the
 * radio's config: its LoRa region, its modem preset and its device role.
 */
import {
  connect,
  type ConnectOptions,
  type MeshConnection,
  Protobuf,
  type RadioConfig,
  requestBluetoothDevice,
  requestSerialPort,
} from "@meshtastic/web-sdk";

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`#${id} is missing from index.html`);
  return found as T;
}

const form = element<HTMLFormElement>("connect-form");
const transportSelect = element<HTMLSelectElement>("transport");
const addressField = element<HTMLLabelElement>("address-field");
const addressInput = element<HTMLInputElement>("address");
const connectButton = element<HTMLButtonElement>("connect");
const disconnectButton = element<HTMLButtonElement>("disconnect");
const statusText = element<HTMLParagraphElement>("status");
const configList = element<HTMLDListElement>("config");

// The open connection, and the unsubscribe functions to call when it ends.
let connection: MeshConnection | undefined;
let stopWatching: Array<() => void> = [];

// Only HTTP needs an address; the other transports use a browser picker.
transportSelect.addEventListener("change", () => {
  addressField.hidden = transportSelect.value !== "http";
  addressInput.required = transportSelect.value === "http";
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  // Picking a device comes first: the browser only opens its picker while
  // the click that submitted this form still counts as a user gesture.
  const options = await chooseRadio();
  if (!options) return;

  connectButton.disabled = true;
  statusText.textContent = "Connecting…";
  const result = await connect(options);
  if (result.isErr()) {
    statusText.textContent = `Connect failed (${result.error.kind}): ${result.error.message}`;
    connectButton.disabled = false;
    return;
  }

  connection = result.value;
  statusText.textContent = "Connected.";
  connectButton.hidden = true;
  disconnectButton.hidden = false;
  watch(connection);
});

disconnectButton.addEventListener("click", () => void endConnection());

/** The `connect` options for the chosen transport, or undefined if none. */
async function chooseRadio(): Promise<ConnectOptions | undefined> {
  switch (transportSelect.value) {
    case "http":
      return { transport: "http", address: addressInput.value };
    case "serial": {
      const picked = await requestSerialPort();
      if (picked.isOk()) return { transport: "serial", port: picked.value };
      if (picked.error.kind !== "cancelled") {
        statusText.textContent = picked.error.message;
      }
      return undefined;
    }
    case "bluetooth": {
      const picked = await requestBluetoothDevice();
      if (picked.isOk())
        return { transport: "bluetooth", device: picked.value };
      if (picked.error.kind !== "cancelled") {
        statusText.textContent = picked.error.message;
      }
      return undefined;
    }
    default:
      return undefined;
  }
}

function watch(radio: MeshConnection): void {
  // `connect` creates the config editor before the handshake, so it
  // already holds every section the radio sent. It updates if the config
  // changes later, e.g. after the radio reboots with new settings.
  const config = radio.configEditor.radio;
  showConfig(config.value);
  stopWatching = [config.subscribe(showConfig)];
}

function showConfig(config: RadioConfig): void {
  const { lora, device } = config;
  const RegionCode = Protobuf.Config.Config_LoRaConfig_RegionCode;
  const Role = Protobuf.Config.Config_DeviceConfig_Role;

  configList.replaceChildren(
    ...row("LoRa region", lora ? RegionCode[lora.region] : "not received"),
    ...row("Modem preset", lora ? modemPresetText(lora) : "not received"),
    ...row("Device role", device ? Role[device.role] : "not received"),
  );
  if (lora?.region === RegionCode.UNSET) {
    statusText.textContent =
      "This radio has no region set, so it won't transmit until one is.";
  }
}

/** A radio either uses a named preset or its own bandwidth and spreading factor. */
function modemPresetText(lora: Protobuf.Config.Config_LoRaConfig): string {
  if (lora.usePreset) {
    return Protobuf.Config.Config_LoRaConfig_ModemPreset[lora.modemPreset];
  }
  return `custom (${lora.bandwidth} kHz, SF${lora.spreadFactor})`;
}

function row(label: string, value: string): [HTMLElement, HTMLElement] {
  const term = document.createElement("dt");
  term.textContent = label;
  const detail = document.createElement("dd");
  detail.textContent = value;
  return [term, detail];
}

async function endConnection(): Promise<void> {
  for (const unsubscribe of stopWatching.splice(0)) unsubscribe();
  await connection?.disconnect();
  connection = undefined;
  configList.replaceChildren();
  statusText.textContent = "Disconnected.";
  connectButton.hidden = false;
  connectButton.disabled = false;
  disconnectButton.hidden = true;
}
