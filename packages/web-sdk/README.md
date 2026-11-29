# @meshtastic/web-sdk

A framework-agnostic Meshtastic client for the browser. It wraps the Kotlin
Multiplatform Meshtastic SDK (`@meshtastic/sdk-kmp`) in a `MeshSession` that
decodes everything the radio sends and exposes devices, nodes, channels, chat,
telemetry and config editing as signals you can read from any UI framework.
It is the client layer of the [Meshtastic web app](https://github.com/meshtastic/web).

**Browser only.** Radios are reached over Web Serial, Web Bluetooth or HTTP,
so the package needs a browser that provides those APIs (Web Serial and Web
Bluetooth are Chromium-only) and a secure context (`https://` or
`localhost`).

## Install

```sh
pnpm add @meshtastic/web-sdk
```

The package is ESM-only and ships TypeScript declarations.

## Connect and send a message

```ts
import { connect, requestSerialPort, Types } from "@meshtastic/web-sdk";

// Browsers only show their device pickers from a user gesture.
connectButton.addEventListener("click", async () => {
  const picked = await requestSerialPort();
  if (picked.isErr()) return console.error(picked.error.message);

  // Resolves once the radio has sent its config, nodes and channels.
  const connected = await connect({ transport: "serial", port: picked.value });
  if (connected.isErr()) return console.error(connected.error.kind);
  const radio = connected.value;

  console.log(`${radio.nodes.list.value.length} nodes in the mesh`);
  const stopWatching = radio.chat
    .messages(Types.ChannelNumber.Primary)
    .subscribe((messages) => console.log(messages.at(-1)?.text));

  const sent = await radio.chat.sendText({
    text: "Hello mesh",
    destination: "broadcast",
    channel: Types.ChannelNumber.Primary,
  });
  if (sent.isErr()) console.error(sent.error);

  disconnectButton.onclick = () => {
    stopWatching();
    void radio.disconnect();
  };
});
```

The other transports take what their browser API gives you:

```ts
await connect({ transport: "http", address: "192.168.1.20", tls: true });
await connect({ transport: "bluetooth", device }); // from requestBluetoothDevice()
```

`connect` resolves with a `Result`: either a `MeshConnection` (the session's
`device`, `nodes`, `channels`, `chat` and `config` clients, a `configEditor`
holding the radio's settings, the `session` itself, and `disconnect()`), or a
`ConnectError` whose `kind` says what went wrong (`"serial-busy"`,
`"handshake-timeout"`, `"aborted"`, …). It gives up after
`DEFAULT_CONNECT_TIMEOUT_MS` (60 s) unless you pass `timeoutMs`, and stops
when the `signal` you pass aborts. `requestSerialPort` and
`requestBluetoothDevice` return a `DevicePickerError` with kind `"cancelled"`
when the user closes the picker.

After the link drops, the SDK tries to reconnect 10 times before giving up.
Each `create*Client` takes a `CreateClientOptions` as its last argument to
change that:

```ts
const client = await createSerialClient({ port }, undefined, {
  maxReconnectAttempts: 3,
});
```

Each signal has `value`, `peek()` and `subscribe(listener)`; `subscribe`
fires on changes only, not with the current value, so read `value` once
when you start watching. Fallible calls return
[`better-result`](https://github.com/dmmulroy/better-result) `Result`s.

For runnable apps built this way (HTTP, Web Serial chat, Web Bluetooth node
list, reading config, direct messages), see [`examples/`](../../examples).

### Without `connect`

`connect` is a shortcut over the lower-level pieces, which stay available
when you need more control: `createSerialClient({ port })`,
`createHttpClient(url, allowPrompt)` and `createBluetoothClient({ device })`
open a client, `new MeshSession(client)` decodes what it sends,
`client.connect()` starts the link, and `session.device.isConfigured` turns
true when the handshake finishes. Call `session.disconnect()` and then
`session.close()` when you are done.

## Logging

The client is silent by default. Pass a factory that builds a named logger to
send its log lines (including the Kotlin SDK's own, under `sdk`) wherever you
like:

```ts
import { setLoggerFactory } from "@meshtastic/web-sdk";

setLoggerFactory((name) => ({
  trace: () => {},
  debug: (...args) => console.debug(`[${name}]`, ...args),
  info: (...args) => console.info(`[${name}]`, ...args),
  warn: (...args) => console.warn(`[${name}]`, ...args),
  error: (...args) => console.error(`[${name}]`, ...args),
}));
```

Loggers created before the call switch over too, so this can run at any
point. `resetLoggerFactory()` restores the silent default.

## Storage

A session needs no storage: messages, nodes, telemetry and the message filter
live in memory for as long as the session does. To keep history across
reloads, pass your own repositories when you create the session. Each
interface (`MessageRepository`, `DraftRepository`, `NodesRepository`,
`TelemetryRepository`, `MessageFilterRepository`) is exported, and each one
is optional:

```ts
const session = new MeshSession(client, {
  messages: myMessageRepository,
  nodes: myNodesRepository,
  chatRetention: { maxPerBucket: 1000 },
});
```

Separately, the Kotlin SDK keeps its own node database and handshake cache in
an `SdkStorage`. Every `create*Client` takes one just before its options;
without it the SDK keeps that state in memory. To persist it, build one with
`(await loadKmp()).createBrowserStorage(baseDir, createWorker, timeoutMs)`,
where `createWorker(dbFile)` starts a module worker whose URL carries
`?db=<dbFile>` and which calls `serveSqliteWorker(sqlite3InitModule)` from
`@meshtastic/sdk-kmp/sqlite-worker-core` with `@sqlite.org/sqlite-wasm`'s init
module. How that worker is bundled depends on your build tool, which is why
the package does not start it for you.

## Building a chat UI

`session.chat` holds what a chat screen shows: conversation summaries
(`ConversationSummary`) and threads of `ThreadMessage`s. Helpers for turning
those into a UI are in `@meshtastic/web-sdk/messaging`:

- **Conversation lists:** `buildSidebarConversations` turns summaries and
  channels into sidebar rows; `filterConversations` with `sidebarAccessors`
  sorts, searches and filters them; `createRowStabilizer` keeps unchanged
  rows identical between renders.
- **Message display:** `excerpt` for previews, `reactionKey` to group
  reactions by emoji, `relayNodeLabel` and `shownRelayNode` to name the node
  that relayed a message.
- **The composer:** `composerText`, `applyComposerEdit`, `insertMention` and
  `deleteMention` edit text that holds @mentions, showing names while
  keeping the node numbers the radio sends; `composerMentionQuery` finds the
  mention being typed and `matchMentionCandidates` suggests nodes for it.

Parsing mentions out of message text (`parseMentions`, `mentionsToText`,
`textMentionsNode`) needs no UI, so those are in the root entry.

## Testing

`@meshtastic/web-sdk/testing` exports test doubles that work with any test
runner: `FakeKmpClient`, a scripted stand-in for the Kotlin client that you
can hand to `MeshSession`, and `interceptAdmin` to answer its admin requests.

`@meshtastic/web-sdk/testing/browser-devices` exports fake Web Serial and Web
Bluetooth devices (`installSerial`, `installBluetooth`, `FakeRadio`) that the
real transports can connect to. They use [Vitest](https://vitest.dev)'s
`vi.fn`, so that entry, and only that entry, needs Vitest installed.

## License

GPL-3.0-only
