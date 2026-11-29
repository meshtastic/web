# connect-http

Connects to a radio over its HTTP API by IP address or host name, then shows
the radio's own node (name, id, hardware, firmware, battery) and the link's
state as it changes, including the SDK's reconnect attempts.

```sh
pnpm --filter connect-http dev
```

**Browsers:** any modern browser. The radio needs Wi-Fi turned on and you
need its address. For HTTPS, open `https://<radio address>` in a tab and
accept its self-signed certificate before connecting. Chromium may also ask
for permission to reach devices on your local network.
