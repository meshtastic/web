import { create } from "@bufbuild/protobuf";
import { ConfigEditor, type ConfigEditorIo } from "@core/kmp/configEditor.ts";
import { Protobuf } from "@core/protobuf.ts";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Result } from "better-result";
import { useCallback, useState, useSyncExternalStore } from "react";
import type { UseFormReturn } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import { Bluetooth } from "./Bluetooth.tsx";

const env = vi.hoisted(() => ({
  editor: undefined as unknown as ConfigEditor,
  deviceBluetooth: undefined as
    | Protobuf.Config.Config_BluetoothConfig
    | undefined,
}));

vi.mock("@app/core/hooks/useWaitForConfig", () => ({
  useWaitForConfig: () => {},
}));

vi.mock("@core/stores", () => ({
  useDevice: () => ({
    config: { bluetooth: env.deviceBluetooth },
    getEffectiveConfig: () => env.deviceBluetooth,
  }),
}));

vi.mock("@core/kmp/hooks", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useConfigEditor: () => env.editor,
    useSignal: (signal: {
      value: unknown;
      subscribe: (cb: () => void) => () => void;
    }) =>
      useSyncExternalStore(
        (cb) => signal.subscribe(cb),
        () => signal.value,
      ),
  };
});

/** An editor whose device config the test pushes in. */
const createEditor = () => {
  const listeners = new Set<(config: Protobuf.Config.Config) => void>();
  const io = {
    onConfig: (cb: (config: Protobuf.Config.Config) => void) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    onModuleConfig: () => () => {},
    onChannel: () => () => {},
    onDisconnect: () => () => {},
    commit: async () => Result.ok(undefined),
    send: async () => Result.ok(undefined),
  } as unknown as ConfigEditorIo;
  const editor = new ConfigEditor(io);
  const receive = (bluetooth: Protobuf.Config.Config_BluetoothConfig) => {
    for (const cb of listeners) {
      cb(
        create(Protobuf.Config.ConfigSchema, {
          payloadVariant: { case: "bluetooth", value: bluetooth },
        }),
      );
    }
  };
  return { editor, receive };
};

const bluetooth = (fixedPin: number) =>
  create(Protobuf.Config.Config_BluetoothConfigSchema, {
    enabled: true,
    fixedPin,
  });

/** The Settings page's Reset: the form, then the editor. */
const Page = () => {
  const [form, setForm] = useState<{ reset: () => void }>();
  const [formDirty, setFormDirty] = useState(false);
  const editorDirty = useSyncExternalStore(
    (cb) => env.editor.isDirty.subscribe(cb),
    () => env.editor.isDirty.value,
  );
  const onFormInit = useCallback(
    <T extends object>(methods: UseFormReturn<T>) => {
      setForm({ reset: () => methods.reset() });
      setFormDirty(false);
      methods.subscribe({
        formState: { isDirty: true },
        callback: ({ isDirty }) => setFormDirty(isDirty ?? false),
      });
    },
    [],
  );
  return (
    <>
      <Bluetooth onFormInit={onFormInit} />
      {editorDirty || formDirty ? (
        <button
          type="button"
          onClick={() => {
            form?.reset();
            env.editor.reset();
          }}
        >
          Reset
        </button>
      ) : null}
    </>
  );
};

describe("Bluetooth reset", () => {
  it("clears pending edits in one click after the config reloads", async () => {
    const { editor, receive } = createEditor();
    env.editor = editor;
    env.deviceBluetooth = bluetooth(111111);
    receive(env.deviceBluetooth);
    const { rerender } = render(<Page />);

    // The radio sends its config again (after a save, or a late load).
    env.deviceBluetooth = bluetooth(222222);
    act(() =>
      receive(env.deviceBluetooth as Protobuf.Config.Config_BluetoothConfig),
    );
    rerender(<Page />);
    expect(screen.queryByRole("button", { name: "Reset" })).toBeNull();

    fireEvent.click(screen.getByRole("switch"));
    const reset = await screen.findByRole("button", { name: "Reset" });

    fireEvent.click(reset);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Reset" })).toBeNull(),
    );
  });
});
