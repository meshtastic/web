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
import { createSerialClient, MeshSession, Types } from "@meshtastic/web-sdk";

// Web Serial only shows its port picker from a user gesture.
connectButton.addEventListener("click", async () => {
  const port = await navigator.serial.requestPort();
  const client = await createSerialClient({ port });
  const session = new MeshSession(client);

  session.nodes.list.subscribe((nodes) => {
    console.log(`${nodes.length} nodes in the mesh`);
  });
  session.chat.messages(Types.ChannelNumber.Primary).subscribe((messages) => {
    console.log(messages.at(-1)?.text);
  });

  // Wait for the handshake to finish before sending.
  const stop = session.device.isConfigured.subscribe(async (configured) => {
    if (!configured) return;
    stop();
    const sent = await session.chat.sendText({
      text: "Hello mesh",
      destination: "broadcast",
      channel: Types.ChannelNumber.Primary,
    });
    if (sent.isErr()) console.error(sent.error);
  });

  await client.connect();
});
```

`createHttpClient(url, allowPrompt)` and `createBluetoothClient({ device })`
open the other transports the same way. When you are done, call
`session.disconnect()` and then `session.close()`.

After the link drops, the SDK tries to reconnect 10 times before giving up.
Each `create*Client` takes a `CreateClientOptions` as its last argument to
change that:

```ts
const client = await createSerialClient({ port }, undefined, {
  maxReconnectAttempts: 3,
});
```

Each signal has `value`, `peek()` and `subscribe(listener)`; `subscribe`
fires on changes only, not with the current value. Fallible calls return
[`better-result`](https://github.com/dmmulroy/better-result) `Result`s.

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
