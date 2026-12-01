import { CountBadge } from "@components/UI/CountBadge.tsx";
import { IconButton, iconButtonVariants } from "@components/UI/IconButton.tsx";
import { NodeAvatar } from "@components/UI/NodeAvatar.tsx";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@components/UI/Tooltip.tsx";
import type { LastConversation } from "@core/navigation/lastConversation.ts";
import { Link } from "@tanstack/react-router";
import { CommandIcon, CookieIcon } from "lucide-react";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { DeviceMenu } from "./DeviceMenu.tsx";
import {
  type DeviceSummary,
  presenceForState,
  shownDevice,
} from "./deviceSummary.ts";
import { navIcons } from "./navIcons.ts";
import { deviceButtonLabel, navLabelKeys } from "./shellLabels.ts";
import {
  activeDestination,
  type NavDestination,
  navPaths,
  railPrimaryDestinations,
} from "./navItems.ts";

const RailTooltip = ({
  label,
  children,
}: {
  label: string;
  children: ReactElement;
}) => (
  <Tooltip>
    <TooltipTrigger asChild>{children}</TooltipTrigger>
    <TooltipContent side="right">{label}</TooltipContent>
  </Tooltip>
);

export interface AppRailProps {
  pathname: string;
  unreadCount: number;
  /** Nodes heard, excluding the connected radio. */
  nodeCount: number;
  device: DeviceSummary;
  /** The radio's last conversation, which Messages reopens. */
  lastConversation?: LastConversation;
  onOpenCommandMenu: () => void;
  /** Shown only when the cookie consent banner is part of the build. */
  onOpenCookieConsent?: () => void;
}

/** Desktop icon rail: device, top-level destinations, command menu. */
export const AppRail = ({
  pathname,
  unreadCount,
  nodeCount,
  device,
  lastConversation,
  onOpenCommandMenu,
  onOpenCookieConsent,
}: AppRailProps) => {
  const { t } = useTranslation("ui");
  const active = activeDestination(pathname);

  const tooltipFor = (destination: NavDestination): string =>
    t(navLabelKeys[destination]);
  const accessibleNameFor = (destination: NavDestination): string => {
    switch (destination) {
      case "messages":
        return unreadCount > 0
          ? t("shell.messagesUnread", { count: unreadCount })
          : t(navLabelKeys.messages);
      case "nodes":
        return t("shell.nodesCount", { count: nodeCount });
      case "map":
      case "settings":
        return t(navLabelKeys[destination]);
    }
  };

  const navLink = (destination: NavDestination) => {
    const Icon = navIcons[destination];
    const current = active === destination;
    return (
      <RailTooltip key={destination} label={tooltipFor(destination)}>
        <Link
          {...(destination === "messages" && lastConversation
            ? {
                to: "/messages/$type/$chatId",
                params: {
                  type: lastConversation.type,
                  chatId: lastConversation.chatId,
                },
              }
            : { to: navPaths[destination] })}
          aria-label={accessibleNameFor(destination)}
          aria-current={current ? "page" : undefined}
          className={iconButtonVariants({ variant: "rail", size: "rail" })}
        >
          <Icon aria-hidden="true" className="size-[22px]" />
          {destination === "messages" ? (
            <CountBadge
              count={unreadCount}
              label={null}
              size="sm"
              className="absolute top-1 right-1"
            />
          ) : null}
        </Link>
      </RailTooltip>
    );
  };

  const shown = shownDevice(device);
  const deviceLabel = deviceButtonLabel(device, t);

  return (
    <TooltipProvider delayDuration={300}>
      <nav
        aria-label={t("shell.appNavigation")}
        className="flex w-[72px] shrink-0 flex-col items-center gap-2 border-r border-subtle bg-rail py-3"
      >
        <Tooltip>
          <DeviceMenu side="right" align="start">
            <TooltipTrigger asChild>
              <IconButton
                aria-label={deviceLabel}
                size="rail"
                // As wide as the avatar, which is wider than the 48px button.
                className="w-auto"
                icon={
                  <NodeAvatar
                    initials={shown.initials}
                    tone={{ kind: "device" }}
                    size="md"
                    presence={presenceForState[device.state]}
                    cutout="rail"
                    adminAccess={shown.via !== undefined}
                  />
                }
              />
            </TooltipTrigger>
          </DeviceMenu>
          <TooltipContent side="right">{shown.name}</TooltipContent>
        </Tooltip>
        <div aria-hidden="true" className="my-1.5 h-px w-8 bg-raised" />
        {railPrimaryDestinations.map(navLink)}
        <div className="flex-1" />
        {onOpenCookieConsent ? (
          <RailTooltip label={t("shell.cookieSettings")}>
            <IconButton
              aria-label={t("shell.cookieSettings")}
              variant="rail"
              size="rail"
              icon={<CookieIcon className="size-[22px]" />}
              onClick={onOpenCookieConsent}
            />
          </RailTooltip>
        ) : null}
        <RailTooltip label={t("shell.commandMenu")}>
          <IconButton
            aria-label={t("shell.commandMenu")}
            variant="rail"
            size="rail"
            icon={<CommandIcon className="size-[22px]" />}
            onClick={onOpenCommandMenu}
          />
        </RailTooltip>
        {navLink("settings")}
      </nav>
    </TooltipProvider>
  );
};
