import { describe, expect, it } from "vitest";
import {
  IDLE_SAVE,
  isRestartingFromSave,
  isSaving,
  nextSaveProgress,
  type SaveProgress,
  type SaveProgressEvent,
} from "./saveProgress.ts";

const run = (...events: SaveProgressEvent[]): SaveProgress =>
  events.reduce(nextSaveProgress, IDLE_SAVE);

const send: SaveProgressEvent = { type: "send" };
const sent: SaveProgressEvent = { type: "sent", restarts: true };
const link = (
  value: "up" | "loading" | "down" | "failed",
): SaveProgressEvent => ({
  type: "link",
  link: value,
});

describe("nextSaveProgress", () => {
  it("follows a save through the radio's restart and reconnect", () => {
    expect(run(send).stage).toBe("sending");
    expect(run(send, sent).stage).toBe("restarting");
    expect(run(send, sent, link("up")).stage).toBe("restarting");
    expect(run(send, sent, link("down")).stage).toBe("reconnecting");
    expect(run(send, sent, link("down"), link("loading")).stage).toBe(
      "loading",
    );
    expect(
      run(send, sent, link("down"), link("loading"), link("up")).stage,
    ).toBe("saved");
    expect(
      run(send, sent, link("down"), link("loading"), link("up"), {
        type: "dismiss",
      }),
    ).toEqual(IDLE_SAVE);
  });

  it("is saved straight away when nothing restarts", () => {
    expect(run(send, { type: "sent", restarts: false }).stage).toBe("saved");
  });

  it("is saved when the radio applied the changes without dropping", () => {
    expect(run(send, sent, { type: "restartNotSeen" }).stage).toBe("saved");
    // Too late once the drop came.
    expect(
      run(send, sent, link("down"), { type: "restartNotSeen" }).stage,
    ).toBe("reconnecting");
  });

  it("leaves a drop during sending to the send's own result", () => {
    expect(run(send, link("down")).stage).toBe("sending");
    expect(run(send, link("down"), { type: "notSent" })).toEqual(IDLE_SAVE);
  });

  it("says the radio is away when reconnecting fails or takes too long", () => {
    expect(run(send, sent, link("down"), link("failed")).stage).toBe(
      "unreachable",
    );
    expect(
      run(send, sent, link("down"), { type: "reconnectTimedOut" }).stage,
    ).toBe("unreachable");
    // Settings streaming in is progress, not a stall.
    expect(
      run(send, sent, link("loading"), { type: "reconnectTimedOut" }).stage,
    ).toBe("loading");
  });

  it("only counts a save that's under way as saving", () => {
    expect(isSaving(run(send))).toBe(true);
    expect(isSaving(run(send, sent, link("down")))).toBe(true);
    expect(isSaving(run(send, { type: "sent", restarts: false }))).toBe(false);
    expect(isRestartingFromSave(run(send))).toBe(false);
    expect(isRestartingFromSave(run(send, sent))).toBe(true);
  });
});
