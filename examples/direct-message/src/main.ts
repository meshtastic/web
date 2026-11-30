/**
 * Connects over Web Serial, lets you pick a node, sends it a direct
 * message, and shows each message's delivery state as the mesh reports it.
 */
import {
  connect,
  formatNodeId,
  type MeshConnection,
  type Message,
  MessageState,
  type Node,
  Protobuf,
  requestSerialPort,
} from "@meshtastic/web-sdk";

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`#${id} is missing from index.html`);
  return found as T;
}

const connectButton = element<HTMLButtonElement>("connect");
const disconnectButton = element<HTMLButtonElement>("disconnect");
const statusText = element<HTMLParagraphElement>("status");
const sendForm = element<HTMLFormElement>("send-form");
const peerSelect = element<HTMLSelectElement>("peer");
const textInput = element<HTMLInputElement>("text");
const sendButton = element<HTMLButtonElement>("send");
const conversationList = element<HTMLUListElement>("conversation");

// The open connection, and the unsubscribe functions to call when it ends.
let connection: MeshConnection | undefined;
let stopWatching: Array<() => void> = [];
// Following one conversation at a time: this stops following the current one.
let stopFollowingPeer = (): void => {};

connectButton.addEventListener("click", async () => {
  // The port picker must open before anything else is awaited here.
  const picked = await requestSerialPort();
  if (picked.isErr()) {
    // Closing the picker isn't an error worth showing.
    if (picked.error.kind !== "cancelled") {
      statusText.textContent = picked.error.message;
    }
    return;
  }

  connectButton.disabled = true;
  statusText.textContent = "Connecting…";
  const result = await connect({ transport: "serial", port: picked.value });
  if (result.isErr()) {
    statusText.textContent = `Connect failed (${result.error.kind}): ${result.error.message}`;
    connectButton.disabled = false;
    return;
  }

  connection = result.value;
  statusText.textContent = "Connected. Pick a node to message.";
  connectButton.hidden = true;
  disconnectButton.hidden = false;
  sendButton.disabled = false;
  watch(connection);
});

disconnectButton.addEventListener("click", () => void endConnection());

peerSelect.addEventListener("change", () => {
  if (connection) followSelectedPeer(connection);
});

sendForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!connection || !peerSelect.value) return;
  const text = textInput.value;
  textInput.value = "";

  // The message joins the conversation as pending straight away, and its
  // state changes as acks arrive; following the conversation shows both.
  // An error here means the radio refused it outright.
  const sent = await connection.chat.sendText({
    text,
    destination: Number(peerSelect.value),
  });
  if (sent.isErr()) statusText.textContent = sent.error.message;
});

function watch(radio: MeshConnection): void {
  // `subscribe` only reports changes, so fill the node picker first. That
  // also starts following the conversation with the first node.
  showPeers(radio, radio.nodes.list.value);
  stopWatching = [
    radio.nodes.list.subscribe((nodes) => showPeers(radio, nodes)),
    () => stopFollowingPeer(),
  ];
}

/** Every node except this radio, keeping the current choice. */
function showPeers(radio: MeshConnection, nodes: ReadonlyArray<Node>): void {
  const chosen = peerSelect.value;
  const peers = nodes.filter((node) => node.num !== radio.session.myNodeNum);
  peerSelect.replaceChildren(
    ...peers.map((node) => {
      const name = node.user?.longName || node.user?.shortName || "unknown";
      // The Option constructor sets text, not HTML, so names stay inert.
      return new Option(`${name} (${formatNodeId(node.num)})`, `${node.num}`);
    }),
  );
  peerSelect.value = chosen;
  // The first time, or when the chosen node is gone, follow the new default.
  if (peerSelect.value !== chosen) followSelectedPeer(radio);
}

function followSelectedPeer(radio: MeshConnection): void {
  stopFollowingPeer();
  conversationList.replaceChildren();
  if (!peerSelect.value) return;
  const conversation = radio.chat.direct(Number(peerSelect.value));
  showConversation(radio, conversation.value);
  stopFollowingPeer = conversation.subscribe((messages) =>
    showConversation(radio, messages),
  );
}

function showConversation(radio: MeshConnection, messages: Message[]): void {
  conversationList.replaceChildren(
    ...messages.map((message) => {
      const mine = message.from === radio.session.myNodeNum;
      const state = document.createElement("span");
      state.className = "state";
      state.textContent = mine ? deliveryText(message) : "received";

      const item = document.createElement("li");
      item.textContent = `${mine ? "me" : "them"}: ${message.text}`;
      item.append(state);
      return item;
    }),
  );
}

/** What each delivery state means for a direct message. */
function deliveryText(message: Message): string {
  switch (message.state) {
    case MessageState.Pending:
      return "queued";
    // A node on the way acked it; the recipient hasn't yet.
    case MessageState.Delivered:
      return "relayed, waiting for the recipient";
    case MessageState.Ack:
      return "acked by the recipient";
    case MessageState.Failed: {
      const reason = message.routingError;
      return reason === undefined
        ? "failed"
        : `failed (${Protobuf.Mesh.Routing_Error[reason]})`;
    }
  }
}

async function endConnection(): Promise<void> {
  for (const unsubscribe of stopWatching.splice(0)) unsubscribe();
  await connection?.disconnect();
  connection = undefined;
  peerSelect.replaceChildren();
  conversationList.replaceChildren();
  statusText.textContent = "Disconnected.";
  connectButton.hidden = false;
  connectButton.disabled = false;
  disconnectButton.hidden = true;
  sendButton.disabled = true;
}
