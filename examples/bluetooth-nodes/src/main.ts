/**
 * Connects to a radio over Web Bluetooth and keeps a live table of the
 * nodes it has heard, most recently heard first.
 */
import {
  connect,
  formatNodeId,
  type MeshConnection,
  type Node,
  requestBluetoothDevice,
} from "@meshtastic/web-sdk";

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`#${id} is missing from index.html`);
  return found as T;
}

const connectButton = element<HTMLButtonElement>("connect");
const disconnectButton = element<HTMLButtonElement>("disconnect");
const statusText = element<HTMLParagraphElement>("status");
const nodeRows = element<HTMLTableSectionElement>("nodes");

/** How often "last heard" is refreshed when no node changes. */
const REFRESH_MS = 30_000;

// The open connection, and the unsubscribe functions to call when it ends.
let connection: MeshConnection | undefined;
let stopWatching: Array<() => void> = [];

connectButton.addEventListener("click", async () => {
  // The picker lists only radios advertising the Meshtastic service. It
  // must open before anything else is awaited in this click handler.
  const picked = await requestBluetoothDevice();
  if (picked.isErr()) {
    if (picked.error.kind !== "cancelled") {
      statusText.textContent = picked.error.message;
    }
    return;
  }

  connectButton.disabled = true;
  statusText.textContent = `Connecting to ${picked.value.name ?? "radio"}…`;
  const result = await connect({
    transport: "bluetooth",
    device: picked.value,
  });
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

function watch(radio: MeshConnection): void {
  const render = (): void => showNodes(radio.nodes.list.value);
  // `subscribe` only reports changes, so render the current list first.
  render();
  // "5 min ago" goes stale without any node changing, so redraw on a timer.
  const timer = setInterval(render, REFRESH_MS);
  stopWatching = [
    radio.nodes.list.subscribe(render),
    () => clearInterval(timer),
  ];
}

function showNodes(nodes: ReadonlyArray<Node>): void {
  const byLastHeard = [...nodes].sort(
    (a, b) => (b.lastHeard ?? 0) - (a.lastHeard ?? 0),
  );
  nodeRows.replaceChildren(...byLastHeard.map(nodeRow));
}

function nodeRow(node: Node): HTMLTableRowElement {
  const battery = node.deviceMetrics?.batteryLevel;
  const cells = [
    node.user?.longName || node.user?.shortName || "unknown",
    formatNodeId(node.num),
    lastHeardText(node.lastHeard),
    node.snr === undefined ? "" : `${node.snr.toFixed(1)} dB`,
    // Firmware reports a level above 100 for a node on external power.
    battery === undefined ? "" : battery > 100 ? "plugged in" : `${battery}%`,
  ];

  const row = document.createElement("tr");
  for (const text of cells) {
    const cell = document.createElement("td");
    // textContent, never innerHTML: names come from anyone on the mesh.
    cell.textContent = text;
    row.append(cell);
  }
  return row;
}

/** `lastHeard` is in seconds since the epoch; 0 or unset means never. */
function lastHeardText(lastHeard: number | undefined): string {
  if (!lastHeard) return "never";
  const minutes = Math.round((Date.now() / 1000 - lastHeard) / 60);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  return new Date(lastHeard * 1000).toLocaleString();
}

async function endConnection(): Promise<void> {
  for (const unsubscribe of stopWatching.splice(0)) unsubscribe();
  await connection?.disconnect();
  connection = undefined;
  nodeRows.replaceChildren();
  statusText.textContent = "Disconnected.";
  connectButton.hidden = false;
  connectButton.disabled = false;
  disconnectButton.hidden = true;
}
