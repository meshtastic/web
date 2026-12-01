import { describe, expect, it } from "vitest";
import { parseLastConversations } from "./lastConversation.ts";

describe("parseLastConversations", () => {
  it("keeps well-formed entries keyed by node number", () => {
    expect(
      parseLastConversations({
        "1234": { type: "broadcast", chatId: 2 },
        "5678": { type: "direct", chatId: 99 },
      }),
    ).toEqual({
      1234: { type: "broadcast", chatId: 2 },
      5678: { type: "direct", chatId: 99 },
    });
  });

  it("drops malformed entries and non-objects", () => {
    expect(
      parseLastConversations({
        abc: { type: "broadcast", chatId: 1 },
        "1": { type: "group", chatId: 1 },
        "2": { type: "direct", chatId: -1 },
        "3": { type: "direct", chatId: 1.5 },
        "4": null,
      }),
    ).toEqual({});
    expect(parseLastConversations("nope")).toEqual({});
    expect(parseLastConversations(undefined)).toEqual({});
  });
});
