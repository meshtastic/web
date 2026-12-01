import type { ConversationRowView } from "@components/Messages/ConversationRow.tsx";
import {
  type ChatTab,
  type ChatTabs,
  isPrimaryTab,
  PRIMARY_TAB,
} from "@core/navigation/chatTabs.ts";
import type { ChatTabView } from "./ChatTabs.tsx";

export const chatTabKey = (tab: ChatTab) => `${tab.type}:${tab.chatId}`;

/** A node the directory knows, for a DM tab with no messages yet. */
export interface ChatTabPeer {
  readonly num: number;
  readonly name: string;
  readonly initials: string;
}

/**
 * The strip's tabs: Primary first, then the stored ones still around (a
 * deleted channel or forgotten node drops out). Each takes its name and
 * unread count from its conversation row; a DM with no messages yet has
 * none, so it's drawn from the directory. Pure.
 */
export const chatTabViews = (
  stored: ChatTabs,
  rows: readonly ConversationRowView[],
  peer: (num: number) => ChatTabPeer | undefined,
  primaryTitle: string,
): readonly ChatTabView[] => {
  const byKey = new Map(rows.map((row) => [chatTabKey(row.route), row]));
  return [PRIMARY_TAB, ...stored].flatMap((stored): ChatTabView[] => {
    const tab: ChatTab = { type: stored.type, chatId: stored.chatId };
    const key = chatTabKey(tab);
    const pinned = isPrimaryTab(tab);
    const row = byKey.get(key);
    if (row) {
      return [
        {
          key,
          tab,
          title: row.title,
          kind: row.kind,
          initials: row.initials,
          ...(row.nodeNum === undefined ? {} : { nodeNum: row.nodeNum }),
          unread: row.unread,
          muted: row.muted,
          pinned,
        },
      ];
    }
    const node = tab.type === "direct" ? peer(tab.chatId) : undefined;
    if (node) {
      return [
        {
          key,
          tab,
          title: node.name,
          kind: "dm",
          initials: node.initials,
          nodeNum: node.num,
          unread: 0,
          muted: false,
          pinned: false,
        },
      ];
    }
    return pinned
      ? [
          {
            key,
            tab,
            title: primaryTitle,
            kind: "channel",
            initials: "#",
            unread: 0,
            muted: false,
            pinned,
          },
        ]
      : [];
  });
};
