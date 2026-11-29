import { create, toBinary } from "@bufbuild/protobuf";
import { Result } from "better-result";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as clientModule from "./client.ts";
import {
  connect,
  connectClient,
  ConnectError,
  DEFAULT_CONNECT_TIMEOUT_MS,
  type MeshConnection,
} from "./connect.ts";
import { Protobuf } from "./protobuf.ts";
import { FakeKmpClient, state } from "./testing/fakeClient.ts";

vi.mock("./client.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./client.ts")>()),
  createHttpClient: vi.fn(),
  createSerialClient: vi.fn(),
  createBluetoothClient: vi.fn(),
}));

function loraFrame(region: Protobuf.Config.Config_LoRaConfig_RegionCode) {
  return toBinary(
    Protobuf.Mesh.FromRadioSchema,
    create(Protobuf.Mesh.FromRadioSchema, {
      payloadVariant: {
        case: "config",
        value: create(Protobuf.Config.ConfigSchema, {
          payloadVariant: {
            case: "lora",
            value: create(Protobuf.Config.Config_LoRaConfigSchema, { region }),
          },
        }),
      },
    }),
  );
}

/** A client whose handshake starts but never finishes on its own. */
function stalledClient(): FakeKmpClient {
  const kmp = new FakeKmpClient();
  kmp.connect = async () => {
    kmp.connects.push(Date.now());
    kmp.setState(state("connecting"));
    kmp.setState(state("configuring"));
  };
  return kmp;
}

function namedError(name: string, message = name): Error {
  const error = new Error(message);
  error.name = name;
  return error;
}

function expectErr(result: Result<MeshConnection, ConnectError>): ConnectError {
  if (Result.isOk(result)) throw new Error("expected the connect to fail");
  expect(result.error).toBeInstanceOf(ConnectError);
  return result.error;
}

function expectOk(
  result: Result<MeshConnection, ConnectError>,
): MeshConnection {
  if (Result.isError(result)) throw result.error;
  return result.value;
}

describe("connectClient", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("resolves once the handshake finishes", async () => {
    const kmp = new FakeKmpClient();

    const connection = expectOk(await connectClient(kmp));

    expect(kmp.connects).toHaveLength(1);
    expect(connection.device.isConfigured.value).toBe(true);
    expect(connection.session.kmp).toBe(kmp);
    expect(connection.nodes).toBe(connection.session.nodes);
    expect(connection.channels).toBe(connection.session.channels);
    expect(connection.chat).toBe(connection.session.chat);
    expect(connection.config).toBe(connection.session.config);
  });

  it("waits past connect() for a handshake that finishes later", async () => {
    const kmp = stalledClient();

    const pending = connectClient(kmp);
    await vi.waitFor(() => expect(kmp.connects).toHaveLength(1));
    kmp.setState(state("connected"));

    expectOk(await pending);
  });

  it("keeps the config the radio sent during the handshake", async () => {
    const kmp = new FakeKmpClient();
    const RegionCode = Protobuf.Config.Config_LoRaConfig_RegionCode;
    kmp.connect = async () => {
      kmp.setState(state("configuring"));
      kmp.emitFrame(loraFrame(RegionCode.EU_868));
      kmp.setState(state("connected"));
    };

    const connection = expectOk(await connectClient(kmp));

    expect(connection.configEditor.radio.value.lora?.region).toBe(
      RegionCode.EU_868,
    );
  });

  it("fails with the SDK's kind when connect() rejects", async () => {
    const kmp = new FakeKmpClient();
    kmp.connectError = namedError("serial-busy", "Port is in use");

    const error = expectErr(await connectClient(kmp));

    expect(error.kind).toBe("serial-busy");
    expect(error.message).toBe("Port is in use");
    expect(error.cause).toBe(kmp.connectError);
  });

  it("fails when the SDK reports the handshake failed", async () => {
    const kmp = stalledClient();

    const pending = connectClient(kmp);
    await vi.waitFor(() => expect(kmp.connects).toHaveLength(1));
    kmp.setState(
      state("failed", { errorKind: "protocol", error: "Bad frame" }),
    );

    const error = expectErr(await pending);
    expect(error.kind).toBe("protocol");
    expect(error.message).toBe("Bad frame");
  });

  it("fails when the link drops before the handshake finishes", async () => {
    const kmp = stalledClient();

    const pending = connectClient(kmp);
    await vi.waitFor(() => expect(kmp.connects).toHaveLength(1));
    kmp.setState(state("disconnected"));

    expect(expectErr(await pending).kind).toBe("transport");
  });

  it("times out a handshake that never finishes", async () => {
    vi.useFakeTimers();
    const kmp = stalledClient();

    const pending = connectClient(kmp, { timeoutMs: 5_000 });
    await vi.advanceTimersByTimeAsync(5_000);

    const error = expectErr(await pending);
    expect(error.kind).toBe("handshake-timeout");
    expect(kmp.disconnects).toHaveLength(1);
  });

  it("times out after the default when no timeout is given", async () => {
    vi.useFakeTimers();
    const kmp = stalledClient();

    const pending = connectClient(kmp);
    await vi.advanceTimersByTimeAsync(DEFAULT_CONNECT_TIMEOUT_MS - 1);
    expect(kmp.disconnects).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);

    expect(expectErr(await pending).kind).toBe("handshake-timeout");
  });

  it("stops and disconnects when aborted mid-handshake", async () => {
    const kmp = stalledClient();
    const controller = new AbortController();

    const pending = connectClient(kmp, { signal: controller.signal });
    await vi.waitFor(() => expect(kmp.connects).toHaveLength(1));
    controller.abort();

    expect(expectErr(await pending).kind).toBe("aborted");
    expect(kmp.disconnects).toHaveLength(1);
  });

  it("never opens the radio when already aborted", async () => {
    const kmp = new FakeKmpClient();

    const error = expectErr(
      await connectClient(kmp, { signal: AbortSignal.abort() }),
    );

    expect(error.kind).toBe("aborted");
    expect(kmp.connects).toHaveLength(0);
  });

  it("releases the radio after a failed connect", async () => {
    const kmp = new FakeKmpClient();
    kmp.connectError = namedError("transport");

    expectErr(await connectClient(kmp));

    expect(kmp.disconnects).toHaveLength(1);
  });

  it("disconnects once, however often disconnect() is called", async () => {
    const kmp = new FakeKmpClient();
    const connection = expectOk(await connectClient(kmp));

    await Promise.all([connection.disconnect(), connection.disconnect()]);
    await connection.disconnect();

    expect(kmp.disconnects).toHaveLength(1);
    expect(connection.device.isConfigured.value).toBe(false);
  });
});

describe("connect", () => {
  let kmp: FakeKmpClient;

  beforeEach(() => {
    kmp = new FakeKmpClient();
    vi.mocked(clientModule.createHttpClient).mockResolvedValue(kmp);
    vi.mocked(clientModule.createSerialClient).mockResolvedValue(kmp);
    vi.mocked(clientModule.createBluetoothClient).mockResolvedValue(kmp);
  });

  it("opens an HTTP radio at its address", async () => {
    expectOk(await connect({ transport: "http", address: "192.168.1.20/" }));

    expect(clientModule.createHttpClient).toHaveBeenCalledWith(
      "http://192.168.1.20",
      true,
      undefined,
    );
  });

  it("opens an HTTPS radio when asked for TLS", async () => {
    expectOk(
      await connect({
        transport: "http",
        address: " meshtastic.local ",
        tls: true,
        allowLocalNetworkPrompt: false,
      }),
    );

    expect(clientModule.createHttpClient).toHaveBeenCalledWith(
      "https://meshtastic.local",
      false,
      undefined,
    );
  });

  it("opens a serial radio on the picked port", async () => {
    const port = {} as SerialPort;

    expectOk(await connect({ transport: "serial", port }));

    expect(clientModule.createSerialClient).toHaveBeenCalledWith(
      { port },
      undefined,
    );
  });

  it("opens a Bluetooth radio on the picked device", async () => {
    const device = {} as BluetoothDevice;

    expectOk(await connect({ transport: "bluetooth", device }));

    expect(clientModule.createBluetoothClient).toHaveBeenCalledWith(
      { device },
      undefined,
    );
  });

  it("fails when the client cannot be created", async () => {
    const cause = new Error("chunk failed to load");
    vi.mocked(clientModule.createSerialClient).mockRejectedValue(cause);

    const error = expectErr(
      await connect({ transport: "serial", port: {} as SerialPort }),
    );

    expect(error.kind).toBe("transport");
    expect(error.cause).toBe(cause);
  });

  it("creates no client when already aborted", async () => {
    const error = expectErr(
      await connect({
        transport: "http",
        address: "10.0.0.1",
        signal: AbortSignal.abort(),
      }),
    );

    expect(error.kind).toBe("aborted");
    expect(clientModule.createHttpClient).not.toHaveBeenCalled();
  });
});
