import { describe, expect, it } from "vitest";
import type { ConversationRowView } from "./ConversationRow.tsx";
import { chatTabViews } from "./chatTabViews.ts";

const row = (
  over: Partial<ConversationRowView> & Pick<ConversationRowView, "route">,
): ConversationRowView => ({
  id: `${over.route.type}:${over.route.chatId}`,
  kind: over.route.type === "broadcast" ? "channel" : "dm",
  title: "Row",
  initials: "#",
  online: false,
  favorite: false,
  muted: false,
  unread: 0,
  ...over,
});

const noPeer = () => undefined;

describe("chatTabViews", () => {
  it("gives each tab its conversation's unread count", () => {
    const views = chatTabViews(
      [
        { type: "direct", chatId: 7, usedAt: 1 },
        { type: "broadcast", chatId: 2, usedAt: 2 },
      ],
      [
        row({
          route: { type: "broadcast", chatId: 0 },
          title: "Primary",
          unread: 4,
        }),
        row({
          route: { type: "direct", chatId: 7 },
          title: "Ridge",
          unread: 3,
        }),
        row({
          route: { type: "broadcast", chatId: 2 },
          title: "Hikers",
          unread: 12,
          muted: true,
        }),
      ],
      noPeer,
      "Primary",
    );
    expect(
      views.map(({ title, unread, muted }) => ({ title, unread, muted })),
    ).toEqual([
      { title: "Primary", unread: 4, muted: false },
      { title: "Ridge", unread: 3, muted: false },
      { title: "Hikers", unread: 12, muted: true },
    ]);
  });

  it("draws a new DM from the directory and drops tabs that are gone", () => {
    const views = chatTabViews(
      [
        { type: "direct", chatId: 9, usedAt: 1 },
        { type: "broadcast", chatId: 5, usedAt: 2 },
      ],
      [],
      (num) =>
        num === 9 ? { num, name: "Valley", initials: "VAL" } : undefined,
      "Primary",
    );
    expect(views.map((view) => [view.title, view.unread])).toEqual([
      ["Primary", 0],
      ["Valley", 0],
    ]);
    expect(views[0]?.pinned).toBe(true);
  });
});
