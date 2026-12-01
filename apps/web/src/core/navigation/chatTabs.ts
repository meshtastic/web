import type { LastConversation } from "./lastConversation.ts";

/**
 * Open conversations as tabs. The primary channel is always the first tab
 * and can't be closed, so it isn't stored; the rest are, with when each was
 * last used, so the least recently used one gives way at the limit. Pure.
 */

/** A conversation, as the route names it. */
export type ChatTab = LastConversation;

/** A stored tab: the conversation and when it was last open (epoch ms). */
export interface StoredChatTab extends ChatTab {
  readonly usedAt: number;
}

/** Stored tabs after Primary, in strip order. */
export type ChatTabs = readonly StoredChatTab[];

/** Each radio's tabs, keyed by the radio's node number. */
export type ChatTabsByRadio = Readonly<Record<number, ChatTabs>>;

/** Tabs in the strip, Primary included. */
export const MAX_CHAT_TABS = 8;

export const PRIMARY_TAB: ChatTab = { type: "broadcast", chatId: 0 };

export const isSameTab = (a: ChatTab, b: ChatTab): boolean =>
  a.type === b.type && a.chatId === b.chatId;

export const isPrimaryTab = (tab: ChatTab): boolean =>
  isSameTab(tab, PRIMARY_TAB);

/**
 * Opens `tab`, or marks it used if it's already open. A new tab goes at
 * the end; past the limit the least recently used tab closes, never the
 * one being opened.
 */
export const openChatTab = (
  tabs: ChatTabs,
  tab: ChatTab,
  now: number,
): ChatTabs => {
  if (isPrimaryTab(tab)) {
    return tabs;
  }
  const opened: StoredChatTab = {
    type: tab.type,
    chatId: tab.chatId,
    usedAt: now,
  };
  if (tabs.some((open) => isSameTab(open, tab))) {
    return tabs.map((open) => (isSameTab(open, tab) ? opened : open));
  }
  const next = [...tabs, opened];
  if (next.length < MAX_CHAT_TABS) {
    return next;
  }
  const oldest = tabs.reduce((a, b) => (b.usedAt < a.usedAt ? b : a));
  return next.filter((open) => open !== oldest);
};

export const closeChatTab = (tabs: ChatTabs, tab: ChatTab): ChatTabs =>
  tabs.filter((open) => !isSameTab(open, tab));

/**
 * Where to go after closing `closed` from the strip `strip` (Primary
 * first): the tab to its right, else the one to its left.
 */
export const tabAfterClosing = (
  strip: readonly ChatTab[],
  closed: ChatTab,
): ChatTab => {
  const index = strip.findIndex((tab) => isSameTab(tab, closed));
  return strip[index + 1] ?? strip[index - 1] ?? PRIMARY_TAB;
};

const isStoredChatTab = (value: unknown): value is StoredChatTab => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { type, chatId, usedAt } = value as Record<string, unknown>;
  return (
    (type === "direct" || type === "broadcast") &&
    typeof chatId === "number" &&
    Number.isInteger(chatId) &&
    chatId >= 0 &&
    typeof usedAt === "number" &&
    Number.isFinite(usedAt)
  );
};

/**
 * Stored tabs per radio. Malformed entries, duplicates and Primary are
 * dropped, and only the most recently used fit under the limit.
 */
export const parseChatTabsByRadio = (value: unknown): ChatTabsByRadio => {
  if (typeof value !== "object" || value === null) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value).flatMap(([nodeNum, stored]) => {
      if (!/^\d+$/.test(nodeNum) || !Array.isArray(stored)) {
        return [];
      }
      const tabs: StoredChatTab[] = [];
      for (const tab of stored) {
        if (
          isStoredChatTab(tab) &&
          !isPrimaryTab(tab) &&
          !tabs.some((open) => isSameTab(open, tab))
        ) {
          tabs.push({ type: tab.type, chatId: tab.chatId, usedAt: tab.usedAt });
        }
      }
      const keep = new Set(
        [...tabs]
          .sort((a, b) => b.usedAt - a.usedAt)
          .slice(0, MAX_CHAT_TABS - 1),
      );
      return [[nodeNum, tabs.filter((tab) => keep.has(tab))]];
    }),
  );
};
