import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentPropsWithoutRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { ChatTabs, type ChatTabView } from "./ChatTabs.tsx";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    params,
    ...props
  }: ComponentPropsWithoutRef<"a"> & {
    to: string;
    params?: Record<string, string | number>;
  }) => (
    <a
      href={to.replace(/\$(\w+)/g, (_, key: string) => String(params?.[key]))}
      {...props}
    >
      {children}
    </a>
  ),
}));

const primary: ChatTabView = {
  key: "broadcast:0",
  tab: { type: "broadcast", chatId: 0 },
  title: "Primary",
  kind: "channel",
  initials: "#",
  unread: 0,
  muted: false,
  pinned: true,
};
const dm: ChatTabView = {
  key: "direct:7",
  tab: { type: "direct", chatId: 7 },
  title: "Ridge Repeater",
  kind: "dm",
  initials: "RIDG",
  nodeNum: 7,
  unread: 3,
  muted: false,
  pinned: false,
};

const setup = (activeKey = "direct:7") => {
  const onClose = vi.fn();
  render(
    <ChatTabs tabs={[primary, dm]} activeKey={activeKey} onClose={onClose} />,
  );
  const strip = screen.getByRole("navigation", {
    name: "Open conversations",
  });
  return { onClose, strip };
};

describe("ChatTabs", () => {
  it("links each tab to its conversation and marks the open one", () => {
    const { strip } = setup();
    const links = within(strip).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/messages/broadcast/0",
      "/messages/direct/7",
    ]);
    expect(links[1]).toHaveAttribute("aria-current", "page");
    expect(links[0]).not.toHaveAttribute("aria-current");
  });

  it("can't close Primary, but closes other tabs", () => {
    const { onClose } = setup();
    expect(
      screen.queryByRole("button", { name: "Close Primary" }),
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Close Ridge Repeater" }),
    );
    expect(onClose).toHaveBeenCalledWith({ type: "direct", chatId: 7 });
  });

  it("closes a tab on a middle click, but never Primary", () => {
    const { onClose, strip } = setup();
    const [primaryLink, dmLink] = within(strip).getAllByRole("link");
    fireEvent(
      primaryLink!,
      new MouseEvent("auxclick", { bubbles: true, button: 1 }),
    );
    expect(onClose).not.toHaveBeenCalled();
    fireEvent(
      dmLink!,
      new MouseEvent("auxclick", { bubbles: true, button: 1 }),
    );
    expect(onClose).toHaveBeenCalledWith({ type: "direct", chatId: 7 });
  });

  it("shows the unread count, read out in full", () => {
    setup();
    expect(screen.getByText("3 unread messages")).toBeInTheDocument();
  });
});
