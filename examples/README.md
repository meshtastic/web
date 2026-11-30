# Examples

Small browser apps built on [`@meshtastic/web-sdk`](../packages/web-sdk).
Each one is a single TypeScript file with plain DOM code and no framework,
meant to be read from top to bottom.

| Example | Transport | What it shows |
| --- | --- | --- |
| [`connect-http`](./connect-http) | HTTP | Connect by IP address; show the radio's own node and live connection state |
| [`serial-chat`](./serial-chat) | Web Serial | List channels; send and receive messages on the primary channel |
| [`bluetooth-nodes`](./bluetooth-nodes) | Web Bluetooth | A live list of heard nodes: name, id, last heard, SNR, battery |
| [`read-config`](./read-config) | any | Read the LoRa region, modem preset and device role |
| [`direct-message`](./direct-message) | Web Serial | Send a direct message and follow its delivery state |

## Prerequisites

- Node.js 24 and [pnpm](https://pnpm.io)
- A Meshtastic radio, plugged in over USB, in Bluetooth range, or on your
  network

## Running one

From the repository root:

```sh
pnpm install
pnpm --filter serial-chat dev
```

Then open the URL Vite prints (`http://localhost:5173`). Swap `serial-chat`
for any example's name. `pnpm --filter serial-chat build` type-checks it and
builds it into its `dist/` folder.

## Browser support

- **Web Serial and Web Bluetooth** work only in Chromium-based browsers
  (Chrome, Edge, Opera), not in Firefox or Safari.
- **HTTP** works in any modern browser, but the radio needs Wi-Fi turned on
  and you need its IP address. With HTTPS, the radio's certificate is
  self-signed: open `https://<radio address>` in a tab and accept it first.
  A page served over `https://` can't reach a radio over plain `http://`.
- All three need a secure context. `localhost`, where the dev server runs,
  counts as one.

## The patterns they share

- `connect()` resolves once the radio has finished sending its config, nodes
  and channels, with a `Result` instead of throwing: check `isErr()` first.
- Device pickers (`requestSerialPort`, `requestBluetoothDevice`) only open
  from a click, and only before anything else is awaited in that handler.
- A signal's `subscribe` reports changes only, so each example renders the
  current `value` once, then subscribes, and keeps the unsubscribe functions
  to call when it disconnects.
- Names and messages come from anyone on the mesh, so they go into the page
  with `textContent`, never `innerHTML`.

## License

GPL-3.0-only, like the rest of this repository.
