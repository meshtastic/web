import { conversationFor } from "./chat.ts";
import { BROADCAST_NUM } from "./packets.ts";
import { describe, expect, it } from "vitest";

const PEER = 2;

describe("conversationFor", () => {
  it("files DMs under the peer and broadcasts under the channel", () => {
    expect(conversationFor(PEER, 3)).toEqual({
      key: { kind: "direct", peer: PEER },
      to: PEER,
      type: "direct",
    });
    expect(conversationFor("broadcast", 3)).toEqual({
      key: { kind: "channel", channel: 3 },
      to: BROADCAST_NUM,
      type: "broadcast",
    });
  });
});
