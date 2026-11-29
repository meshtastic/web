# direct-message

Connects to a radio over USB, lets you pick a node from the radio's node
list, and sends it a direct message. Each message you send shows its delivery
state as acks come back: queued, relayed, acked by the recipient, or failed
with the mesh's reason.

```sh
pnpm --filter direct-message dev
```

**Browsers:** Chromium-based only (Chrome, Edge, Opera), which provide Web
Serial. A direct message needs the recipient to be on the
mesh; one that isn't reachable ends up failed after the radio's retries.
