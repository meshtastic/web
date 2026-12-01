import { describe, expect, it } from "vitest";
import {
  type ChatTabs,
  closeChatTab,
  MAX_CHAT_TABS,
  openChatTab,
  PRIMARY_TAB,
  parseChatTabsByRadio,
  tabAfterClosing,
} from "./chatTabs.ts";

const dm = (chatId: number) => ({ type: "direct", chatId }) as const;
const channel = (chatId: number) => ({ type: "broadcast", chatId }) as const;

const openAll = (count: number): ChatTabs =>
  Array.from({ length: count }, (_, i) => i + 1).reduce<ChatTabs>(
    (tabs, id) => openChatTab(tabs, dm(id), id),
    [],
  );

describe("openChatTab", () => {
  it("adds a new conversation at the end", () => {
    const tabs = openChatTab(openChatTab([], dm(5), 1), channel(2), 2);
    expect(tabs).toEqual([
      { ...dm(5), usedAt: 1 },
      { ...channel(2), usedAt: 2 },
    ]);
  });

  it("marks an open tab used without moving it", () => {
    const tabs = openChatTab(openAll(3), dm(1), 99);
    expect(tabs.map((tab) => tab.chatId)).toEqual([1, 2, 3]);
    expect(tabs[0]?.usedAt).toBe(99);
  });

  it("never stores Primary, which is always the first tab", () => {
    expect(openChatTab([], PRIMARY_TAB, 1)).toEqual([]);
  });

  it("keeps the strip to the limit, closing the least recently used", () => {
    // Primary plus 7 stored tabs fill the strip.
    let tabs = openAll(MAX_CHAT_TABS - 1);
    tabs = openChatTab(tabs, dm(1), 50); // 1 is now the most recent
    tabs = openChatTab(tabs, dm(100), 51);
    expect(tabs).toHaveLength(MAX_CHAT_TABS - 1);
    expect(tabs.map((tab) => tab.chatId)).toEqual([1, 3, 4, 5, 6, 7, 100]);
  });
});

describe("closeChatTab", () => {
  it("removes the conversation", () => {
    expect(closeChatTab(openAll(3), dm(2)).map((tab) => tab.chatId)).toEqual([
      1, 3,
    ]);
  });
});

describe("tabAfterClosing", () => {
  const strip = [PRIMARY_TAB, dm(1), dm(2), dm(3)];

  it("moves to the tab on the right", () => {
    expect(tabAfterClosing(strip, dm(2))).toEqual(dm(3));
  });

  it("moves to the left from the last tab", () => {
    expect(tabAfterClosing(strip, dm(3))).toEqual(dm(2));
  });
});

describe("parseChatTabsByRadio", () => {
  it("keeps valid tabs per radio, dropping malformed ones, duplicates and Primary", () => {
    expect(
      parseChatTabsByRadio({
        "42": [
          { ...dm(1), usedAt: 1 },
          { ...dm(1), usedAt: 2 },
          { ...PRIMARY_TAB, usedAt: 3 },
          { type: "group", chatId: 2, usedAt: 4 },
          { ...dm(-1), usedAt: 5 },
          { ...channel(3) },
        ],
        notANode: [{ ...dm(9), usedAt: 1 }],
        "7": "nope",
      }),
    ).toEqual({ "42": [{ ...dm(1), usedAt: 1 }] });
  });

  it("keeps only the most recently used under the limit", () => {
    const stored = Array.from({ length: 10 }, (_, i) => ({
      ...dm(i + 1),
      usedAt: i,
    }));
    const tabs = parseChatTabsByRadio({ "42": stored })[42] ?? [];
    expect(tabs).toHaveLength(MAX_CHAT_TABS - 1);
    expect(tabs[0]?.chatId).toBe(4);
  });

  it("treats anything else as no tabs", () => {
    expect(parseChatTabsByRadio(undefined)).toEqual({});
    expect(parseChatTabsByRadio([1, 2])).toEqual({});
  });
});
