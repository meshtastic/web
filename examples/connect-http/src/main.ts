/**
 * Connects to a radio over its HTTP API, then shows the radio's own node
 * and the link's state as it changes.
 */
import {
  connect,
  type ConnectError,
  type ConnectionStateJs,
  formatNodeId,
  type MeshConnection,
  Protobuf,
  reconnectAttempt,
  toConnectionStatus,
} from "@meshtastic/web-sdk";

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`#${id} is missing from index.html`);
  return found as T;
}

const form = element<HTMLFormElement>("connect-form");
const addressInput = element<HTMLInputElement>("address");
const tlsInput = element<HTMLInputElement>("tls");
const connectButton = element<HTMLButtonElement>("connect");
const disconnectButton = element<HTMLButtonElement>("disconnect");
const statusOutput = element<HTMLOutputElement>("status");
const nodeInfo = element<HTMLDListElement>("node-info");

// The open connection, and the unsubscribe functions to call when it ends.
let connection: MeshConnection | undefined;
let stopWatching: Array<() => void> = [];

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  connectButton.disabled = true;
  statusOutput.value = "connecting…";

  // Resolves once the radio has sent its config and node list, or fails
  // with a ConnectError. It never throws, so there is no try/catch.
  const result = await connect({
    transport: "http",
    address: addressInput.value,
    tls: tlsInput.checked,
  });
  if (result.isErr()) {
    statusOutput.value = describeFailure(result.error);
    connectButton.disabled = false;
    return;
  }

  connection = result.value;
  connectButton.hidden = true;
  disconnectButton.hidden = false;
  watch(connection);
});

disconnectButton.addEventListener("click", () => void endConnection());

function watch(radio: MeshConnection): void {
  // `subscribe` only reports changes, so show the current state first.
  statusOutput.value = "configured";
  showOwnNode(radio);
  stopWatching = [
    radio.session.events.onConnectionState.subscribe((state) =>
      showConnectionState(radio, state),
    ),
    // The own node's entry changes as the radio reports battery and names.
    radio.nodes.list.subscribe(() => showOwnNode(radio)),
  ];
}

function showConnectionState(
  radio: MeshConnection,
  state: ConnectionStateJs,
): void {
  const status = toConnectionStatus(state);
  const retry = reconnectAttempt(state);
  statusOutput.value = retry
    ? `${status} (attempt ${retry.attempt} of ${retry.maxAttempts})`
    : status;
  if (linkEnded(radio, state)) void endConnection();
}

/**
 * The SDK gave up: it failed, or the link closed without a handshake rerun
 * (which passes through `disconnected` and reconnects by itself).
 */
function linkEnded(radio: MeshConnection, state: ConnectionStateJs): boolean {
  if (state.kind === "failed") return true;
  return state.kind === "disconnected" && !radio.session.isRehandshaking;
}

function showOwnNode(radio: MeshConnection): void {
  const myNodeNum = radio.session.myNodeNum;
  const node = radio.nodes.byNum(myNodeNum);
  const hardware = node?.user?.hwModel;
  const battery = node?.deviceMetrics?.batteryLevel;

  nodeInfo.replaceChildren(
    ...row("Name", node?.user?.longName ?? "unknown"),
    ...row("Short name", node?.user?.shortName ?? "unknown"),
    ...row("Node id", formatNodeId(myNodeNum)),
    ...row(
      "Hardware",
      hardware === undefined
        ? "unknown"
        : Protobuf.Mesh.HardwareModel[hardware],
    ),
    ...row(
      "Firmware",
      radio.device.metadata.value?.firmwareVersion ?? "unknown",
    ),
    ...row("Battery", batteryText(battery)),
  );
}

/** Firmware reports a level above 100 for a radio on external power. */
function batteryText(level: number | undefined): string {
  if (level === undefined) return "unknown";
  return level > 100 ? "plugged in" : `${level}%`;
}

/** One `<dt>`/`<dd>` pair. `textContent` keeps names from the mesh inert. */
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
  nodeInfo.replaceChildren();
  statusOutput.value = "disconnected";
  connectButton.hidden = false;
  connectButton.disabled = false;
  disconnectButton.hidden = true;
}

function describeFailure(error: ConnectError): string {
  switch (error.kind) {
    case "transport":
      // Most often the radio is unreachable, or (with HTTPS) the browser
      // hasn't accepted its self-signed certificate yet.
      return `Could not reach the radio (${error.message}). With HTTPS, open https://${addressInput.value} in a tab and accept its certificate first.`;
    case "lna-denied":
      return "The browser blocked access to your local network.";
    case "handshake-timeout":
      return "The radio answered but did not finish sending its config.";
    default:
      return `Connect failed (${error.kind}): ${error.message}`;
  }
}
