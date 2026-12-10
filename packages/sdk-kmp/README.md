# @meshtastic/sdk-kmp

The [Kotlin Multiplatform meshtastic-sdk](https://github.com/meshtastic/meshtastic-sdk)
compiled to JavaScript, plus the small Kotlin/JS facade the web client talks to.
The SDK owns all mesh and connection behaviour (handshake, connection state,
auto-reconnect, node DB, admin); this package owns only the glue:

- `src/jsMain/kotlin/org/meshtastic/sdk/js/Client.kt`: the `@JsExport` surface
  (`createHttpClient`, `createSerialClient`, `createBluetoothClient`,
  `MeshtasticClient`, `ConnectionStateJs`). Only plain objects, `Promise`s,
  `Uint8Array`s and unsubscribe functions cross into TypeScript; protobuf
  messages cross as bytes and are decoded with `@meshtastic/protobufs`.
  Sends return a `SendHandleJs` (the packet id now, the outcome later). Packet ids
  and node numbers cross unsigned, the form `@meshtastic/protobufs` decodes them
  in, so a sent packet's id equals the `request_id` of its routing ACK.
- `Storage.kt` and `BoundedStorage.kt`: `createBrowserStorage`, the SDK's
  SQLDelight storage running SQLite in a web worker (one database per radio),
  which keeps the node DB, config bundle, channels and heartbeats across
  sessions. Every storage call is bounded by a timeout; a backend that fails
  or hangs degrades to in-memory instead of stalling the client. The web side
  starts the workers in `apps/web/src/core/kmp/browserStorage.ts` and
  `sqliteWorker.ts`.
- Browser transports implementing the SDK's `RadioTransport`: `HttpTransport.kt`
  (device HTTP API with Chrome Local Network Access handling in `Lna.kt`),
  `WebSerialTransport.kt` (stream framing from `Framing.kt`) and
  `WebBluetoothTransport.kt` (the Meshtastic GATT service). Neither prompts:
  `requestPort` / `requestDevice` are the web client's job, inside a click
  handler, and the chosen handle is passed to the factory; every automatic
  connect and reconnect reopens through `navigator.serial.getPorts()` (matched
  on the saved USB ids) or `navigator.bluetooth.getDevices()`. The SDK's
  `BleTransport` (Kable) is not used because `transport-ble` has no `js`
  target in the published artifacts.

## Tests

```bash
pnpm --filter @meshtastic/sdk-kmp test
```

runs the `jsTest` suite on Node (`./gradlew jsNodeTest`): the frame assembler
and both transports against scripted `navigator.serial` / `navigator.bluetooth`
fakes.

## Prerequisites

- **JDK 21.** On macOS: `brew install openjdk@21` and
  `export JAVA_HOME=/opt/homebrew/opt/openjdk@21`. The Gradle wrapper is
  committed; Gradle itself is downloaded on first use.
- Node.js on `PATH` (already required by the workspace); the Kotlin build and
  the SDK's `js` target use it for their own tooling.

## Building

```bash
pnpm --filter @meshtastic/sdk-kmp build
```

runs `./gradlew jsBrowserProductionLibraryDistribution` and copies the ES
modules and `sdk-kmp.d.mts` into `dist/`, which the workspace consumes as
`@meshtastic/sdk-kmp`. `apps/web`'s `predev` and `prebuild` hooks run
`ensure-dist`, which only builds when `dist/` is missing, so `pnpm dev` works
from a clean checkout once JDK 21 is installed.

## SDK version

The SDK version is pinned once, in `gradle.properties`:

```properties
meshtasticSdkVersion=0.8.0
```

`build.gradle.kts` resolves `org.meshtastic:sdk-core` and
`org.meshtastic:sdk-storage-sqldelight` at that version from Maven Central
(Gradle picks their `js` variants). To move to a newer SDK release, change the
property; a release that changes an API the facade uses fails this package's
build, so fix the facade in the same change.

The `sqliteWorkerCore` task extracts `sqlite-opfs-worker-core.mjs` from the
`sdk-storage-sqldelight` artifact; `build` copies it into `dist/` as the
`@meshtastic/sdk-kmp/sqlite-worker-core` export.
