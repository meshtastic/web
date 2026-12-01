import type { ChatTab } from "@core/navigation/chatTabs.ts";
import { cn } from "@core/utils/cn.ts";
import { nodeAvatarColors } from "@core/utils/nodeIdentity.ts";
import { Link } from "@tanstack/react-router";
import { XIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

export interface ChatTabView {
  readonly key: string;
  readonly tab: ChatTab;
  readonly title: string;
  readonly kind: "channel" | "dm";
  /** Avatar text for a DM: the node's initials. */
  readonly initials: string;
  readonly nodeNum?: number;
  readonly unread: number;
  /** A muted channel: its unread count is de-emphasised. */
  readonly muted: boolean;
  /** Primary: always first, can't be closed. */
  readonly pinned: boolean;
}

export interface ChatTabsProps {
  tabs: readonly ChatTabView[];
  activeKey: string | undefined;
  onClose: (tab: ChatTab) => void;
}

/**
 * Open conversations as a strip of tabs above the conversation, scrolling
 * sideways when they don't fit. Each is a link (the open one marked
 * current); every tab but Primary has a close button, and a middle click
 * closes it too. The strip is inset, with dividers between tabs; the open
 * tab takes the conversation's background and joins it.
 */
export const ChatTabs = ({ tabs, activeKey, onClose }: ChatTabsProps) => {
  const { t } = useTranslation("messages");
  return (
    <nav
      aria-label={t("tabs.label")}
      className="shrink-0 border-b border-subtle bg-inset"
    >
      <ul className="m-0 flex list-none overflow-x-auto px-2 pt-1.5 [scrollbar-width:thin]">
        {tabs.map((view) => {
          const active = view.key === activeKey;
          return (
            <li
              key={view.key}
              data-active={active || undefined}
              className={cn(
                "relative -mb-px flex shrink-0 items-center rounded-t-lg border border-b-0",
                // A divider before each tab, but not either side of the open one.
                "not-first:before:absolute not-first:before:inset-y-2 not-first:before:-left-px not-first:before:w-px not-first:before:bg-border data-active:before:hidden [[data-active]+&]:before:hidden",
                active
                  ? "border-subtle bg-app"
                  : "border-transparent hover:bg-raised/60",
              )}
            >
              <Link
                to="/messages/$type/$chatId"
                params={view.tab}
                aria-current={active ? "page" : undefined}
                onAuxClick={(event) => {
                  if (event.button === 1 && !view.pinned) {
                    event.preventDefault();
                    onClose(view.tab);
                  }
                }}
                className={cn(
                  "relative flex h-10 max-w-56 items-center gap-2 rounded-t-lg py-1 ps-3 text-body font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus pointer-coarse:touch-target",
                  view.pinned ? "pe-2.5" : "pe-1",
                  active ? "text-primary" : "text-secondary",
                )}
              >
                {view.kind === "channel" ? (
                  <span
                    aria-hidden="true"
                    className="w-3 text-center font-semibold text-accent"
                  >
                    #
                  </span>
                ) : (
                  <span
                    aria-hidden="true"
                    className="size-3 shrink-0 rounded-full"
                    style={{
                      background: nodeAvatarColors(view.nodeNum ?? 0)
                        .background,
                    }}
                  />
                )}
                <span className="truncate">{view.title}</span>
                {view.unread > 0 ? (
                  <span
                    className={cn(
                      "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-meta font-bold tabular-nums",
                      view.muted
                        ? "bg-raised text-muted"
                        : "bg-accent text-on-accent",
                    )}
                  >
                    <span aria-hidden="true">{view.unread}</span>
                    <span className="sr-only">
                      {t("tabs.unread", { count: view.unread })}
                    </span>
                  </span>
                ) : null}
              </Link>
              {view.pinned ? null : (
                <button
                  type="button"
                  aria-label={t("tabs.close", { name: view.title })}
                  onClick={() => onClose(view.tab)}
                  className="relative me-1 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-inset hover:text-primary focus-visible:outline-2 focus-visible:outline-focus pointer-coarse:touch-target"
                >
                  <XIcon aria-hidden="true" className="size-3.5" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
