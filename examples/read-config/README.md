# read-config

Connects over USB, Bluetooth or HTTP (your choice) and shows three settings
read from the radio's config: its LoRa region, its modem preset, and its
device role. It also warns when the region is unset, since a radio won't
transmit until it has one.

```sh
pnpm --filter read-config dev
```

**Browsers:** USB and Bluetooth need a Chromium-based browser (Chrome, Edge,
Opera). HTTP works anywhere, given the radio's address; for HTTPS, accept the
radio's self-signed certificate in a tab first.
