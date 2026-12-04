import { useIsMobile } from "@core/hooks/useIsMobile.ts";
import { reopenedConversation } from "@core/navigation/lastConversation.ts";
import { useNodesAsProto } from "@core/hooks/useNodesAsProto.ts";
import { useMeshDevice } from "@core/kmp/hooks";
import { useAppStore } from "@core/stores";
import {
  cookieConsentEnabled,
  openCookieConsent,
} from "@core/utils/cookieConsent.ts";
import { useLocation, useMatches } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { AppRail } from "./AppRail.tsx";
import { BottomTabBar } from "./BottomTabBar.tsx";
import { remoteNodeCount, shouldHideTabBar } from "./navItems.ts";
import { useRailUnread } from "./railUnread.ts";
import { ShellFooter } from "./ShellFooter.tsx";
import { useDeviceSummary } from "./useDeviceSummary.ts";

/**
 * App frame around every routed page: the icon rail and footer on desktop,
 * the bottom tab bar on mobile (unless the route sets
 * `staticData.hideTabBar`). Phones show the footer's notice in Settings >
 * About instead.
 */
export const AppShell = ({ children }: { children: ReactNode }) => {
  const isMobile = useIsMobile();
  const pathname = useLocation({ select: (location) => location.pathname });
  const hideTabBar = useMatches({ select: shouldHideTabBar });
  // Muted channels don't count toward the badge.
  const unreadCount = useRailUnread();
  const nodeCount = remoteNodeCount(useNodesAsProto().length);
  const device = useDeviceSummary();
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const { myNodeNum } = useMeshDevice();
  const lastConversation = useAppStore((s) =>
    reopenedConversation(s, myNodeNum),
  );

  return (
    // Landscape phones: keep content clear of the notch and rounded corners.
    // Clipped, so nothing that overflows can make the page itself scroll.
    <div className="flex h-full min-h-0 w-full min-w-0 overflow-clip bg-app pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      {isMobile ? null : (
        <AppRail
          pathname={pathname}
          unreadCount={unreadCount}
          nodeCount={nodeCount}
          device={device}
          lastConversation={lastConversation}
          onOpenCommandMenu={() => setCommandPaletteOpen(true)}
          onOpenCookieConsent={
            cookieConsentEnabled ? openCookieConsent : undefined
          }
        />
      )}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {children}
        {isMobile ? null : <ShellFooter />}
        {isMobile && !hideTabBar ? (
          <BottomTabBar pathname={pathname} unreadCount={unreadCount} />
        ) : null}
      </div>
    </div>
  );
};
