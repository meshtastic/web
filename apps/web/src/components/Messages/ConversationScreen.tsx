import { useCollator } from "@components/Nodes/useCollator.ts";
import { useAdminAccess } from "@components/Nodes/useAdminAccess.ts";
import { useNodeActions } from "@components/Nodes/useNodeActions.ts";
import { useNodeLabels } from "@components/Nodes/useNodeLabels.ts";
import {
  DETAILS_PANEL_STORAGE_KEY,
  ShellPage,
} from "@components/Shell/ShellPage.tsx";
import { channelLabel } from "@core/channels/channelLabel.ts";
import { isChannelMuted } from "@core/channels/mute.ts";
import {
  useCanFitDetailsColumn,
  useFitsLabelledActions,
} from "@core/hooks/useIsMobile.ts";
import useLocalStorage from "@core/hooks/useLocalStorage.ts";
import {
  useActiveClient,
  useChannel,
  useConversationFilter,
} from "@core/kmp/hooks";
import {
  channelEncryption,
  channelHeardRows,
  isPrivatelyEncrypted,
} from "@core/messaging/channelInfo.ts";
import { traceroutesForPeer } from "@core/messaging/tracerouteView.ts";
import { formatLastHeard } from "@core/nodes/format.ts";
import { matchesNodeSearch } from "@core/nodes/nodeFilters.ts";
import { knownNodeCount } from "@core/nodes/nodeRow.ts";
import { Types } from "@core/protobuf.ts";
import {
  type ConversationKey,
  conversationKeyString,
} from "@core/storage/types.ts";
import { useAppStore, useDevice } from "@core/stores";
import { formatNodeId } from "@core/utils/nodeIdentity.ts";
import type { LoRaSignalSettings } from "@core/utils/signalQuality.ts";
import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChatHeaderActions, ChatHeaderIdentity } from "./ChatHeader.tsx";
import { ConversationThread } from "./ConversationThread.tsx";
import { ChannelDetailsPanel, DirectDetailsPanel } from "./DetailsPanels.tsx";
import type { MentionSuggestion } from "./MentionSuggestions.tsx";
import { useMarkReadWhileVisible } from "./useMarkReadWhileVisible.ts";
import type { MessagingDirectory } from "./useMessagingDirectory.ts";

export interface ConversationScreenProps {
  conversation: ConversationKey;
  directory: MessagingDirectory;
  /** Wide layout's conversation sidebar; none on narrow screens. */
  sidebar?: ReactNode;
  sidebarFooter?: ReactNode;
  /** Open conversations as tabs, under the header. */
  tabs?: ReactNode;
  touch: boolean;
}

const readBoolean = (value: string): boolean => value === "true";

/**
 * One open conversation: header, message list, composer and details
 * panel, wired to the chat client. Stays mounted across conversations (so
 * the shell and sidebar don't remount); the thread inside is keyed.
 */
export const ConversationScreen = ({
  conversation,
  directory,
  sidebar,
  sidebarFooter,
  tabs,
  touch,
}: ConversationScreenProps) => {
  const { t, i18n } = useTranslation("messages");
  const locale = i18n.language;
  const navigate = useNavigate();
  const client = useActiveClient();
  const connected = client !== undefined;
  const { traceroutes, config, setDialogOpen } = useDevice();
  const setNodeNumDetails = useAppStore((state) => state.setNodeNumDetails);
  const [, setDetailsOpen] = useLocalStorage<boolean>(
    DETAILS_PANEL_STORAGE_KEY,
    true,
    { serializer: String, deserializer: readBoolean },
  );
  const key = conversationKeyString(conversation);
  const filter = useConversationFilter(conversation);
  // Which conversation asked to be cleared; switching drops the request.
  const [confirmClearFor, setConfirmClearFor] = useState<string | undefined>(
    undefined,
  );

  const isDm = conversation.kind === "direct";
  const peer = conversation.kind === "direct" ? conversation.peer : undefined;
  const channelIndex =
    conversation.kind === "channel" ? conversation.channel : 0;
  const channel = useChannel(channelIndex);
  const peerRow = peer === undefined ? undefined : directory.byNum.get(peer);
  const nodeLabels = useNodeLabels(directory.now);
  const collator = useCollator();
  const heardSort = useAppStore((state) => state.nodeListSorts.channelHeard);
  const setNodeListSort = useAppStore((state) => state.setNodeListSort);
  // Same definition as the Nodes screen's "known" count: this radio excluded.
  const knownNodes = useMemo(
    () => knownNodeCount(directory.rows),
    [directory.rows],
  );
  const nodeActions = useNodeActions(peerRow);
  const adminAccess = useAdminAccess(peerRow);
  // `@` offers every node but this radio and ignored ones, most recently
  // heard first.
  const { rows: directoryRows, mentionName } = directory;
  const mentionCandidates = useMemo<readonly MentionSuggestion[]>(
    () =>
      directoryRows
        .filter((row) => !row.isSelf && !row.isIgnored)
        .toSorted((a, b) => (b.lastHeardMs ?? 0) - (a.lastHeardMs ?? 0))
        .map((row) => {
          const longName = mentionName(row.num);
          return {
            num: row.num,
            id: row.id,
            name: row.name,
            initials: row.initials,
            online: row.isOnline,
            ...(row.shortName ? { shortName: row.shortName } : {}),
            // The short name alone isn't a long name to match on.
            ...(longName && longName !== row.shortName ? { longName } : {}),
          };
        }),
    [directoryRows, mentionName],
  );
  // A mention opens the node's details, like the command palette does.
  const openNode = useCallback(
    (num: number) => {
      setNodeNumDetails(num);
      setDialogOpen("nodeDetails", true);
    },
    [setNodeNumDetails, setDialogOpen],
  );

  useMarkReadWhileVisible(client?.chat.unread, conversation);

  const destination: Types.Destination = peer ?? "broadcast";
  const sendChannel = isDm ? Types.ChannelNumber.Primary : channelIndex;

  const title =
    peer !== undefined
      ? directory.nameOf(peer)
      : channelLabel({ index: channelIndex, name: channel?.settings?.name }, t);

  const traces = useMemo(
    () => (peer === undefined ? [] : traceroutesForPeer(traceroutes, peer)),
    [traceroutes, peer],
  );

  // By value: the device store hands out a new config object on updates.
  const modemPreset = config.lora?.modemPreset;
  const usePreset = config.lora?.usePreset;
  const spreadFactor = config.lora?.spreadFactor;
  const lora = useMemo<LoRaSignalSettings>(
    () => ({
      ...(modemPreset === undefined ? {} : { modemPreset }),
      ...(usePreset === undefined ? {} : { usePreset }),
      ...(spreadFactor === undefined ? {} : { spreadFactor }),
    }),
    [modemPreset, usePreset, spreadFactor],
  );

  // Header subtitle and composer hint.
  const encryption = channelEncryption(channel?.settings?.psk);
  const muted = !isDm && isChannelMuted(channel);
  const peerHasKey = Boolean(peerRow?.publicKey?.length);
  const secure = isDm ? peerHasKey : isPrivatelyEncrypted(encryption);
  const subtitle = isDm
    ? [
        peerHasKey ? t("header.endToEnd") : t("header.channelKey"),
        peerRow ? nodeLabels.hops(peerRow) : undefined,
        peerRow?.lastHeardMs !== undefined
          ? t("header.heardAgo", {
              time: formatLastHeard(peerRow.lastHeardMs, directory.now, locale),
            })
          : t("header.neverHeard"),
      ]
    : [
        encryption === "none"
          ? t("header.notEncrypted")
          : encryption === "defaultKey"
            ? t("header.defaultKey")
            : t("header.encrypted"),
        t("header.channelNumber", { index: channelIndex }),
        t("header.nodesKnown", {
          count: knownNodes,
        }),
      ];
  const hint = isDm
    ? peerHasKey
      ? t("composer.hintDmPki", { name: title })
      : t("composer.hintDmPsk", { name: title })
    : t("composer.hintKeys");

  // Only the details column has its own close; the drawer brings one.
  const fitsDetailsColumn = useCanFitDetailsColumn();
  const fitsLabelledActions = useFitsLabelledActions();
  const closeDetails =
    touch || !fitsDetailsColumn ? undefined : () => setDetailsOpen(false);

  // The search belongs to one channel; another channel starts empty.
  const [heardSearch, setHeardSearch] = useState({
    channel: channelIndex,
    query: "",
  });
  const heardQuery =
    heardSearch.channel === channelIndex ? heardSearch.query : "";
  const heardRows = useMemo(
    () =>
      isDm
        ? []
        : channelHeardRows(
            directory.rows,
            directory.channelOf,
            channelIndex,
            directory.now,
            heardSort,
            collator,
          ),
    [isDm, directory, channelIndex, heardSort, collator],
  );
  const heard = useMemo(() => {
    return heardRows
      .filter((row) => matchesNodeSearch(row, heardQuery))
      .map((row) => ({
        num: row.num,
        name: row.name,
        initials: row.initials,
        isFavorite: row.isFavorite,
        hasAdminAccess: row.hasAdminAccess,
        meta: t("channelDetails.heardMeta", {
          hops: nodeLabels.hops(row),
          time: nodeLabels.lastHeard(row),
        }),
      }));
  }, [heardRows, heardQuery, nodeLabels, t]);

  const details = isDm ? (
    <DirectDetailsPanel
      row={peerRow}
      labels={nodeLabels}
      actions={nodeActions}
      adminAccess={adminAccess}
      fallbackName={title}
      fallbackId={formatNodeId(peer ?? 0)}
      onClose={closeDetails}
    />
  ) : (
    <ChannelDetailsPanel
      primary={channelIndex === 0}
      encryption={encryption}
      muted={muted}
      heard={heard}
      heardSort={heardSort}
      onHeardSortChange={(sort) => setNodeListSort("channelHeard", sort)}
      heardQuery={heardQuery}
      onHeardQueryChange={(query) =>
        setHeardSearch({ channel: channelIndex, query })
      }
      heardTotal={heardRows.length}
      totalNodes={knownNodes}
      onShareQr={() => setDialogOpen("QR", true)}
      onOpenNode={(num) =>
        void navigate({
          to: "/messages/$type/$chatId",
          params: { type: "direct", chatId: num },
        })
      }
      onClose={closeDetails}
    />
  );

  return (
    <ShellPage
      label={title}
      hideLabel
      noPadding
      leading={
        <ChatHeaderIdentity
          kind={isDm ? "dm" : "channel"}
          title={title}
          {...(peerRow ? { initials: peerRow.initials } : {})}
          {...(peer === undefined ? {} : { nodeNum: peer })}
          online={peerRow?.isOnline ?? false}
          adminAccess={peerRow?.hasAdminAccess ?? false}
          subtitle={subtitle.filter(Boolean).join(" · ")}
          secure={secure}
          {...(isDm
            ? {
                lockTitle: peerHasKey
                  ? t("header.pkiTooltip")
                  : t("header.pskTooltip"),
              }
            : {})}
          {...(touch ? { backLabel: t("header.back") } : {})}
          {...(muted ? { mutedLabel: t("channelDetails.muted") } : {})}
        />
      }
      trailing={
        <ChatHeaderActions
          kind={isDm ? "dm" : "channel"}
          compact={touch || !fitsLabelledActions}
          connected={connected}
          {...(isDm
            ? {
                onTraceroute: nodeActions.traceroute,
                onRequestPosition: nodeActions.requestPosition,
                ...(peerRow?.lngLat
                  ? { onShowOnMap: nodeActions.showOnMap }
                  : {}),
              }
            : {
                onShowOnMap: () => void navigate({ to: "/map" }),
                onChannelSettings: () =>
                  void navigate({ to: "/settings/channels" }),
              })}
          onClearConversation={() => setConfirmClearFor(key)}
          onDeleteAllMessages={() => setDialogOpen("deleteMessages", true)}
          {...(client
            ? {
                filter: {
                  enabled: filter.enabled,
                  optedOut: filter.optedOut,
                  filteredCount: filter.filteredCount,
                  revealed: filter.revealed,
                  onOptedOutChange: filter.setOptedOut,
                  onRevealedChange: filter.setRevealed,
                  onOpenSettings: () =>
                    void navigate({ to: "/settings/message-filter" }),
                },
              }
            : {})}
        />
      }
      sidebar={sidebar}
      sidebarLabel={t("sidebar.title")}
      sidebarFooter={sidebarFooter}
      subheader={tabs}
      details={details}
      detailsLabel={isDm ? t("header.nodeDetails") : t("header.channelDetails")}
      contentClassName="bg-chat"
    >
      <ConversationThread
        key={key}
        conversation={conversation}
        title={title}
        hint={hint}
        destination={destination}
        channel={sendChannel}
        connected={connected}
        traceroutes={traces}
        sender={directory.sender}
        nameOf={directory.nameOf}
        mentionName={mentionName}
        mentionCandidates={mentionCandidates}
        onOpenNode={openNode}
        relayLabel={directory.relayLabel}
        {...(directory.myNodeNum === undefined
          ? {}
          : { myNodeNum: directory.myNodeNum })}
        lora={lora}
        muted={muted}
        touch={touch}
        confirmClear={confirmClearFor === key}
        onConfirmClearChange={(open) =>
          setConfirmClearFor(open ? key : undefined)
        }
        onClear={() => void client?.chat.clearConversation(conversation)}
      />
    </ShellPage>
  );
};
