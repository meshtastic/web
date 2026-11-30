/**
 * Connects to a radio over Web Serial, lists its channels, and chats on the
 * primary channel: every message the radio hears there, and a box to send.
 */
import {
  type Channel,
  connect,
  formatNodeId,
  type MeshConnection,
  type Message,
  Protobuf,
  requestSerialPort,
  Types,
} from "@meshtastic/web-sdk";

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`#${id} is missing from index.html`);
  return found as T;
}

const connectButton = element<HTMLButtonElement>("connect");
const disconnectButton = element<HTMLButtonElement>("disconnect");
const statusText = element<HTMLParagraphElement>("status");
const channelList = element<HTMLUListElement>("channels");
const messageList = element<HTMLUListElement>("messages");
const sendForm = element<HTMLFormElement>("send-form");
const textInput = element<HTMLInputElement>("text");
const sendButton = element<HTMLButtonElement>("send");

const PRIMARY = Types.ChannelNumber.Primary;

// The open connection, and the unsubscribe functions to call when it ends.
let connection: MeshConnection | undefined;
let stopWatching: Array<() => void> = [];

connectButton.addEventListener("click", async () => {
  // The port picker must open before anything else is awaited in this
  // click handler, or the browser refuses it.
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
    // "serial-busy" means another tab or app has the port open.
    statusText.textContent = `Connect failed (${result.error.kind}): ${result.error.message}`;
    connectButton.disabled = false;
    return;
  }

  connection = result.value;
  statusText.textContent = "Connected.";
  connectButton.hidden = true;
  disconnectButton.hidden = false;
  sendButton.disabled = false;
  watch(connection);
});

disconnectButton.addEventListener("click", () => void endConnection());

sendForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!connection) return;
  const text = textInput.value;
  textInput.value = "";

  // The message shows up in the list straight away (the chat client adds
  // it as pending), so there is nothing to render here. An error means the
  // radio refused it outright.
  const sent = await connection.chat.sendText({
    text,
    destination: "broadcast",
    channel: PRIMARY,
  });
  if (sent.isErr()) statusText.textContent = sent.error.message;
});

function watch(radio: MeshConnection): void {
  const messages = radio.chat.messages(PRIMARY);
  // `subscribe` only reports changes, so render what is there first.
  showChannels(radio.channels.list.value);
  showMessages(radio, messages.value);
  stopWatching = [
    radio.channels.list.subscribe(showChannels),
    messages.subscribe((list) => showMessages(radio, list)),
  ];
}

function showChannels(channels: ReadonlyArray<Channel>): void {
  const Role = Protobuf.Channel.Channel_Role;
  const active = channels.filter((channel) => channel.role !== Role.DISABLED);
  channelList.replaceChildren(
    ...active.map((channel) => {
      const item = document.createElement("li");
      // The primary channel often has no name of its own; radios then
      // show the modem preset's name (e.g. "LongFast").
      const name = channel.settings?.name || "(default name)";
      item.textContent = `${channel.index}: ${name} (${Role[channel.role]})`;
      return item;
    }),
  );
}

function showMessages(radio: MeshConnection, messages: Message[]): void {
  messageList.replaceChildren(
    ...messages.map((message) => {
      const sender = document.createElement("span");
      sender.className = "sender";
      sender.textContent = senderName(radio, message.from);

      // textContent, never innerHTML: the text comes from anyone on the mesh.
      const body = document.createElement("span");
      body.textContent = message.text;

      const item = document.createElement("li");
      item.title = message.rxTime.toLocaleString();
      item.append(sender, body);
      return item;
    }),
  );
}

function senderName(radio: MeshConnection, nodeNum: number): string {
  if (nodeNum === radio.session.myNodeNum) return "me";
  const user = radio.nodes.byNum(nodeNum)?.user;
  return user?.shortName || user?.longName || formatNodeId(nodeNum);
}

async function endConnection(): Promise<void> {
  for (const unsubscribe of stopWatching.splice(0)) unsubscribe();
  await connection?.disconnect();
  connection = undefined;
  channelList.replaceChildren();
  messageList.replaceChildren();
  statusText.textContent = "Disconnected.";
  connectButton.hidden = false;
  connectButton.disabled = false;
  disconnectButton.hidden = true;
  sendButton.disabled = true;
}
