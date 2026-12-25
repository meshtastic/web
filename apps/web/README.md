# Meshtastic Web

The official [Meshtastic](https://meshtastic.org) web client: a React app that connects to a radio over its HTTP API, Web Serial or Web Bluetooth. It can be used hosted, self-hosted, or served from a node.

**[Open the hosted client](https://client.meshtastic.org)**

This is the `apps/web` package of the Meshtastic Web monorepo. For how the client talks to radios through the Kotlin meshtastic-sdk, and for setup and contribution guides, see the [repository README](../../README.md).

## Self-host

The client is a static site: every connection to a radio goes straight from the browser to the radio, so the server only hands out files. You can serve it with the published container image or from the static build attached to each release.

### Run the container

The image serves the build with nginx on port 8080. It works with any OCI-compatible runtime, such as [Docker](https://www.docker.com/) or [Podman](https://podman.io/).

```bash
# With Docker
docker run -d -p 8080:8080 --restart always --name Meshtastic-Web ghcr.io/meshtastic/web

# With Podman
podman run -d -p 8080:8080 --restart always --name Meshtastic-Web ghcr.io/meshtastic/web
```

Then open http://localhost:8080. Without a tag the image is `latest`, the newest stable release. To stay on a version, use a release tag such as `ghcr.io/meshtastic/web:2.8.3`, or `:2.8` to take patch releases only. See [Releases](#releases) for every tag.

To update, pull the image and recreate the container:

```bash
docker pull ghcr.io/meshtastic/web
docker rm -f Meshtastic-Web
docker run -d -p 8080:8080 --restart always --name Meshtastic-Web ghcr.io/meshtastic/web
```

Saved connections, messages and nodes are kept in each browser, not on the server, so recreating the container loses nothing. They are tied to the address you open the client at: open it at a different host or port and you start empty.

### HTTP or HTTPS

Which connection types work depends on how the browser reaches the client, because browsers allow Bluetooth and USB only on a secure page (HTTPS, or `localhost`).

| How you open the client | Wi-Fi / HTTP to the radio | Bluetooth and USB |
|---|---|---|
| `http://localhost:8080` on the machine running it | Yes | Yes |
| `http://<server>:8080` from another device | Yes | No |
| `https://<your host>` behind a TLS proxy | Yes, see below | Yes |

From an HTTPS page, the radio's address decides what happens:

- **`https://` radio:** the radio uses a self-signed certificate. Open the radio's address in a new tab once and accept the warning; the client walks you through it.
- **`http://` radio:** Chrome and Edge ask for permission to reach your local network. Other browsers block it, so use the radio's `https://` address there.

To serve over HTTPS, put a reverse proxy with a certificate in front of the container. For example, with [Caddy](https://caddyserver.com/), which obtains a certificate itself when the domain name points at the server and the server can be reached on ports 80 and 443:

```caddyfile
meshtastic.example.com {
  reverse_proxy localhost:8080
}
```

### Serving the build yourself

Each GitHub release attaches `build.tar`, the gzipped static build, to serve from your own web server instead of the container. Whatever serves it, or any proxy in front of the container, must keep what the image's [nginx config](./infra/default.conf) does:

- **Send these headers on every response.** Without them the browser keeps messages and nodes in memory only, and they are gone after a reload:

  ```
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: credentialless
  ```

- **Serve `index.html` for any path that isn't a file**, so a reload on a page such as `/messages` works.
- **Serve from the root of the host (`/`).** The build links its files from `/`, so a sub-path such as `/meshtastic/` doesn't work.
- **Don't cache `index.html`.** The other files have content hashes in their names and can be cached for a long time. Caching `index.html` keeps browsers on the old version after an update.

## Releases

- **Versioning:** releases follow Semantic Versioning (`Major.Minor.Patch`) and are tagged on GitHub as `vX.Y.Z`. The client shows the version of the tag it was built from.
- **Image tags:** a stable release publishes `X.Y.Z`, `vX.Y.Z`, `X.Y`, `X` and `latest`; a pre-release publishes only its own version, with and without the leading `v`. Every release also gets an immutable `sha-<short commit>` tag.
- **Nightly builds:** an image is built from `main` every night and tagged `nightly`, plus an immutable `nightly-<version or date>-<sha>` tag for reproducibility.

```bash
docker run -d -p 8080:8080 --restart always --name Meshtastic-Web ghcr.io/meshtastic/web:nightly
```

> [!WARNING]
> Nightly builds are the latest development state. They pass automated tests but may contain breaking changes, aren't guaranteed to be compatible with each other, and aren't recommended for production unless you are testing new features.

If you run into a problem, please report it in the [issue tracker](https://github.com/meshtastic/web/issues).

## Diagnostics

When reporting a bug, attach a diagnostics file. **Download diagnostics** is on the "No radio connected" screen, under a connection's error in the Connections drawer, and in **Settings › Help & documentation › Troubleshooting**. It saves `meshtastic-diagnostics-<time>.txt` with:

- the app version and commit, browser, page protocol, and the connected radio's firmware, board and node count
- one line per saved connection: type, scheme, port, status and last error, without names or addresses
- the recent app and SDK log (the last 2000 lines at debug level and above, whatever the console level). The log survives a page reload and includes uncaught errors
- a summary of recent radio requests: connect attempts, count, median and longest time per request type, and the 20 most recent requests that failed or took 2 seconds or longer (older ones are left out)

Before the file is written, URL hosts, IP addresses, `.local` names, precise coordinates and anything that looks like a key are masked on a best-effort basis. Bare hostnames and short coordinate pairs such as `45.2, -75.1` are not masked. URLs keep their scheme and port (`https://<host>:9443`), since connection bugs often depend on them. Read the file before posting it publicly.

### Traces

The client records radio HTTP requests and connect attempts with [OpenTelemetry](https://opentelemetry.io/), keeping the last 1000 spans in memory. A reload clears them. Map tiles and app assets aren't recorded. Serial and Bluetooth connections get a `connect` span per attempt but no per-request spans. No trace headers are sent to the radio.

**Settings › Help & documentation › Troubleshooting › Traces** saves the spans as `meshtastic-traces-<time>.json`, an OTLP/JSON export request with the same redaction as the diagnostics file. This works the same whether the client is hosted, self-hosted or served from a node: the file is downloaded in the browser, and the client never sends traces anywhere.

To view a file, for example one attached to a bug report, post it to any OTLP/HTTP receiver on your own machine, such as [Jaeger](https://www.jaegertracing.io/). This step only reads the saved file; it doesn't connect to the radio. Port 4318 below belongs to that local Jaeger container, not to the web client's container:

```bash
# Start Jaeger in the background, reachable only from this machine
docker run -d --rm --name jaeger \
  -p 127.0.0.1:16686:16686 -p 127.0.0.1:4318:4318 jaegertracing/jaeger:latest

# Set TRACES to the file you downloaded, then post it
TRACES="$HOME/Downloads/meshtastic-traces-2026-01-01T12-00-00-000Z.json"
curl -X POST -H 'Content-Type: application/json' \
  --data-binary "@$TRACES" http://localhost:4318/v1/traces
```

Then open http://localhost:16686 and search for the `meshtastic-web` service. Run `docker stop jaeger` when you're done. Grafana Tempo and the OpenTelemetry Collector accept the same request on their OTLP/HTTP port.

## Development

From the repository root (see the [repository README](../../README.md#getting-started) for prerequisites, including JDK 21 for the SDK build):

```bash
pnpm install
pnpm --filter meshtastic-web dev       # dev server at http://localhost:3000
pnpm --filter meshtastic-web dev:https # the same over HTTPS (run setup:certs first; needs mkcert)
pnpm --filter meshtastic-web test      # Vitest
pnpm --filter meshtastic-web typecheck # TypeScript
```

### Building and packaging

```bash
pnpm --filter meshtastic-web build         # production build into dist/
pnpm --filter meshtastic-web run package   # gzip the build and write dist/build.tar
```

To build the container image locally, build first, then run from the repository root (the Containerfile's paths are relative to it):

```bash
docker build -t meshtastic-web -f apps/web/infra/Containerfile .
```

## Deployment flow

- **Preview deployments:** every pull request gets a preview deployment on Vercel, so you and reviewers can try the change before it merges.
- **Staging (`web-staging`):** once merged, changes are available at [client.staging.meshtastic.org](https://client.staging.meshtastic.org/) for testing without affecting the production site.
- **Production:** stable releases are promoted to [client.meshtastic.org](https://client.meshtastic.org/), the site most people use to connect to their nodes.

Please read the [contribution guidelines](../../CONTRIBUTING.md) before opening a pull request.
