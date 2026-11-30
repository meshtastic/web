# serial-chat

Connects to a radio plugged in over USB, lists its channels, and chats on the
primary channel: every message heard there, plus a box to send one.

```sh
pnpm --filter serial-chat dev
```

**Browsers:** Chromium-based only (Chrome, Edge, Opera), which provide Web
Serial. Only one tab or app can hold the port at a time; close the
Meshtastic web app or CLI first, or the connect fails with `serial-busy`.
