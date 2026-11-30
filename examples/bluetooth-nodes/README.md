# bluetooth-nodes

Connects to a radio over Bluetooth and keeps a live table of the nodes it has
heard: name, node id, when it was last heard, SNR and battery level, most
recent first.

```sh
pnpm --filter bluetooth-nodes dev
```

**Browsers:** Chromium-based only (Chrome, Edge, Opera), which provide Web
Bluetooth. The picker lists only radios advertising the Meshtastic service.
