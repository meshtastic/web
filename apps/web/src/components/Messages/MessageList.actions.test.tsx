import { buildTimeline } from "@core/messaging/messageListView.ts";
import type { ThreadMessage } from "@core/messaging/thread.ts";
import { type Message, MessageState } from "@core/storage/types.ts";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { testEmojiPrefs } from "@app/tests/emojiPrefs.ts";
import { MessageList, type MessageListHandlers } from "./MessageList.tsx";
import { LONG_PRESS_MS } from "./useLongPress.ts";
import { SWIPE_REPLY_PX } from "./useSwipeToReply.ts";

const ME = 1;
const PEER = 7;
const base = new Date(2026, 10, 21, 9, 0).getTime();

const thread = (id: number, from = PEER): ThreadMessage => {
  const message: Message = {
    id,
    from,
    to: from === ME ? PEER : ME,
    channel: 0,
    rxTime: new Date(base + id * 60_000),
    type: "direct",
    text: `message ${id}`,
    state: MessageState.Ack,
  };
  return { message, outgoing: from === ME, reactions: [] };
};

/** Re-renders the list from the last `setup` with new entries. */
let rerenderList: (
  entries: ReturnType<typeof buildTimeline>,
) => void = () => {};

const setup = (threads: readonly ThreadMessage[], touch = false) => {
  const handlers: MessageListHandlers = {
    react: vi.fn(),
    reply: vi.fn(),
    copy: vi.fn(),
    deliveryDetails: vi.fn(),
    retry: vi.fn(),
    retryReaction: vi.fn(),
  };
  const list = (entries: ReturnType<typeof buildTimeline>) => (
    <MessageList
      label="Messages"
      entries={entries}
      variant="channel"
      connected
      sender={(nodeNum) => ({
        nodeNum,
        name: `Node ${nodeNum}`,
        initials: "N7",
      })}
      quoteName={(nodeNum) => `Node ${nodeNum}`}
      nameOf={(nodeNum) => `Node ${nodeNum}`}
      formatTime={(date) => date.toISOString()}
      dayLabel={() => "Today"}
      loadOlder={() => Promise.resolve(0)}
      handlers={handlers}
      emoji={testEmojiPrefs()}
      touch={touch}
      locale="en"
    />
  );
  const { rerender } = render(list(buildTimeline(threads, [])));
  rerenderList = (entries) => rerender(list(entries));
  return handlers;
};

const row = (key: string) => {
  const el = document.getElementById(`msg-${key}`);
  if (!el) {
    throw new Error(`no row ${key}`);
  }
  return el;
};
const item = (key: string) => {
  const li = row(key).closest("li");
  if (!li) {
    throw new Error(`no list item for ${key}`);
  }
  return li;
};
const toolbars = () =>
  screen.queryAllByRole("toolbar", { name: "Message actions" });

describe("MessageList actions bar", () => {
  it("renders one bar for the whole list, on the message whose smiley was clicked", async () => {
    const user = userEvent.setup();
    setup([thread(1), thread(2)]);
    const [first, second] = screen.getAllByRole("button", {
      name: "React or reply to Node 7",
    });
    if (!first || !second) {
      throw new Error("no smiley button");
    }
    expect(toolbars()).toHaveLength(0);

    await user.click(first);
    expect(toolbars()).toHaveLength(1);
    expect(item("7:1")).toHaveAttribute("data-bar-target");
    expect(row("7:1").contains(toolbars()[0] ?? null)).toBe(true);

    await user.click(second);
    expect(toolbars()).toHaveLength(1);
    expect(item("7:1")).not.toHaveAttribute("data-bar-target");
    expect(item("7:2")).toHaveAttribute("data-bar-target");
    expect(row("7:2").contains(toolbars()[0] ?? null)).toBe(true);
  });

  it("pins from the keyboard, focuses the bar, and Escape returns focus", async () => {
    const user = userEvent.setup();
    setup([thread(1), thread(2)]);
    // The second message's smiley button.
    const second = screen.getAllByRole("button", {
      name: "React or reply to Node 7",
    })[1];
    if (!second) {
      throw new Error("no smiley button");
    }
    second.focus();
    await user.keyboard("{Enter}");

    const bar = screen.getByRole("toolbar", { name: "Message actions" });
    expect(row("7:2").contains(bar)).toBe(true);
    expect(bar.parentElement).toHaveAttribute("data-pinned");
    expect(second).toHaveAttribute("aria-expanded", "true");
    expect(
      within(bar).getByRole("button", { name: "React with 👍" }),
    ).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(
      within(bar).getByRole("button", { name: "More actions" }),
    ).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(second).toHaveFocus();
    expect(second).toHaveAttribute("aria-expanded", "false");
    // Closed, not merely unpinned: focus back on the smiley doesn't keep it.
    expect(toolbars()).toHaveLength(0);
  });

  it("opens the bar on a click of the smiley button", async () => {
    const user = userEvent.setup();
    setup([thread(1)]);
    await user.click(
      screen.getByRole("button", { name: "React or reply to Node 7" }),
    );
    expect(
      screen.getByRole("toolbar", { name: "Message actions" }),
    ).toBeInTheDocument();
  });

  it("pins the bar on a long-press", () => {
    vi.useFakeTimers();
    try {
      setup([thread(1), thread(2)]);
      fireEvent.pointerDown(row("7:2"), {
        pointerType: "touch",
        clientX: 10,
        clientY: 10,
      });
      act(() => {
        vi.advanceTimersByTime(LONG_PRESS_MS + 50);
      });
      expect(toolbars()).toHaveLength(1);
      expect(toolbars()[0]?.parentElement).toHaveAttribute("data-pinned");
      expect(row("7:2").contains(toolbars()[0] ?? null)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("stays pinned on its own message until clicked away", async () => {
    const user = userEvent.setup();
    setup([thread(1), thread(2)]);
    const [first, second] = screen.getAllByRole("button", {
      name: "React or reply to Node 7",
    });
    if (!first || !second) {
      throw new Error("no smiley button");
    }
    await user.click(first);
    expect(toolbars()).toHaveLength(1);
    expect(row("7:1").contains(toolbars()[0] ?? null)).toBe(true);

    await user.click(document.body);
    expect(toolbars()[0]?.parentElement).not.toHaveAttribute("data-pinned");
    await user.click(second);
    expect(row("7:2").contains(toolbars()[0] ?? null)).toBe(true);
  });

  it("acts on the bar's message: reply and react", async () => {
    const user = userEvent.setup();
    const handlers = setup([thread(1), thread(2, ME)]);
    await user.click(
      screen.getAllByRole("button", { name: /React or reply/ })[1] ??
        (() => {
          throw new Error("no second smiley");
        })(),
    );
    const bar = screen.getByRole("toolbar", { name: "Message actions" });
    await user.click(within(bar).getByRole("button", { name: "Reply" }));
    expect(handlers.reply).toHaveBeenCalledWith(
      expect.objectContaining({ outgoing: true }),
    );
    await user.click(
      screen.getAllByRole("button", { name: /React or reply/ })[0] ??
        (() => {
          throw new Error("no first smiley");
        })(),
    );
    await user.click(
      within(
        screen.getByRole("toolbar", { name: "Message actions" }),
      ).getByRole("button", { name: "React with 👍" }),
    );
    expect(handlers.react).toHaveBeenCalledWith(
      expect.objectContaining({ outgoing: false }),
      "👍",
    );
    await act(() => Promise.resolve());
  });
});

describe("MessageList smiley button and signal, as on Android", () => {
  const smiley = () =>
    screen.getByRole("button", { name: "React or reply to Node 7" });

  it("stays in the bubble footer when the message has reactions", () => {
    const reacted: ThreadMessage = {
      ...thread(1),
      reactions: [{ emoji: "👍", count: 1, mine: false, fromNodes: [9] }],
    };
    setup([reacted]);
    expect(screen.getByRole("list", { name: "Reactions" })).toBeInTheDocument();
    expect(smiley().closest("[data-message-bubble]")).not.toBeNull();
  });

  it("still shows a smiley once the first reaction arrives", () => {
    const entries = (threads: readonly ThreadMessage[]) =>
      buildTimeline(threads, []);
    setup([thread(1)]);
    expect(smiley()).toBeInTheDocument();
    const reacted: ThreadMessage = {
      ...thread(1),
      reactions: [{ emoji: "👍", count: 1, mine: false, fromNodes: [9] }],
    };
    rerenderList(entries([reacted]));
    expect(smiley()).toBeInTheDocument();
  });

  it("sits in the bubble footer without any reactions, not under the chips", () => {
    setup([thread(1)]);
    expect(
      screen.queryByRole("list", { name: "Reactions" }),
    ).not.toBeInTheDocument();
    expect(smiley().closest("[data-message-bubble]")).not.toBeNull();
  });

  it("shows SNR and RSSI, not 'Direct', for a message heard directly", () => {
    const direct = thread(1);
    setup([
      {
        ...direct,
        message: { ...direct.message, hopsAway: 0, snr: -15.25, rssi: -95 },
      },
    ]);
    expect(screen.getByText("SNR -15.25 dB")).toBeInTheDocument();
    expect(screen.getByText("RSSI -95 dBm")).toBeInTheDocument();
    expect(screen.queryByText("Direct")).not.toBeInTheDocument();
  });

  it("shows no reading for a direct message the radio didn't measure", () => {
    const direct = thread(1);
    setup([{ ...direct, message: { ...direct.message, hopsAway: 0 } }]);
    expect(screen.queryByText("Direct")).not.toBeInTheDocument();
    expect(screen.queryByText(/hops?$/)).not.toBeInTheDocument();
  });

  it("counts hops for a message that was relayed", () => {
    const relayed = thread(1);
    setup([{ ...relayed, message: { ...relayed.message, hopsAway: 2 } }]);
    expect(screen.getByText("2 hops")).toBeInTheDocument();
  });
});

describe("MessageList swipe to reply", () => {
  const swipe = (
    target: HTMLElement,
    to: { x: number; y: number },
    pointerType = "touch",
  ) => {
    const at = (x: number, y: number) => ({
      pointerType,
      pointerId: 1,
      clientX: x,
      clientY: y,
    });
    fireEvent.pointerDown(target, at(20, 20));
    fireEvent.pointerMove(target, at(20 + to.x / 2, 20 + to.y / 2));
    fireEvent.pointerMove(target, at(20 + to.x, 20 + to.y));
    fireEvent.pointerUp(target, at(20 + to.x, 20 + to.y));
  };

  it("replies when a message is swiped past the threshold", () => {
    const handlers = setup([thread(1)], true);
    swipe(row("7:1"), { x: SWIPE_REPLY_PX + 10, y: 0 });
    expect(handlers.reply).toHaveBeenCalledTimes(1);
    expect(handlers.reply).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.objectContaining({ id: 1 }),
      }),
    );
  });

  it("springs back without replying on a short swipe", () => {
    const handlers = setup([thread(1)], true);
    swipe(row("7:1"), { x: SWIPE_REPLY_PX - 20, y: 0 });
    expect(handlers.reply).not.toHaveBeenCalled();
    const target = row("7:1").querySelector<HTMLElement>("[data-swipe-target]");
    expect(target?.style.getPropertyValue("--swipe")).toBe("");
  });

  it("leaves a vertical drag to the list's scroll", () => {
    const handlers = setup([thread(1)], true);
    swipe(row("7:1"), { x: 30, y: SWIPE_REPLY_PX + 40 });
    expect(handlers.reply).not.toHaveBeenCalled();
  });

  it("ignores a mouse drag", () => {
    const handlers = setup([thread(1)], true);
    swipe(row("7:1"), { x: SWIPE_REPLY_PX + 10, y: 0 }, "mouse");
    expect(handlers.reply).not.toHaveBeenCalled();
  });
});

describe("MessageList reply button", () => {
  it("is left off my own messages", () => {
    setup([thread(1, ME)]);
    expect(
      screen.queryByRole("button", { name: "Reply" }),
    ).not.toBeInTheDocument();
  });

  it("is always shown under a message and starts a reply", () => {
    const handlers = setup([thread(1)]);
    fireEvent.click(screen.getByRole("button", { name: "Reply to Node 7" }));
    expect(handlers.reply).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.objectContaining({ id: 1 }),
      }),
    );
  });
});
