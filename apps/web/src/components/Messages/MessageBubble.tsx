import { IndicatorIcon } from "@components/generic/NodeTrustIndicators.tsx";
import { NodeAvatar } from "@components/UI/NodeAvatar.tsx";
import type { DeliveryLine } from "@core/messaging/deliveryView.ts";
import {
  type MentionName,
  NO_MENTION_NAMES,
} from "@core/messaging/mentions.ts";
import {
  type IncomingMeta,
  type MessageActionsAvailability,
  showsSignal,
  signalTone,
} from "@core/messaging/messageListView.ts";
import type { ThreadMessage } from "@core/messaging/thread.ts";
import { cn } from "@core/utils/cn.ts";
import {
  CableIcon,
  CloudIcon,
  NetworkIcon,
  RabbitIcon,
  ReplyIcon,
  ShieldCheckIcon,
  SmileIcon,
} from "lucide-react";
import {
  type MouseEvent,
  type PointerEvent,
  memo,
  type ReactNode,
  useMemo,
} from "react";
import { useTranslation } from "react-i18next";
import { DeliveryStatus } from "./DeliveryStatus.tsx";
import { MessageText } from "./MessageText.tsx";
import { ReactionChips } from "./ReactionChips.tsx";
import { ReplyQuote, type ReplyQuoteView } from "./ReplyQuote.tsx";
import { useLongPress } from "./useLongPress.ts";
import { useSwipeToReply } from "./useSwipeToReply.ts";

export interface BubbleSender {
  readonly nodeNum: number;
  readonly name: string;
  readonly initials: string;
}

/** Everything a bubble can ask of the list; one stable object per list. */
export interface BubbleHandlers {
  /** Pin the actions bar on this message (`viaKeyboard` focuses it), or close it. */
  setActive: (key: string | undefined, viaKeyboard?: boolean) => void;
  react: (thread: ThreadMessage, emoji: string) => void;
  reply: (thread: ThreadMessage) => void;
  copy: (thread: ThreadMessage) => void;
  deliveryDetails: (thread: ThreadMessage) => void;
  retry: (thread: ThreadMessage) => void;
  retryReaction: (packetId: number) => void;
  jumpTo: (key: string) => void;
  /** Opens a node's details (an @mention was clicked). */
  openNode?: (nodeNum: number) => void;
}

/** DOM ids the list uses to reach into a bubble. */
export const bubbleIds = (key: string) => ({
  row: `msg-${key}`,
  /** The smiley button; Escape in the actions bar returns focus here. */
  pick: `msg-${key}-pick`,
  /** The list's one actions bar, while it acts on this message. */
  actions: `msg-${key}-actions`,
});

/**
 * Marks the empty element the list portals its one actions bar into, so
 * the bar follows the bubble in tab order and, without CSS anchor
 * positioning, can sit on the bubble's corner.
 */
export const BAR_SLOT_SELECTOR = "[data-bar-slot]";

export interface MessageBubbleProps {
  thread: ThreadMessage;
  /** `messageKey` of the message: React key, DOM id suffix, pin id. */
  entryKey: string;
  /**
   * First of a run: draw the header above the bubble (avatar, name and
   * time when incoming, the time when mine).
   */
  startsRun: boolean;
  /** Who sent an incoming message. */
  sender?: BubbleSender;
  replyQuote?: ReplyQuoteView;
  /** Clock time, formatted. */
  time: string;
  /** Incoming only: hops, signal, transport. */
  meta?: IncomingMeta;
  /** Outgoing only. */
  delivery?: DeliveryLine;
  available: MessageActionsAvailability;
  /** The list's actions bar is pinned open on this message. */
  active: boolean;
  /** Briefly outlined after jumping to it from a reply. */
  highlighted: boolean;
  touch: boolean;
  handlers: BubbleHandlers;
  locale: string;
  /** Current names for @mentions in the text (raw tokens without). */
  mentionName?: MentionName;
  /** My node, for emphasising mentions of me. */
  myNodeNum?: number;
  /** Incoming and @mentions me: drawn to stand out. */
  mentionsMe?: boolean;
}

/** The bubble following a swipe-to-reply drag, then springing back. */
const SWIPE_MOTION =
  "[translate:var(--swipe,0)_0] transition-[translate] duration-200 ease-out in-data-swiping:transition-none motion-reduce:transition-none";

const transportIcons = {
  mqtt: CloudIcon,
  udp: NetworkIcon,
  api: CableIcon,
} as const;

/**
 * A received message's mesh diagnostics, inside the bubble under the text
 * as on Android: signature, transport, then the signal or hop count.
 */
const IncomingMetaLine = ({
  meta,
  locale,
}: {
  meta: IncomingMeta;
  locale: string;
}) => {
  const { t } = useTranslation("messages");
  // One reading, as on Android: the signal when heard directly (nothing if
  // the radio didn't measure it), else hops.
  const heardDirectly = meta.hops === 0 && !meta.viaMqtt;
  const showsHops = !showsSignal(meta) && !heardDirectly;
  const parts: { text: string; tone?: string }[] = [];
  if (meta.snr !== undefined) {
    parts.push({
      text: t("thread.snr", {
        value: new Intl.NumberFormat(locale, {
          maximumFractionDigits: 2,
        }).format(meta.snr),
      }),
      ...(meta.snrQuality ? { tone: signalTone(meta.snrQuality) } : {}),
    });
  }
  if (meta.rssi !== undefined) {
    parts.push({
      text: t("thread.rssi", { value: meta.rssi }),
      ...(meta.rssiQuality ? { tone: signalTone(meta.rssiQuality) } : {}),
    });
  }
  const TransportIcon = meta.transport
    ? transportIcons[meta.transport]
    : undefined;
  return (
    <>
      {meta.signed ? (
        <IndicatorIcon
          icon={ShieldCheckIcon}
          size={14}
          label={t("signature.signed.label")}
          tooltip={t("signature.signed.tooltip")}
          className="text-signal-good"
        />
      ) : null}
      {TransportIcon && meta.transport ? (
        <IndicatorIcon
          icon={TransportIcon}
          size={14}
          label={t(`diagnostics.transport.${meta.transport}.label`)}
          tooltip={t(`diagnostics.transport.${meta.transport}.tooltip`)}
          className="text-muted"
        />
      ) : null}
      {showsHops ? (
        // Android's rabbit and the count; the full phrase for screen readers.
        <span className="inline-flex items-center gap-0.5 whitespace-nowrap">
          <RabbitIcon aria-hidden="true" className="size-5" />
          <span aria-hidden="true">{meta.hops ?? "?"}</span>
          <span className="sr-only">
            {meta.hops === undefined
              ? t("thread.hopsUnknown")
              : t("thread.hops", { count: meta.hops })}
          </span>
        </span>
      ) : null}
      {parts.map((part) => (
        <span key={part.text} className={cn("whitespace-nowrap", part.tone)}>
          {part.text}
        </span>
      ))}
    </>
  );
};

/**
 * One message, laid out like the Android app. The first of a run gets a
 * header above the bubble: the sender's avatar chip, long name and time
 * when incoming, just the time when mine. Under the bubble: the signal
 * (heard directly) or hop count, or my delivery status, and the smiley. The list's one actions
 * bar lands in this bubble's slot while it acts on it (hover, focus, the
 * smiley button or a long-press).
 */
export const MessageBubble = memo(function MessageBubble({
  thread,
  entryKey: key,
  startsRun,
  sender,
  replyQuote,
  time,
  meta,
  delivery,
  available,
  active,
  highlighted,
  touch,
  handlers,
  locale,
  mentionName = NO_MENTION_NAMES,
  myNodeNum,
  mentionsMe = false,
}: MessageBubbleProps) {
  const { t } = useTranslation("messages");
  const { message, outgoing } = thread;
  const ids = bubbleIds(key);
  const longPress = useLongPress(() => handlers.setActive(key));
  const swipeEnabled = touch && available.reply;
  const swipe = useSwipeToReply(
    swipeEnabled ? () => handlers.reply(thread) : undefined,
  );
  const press = longPress.handlers;
  const rowProps = {
    id: ids.row,
    // Focus target when jumping here from a reply quote.
    tabIndex: -1,
    ...press,
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      press.onPointerDown(event);
      swipe.onPointerDown(event);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      press.onPointerMove(event);
      swipe.onPointerMove(event);
    },
    onPointerUp: () => {
      press.onPointerUp();
      swipe.onPointerUp();
    },
    onPointerCancel: () => {
      press.onPointerCancel();
      swipe.onPointerCancel();
    },
    onClickCapture: (event: MouseEvent<HTMLElement>) => {
      press.onClickCapture(event);
      swipe.onClickCapture(event);
    },
  };
  const pressClass =
    longPress.pressing && "select-none [-webkit-touch-callout:none]";
  const fullDate = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        dateStyle: "full",
        timeStyle: "short",
      }).format(message.rxTime),
    [locale, message.rxTime],
  );
  const canAct = available.react || available.reply || available.copy;

  const pickLabel =
    !outgoing && sender
      ? t("bubble.reactOrReplyTo", { name: sender.name })
      : t("bubble.reactOrReply");
  // With reactions, the button follows the chips, as on Android. Without
  // any, a small smiley sits in the bubble's footer so one tap opens the
  // tray on every device.
  const reacted = thread.reactions.length > 0;
  const pickButton = (shapeClass: string, iconClass: string) =>
    canAct ? (
      <button
        id={ids.pick}
        type="button"
        aria-label={pickLabel}
        aria-expanded={active}
        aria-controls={active ? ids.actions : undefined}
        onClick={(event) =>
          // detail 0: activated from the keyboard, so focus the bar.
          handlers.setActive(active ? undefined : key, event.detail === 0)
        }
        className={cn(
          "relative flex shrink-0 cursor-pointer items-center justify-center text-muted pointer-coarse:touch-target hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
          shapeClass,
        )}
      >
        <SmileIcon aria-hidden="true" className={iconClass} />
      </button>
    ) : null;
  // Footer: inside the bubble, beside the delivery or signal line; tap
  // opens the actions bar for the message.
  const footerPick = pickButton(
    "-my-1 size-8 rounded-md pointer-coarse:size-10 hover:bg-raised",
    "size-5",
  );

  // Always shown, so a reply is one click or tap away on any device; the
  // bar, long-press and swipe offer it too. Placed by `bubbleRow`.
  // Received messages only, as in WhatsApp.
  const replyButton =
    available.reply && !outgoing ? (
      <button
        type="button"
        aria-label={
          !outgoing && sender
            ? t("bubble.replyTo", { name: sender.name })
            : t("bubble.reply")
        }
        onClick={() => handlers.reply(thread)}
        className="relative flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted pointer-coarse:touch-target pointer-coarse:size-10 hover:bg-raised hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <ReplyIcon aria-hidden="true" className="size-5" />
      </button>
    ) : null;

  // The visible time lives in the run's header; every bubble keeps the
  // full date for screen readers.
  const srTime = (
    <time dateTime={message.rxTime.toISOString()} className="sr-only">
      {fullDate}
    </time>
  );
  const headerTime = (
    <time
      dateTime={message.rxTime.toISOString()}
      title={fullDate}
      className="shrink-0 whitespace-nowrap text-meta text-muted"
    >
      {time}
    </time>
  );

  const chips = (
    <ReactionChips
      chips={thread.reactions}
      align={outgoing ? "end" : "start"}
      onToggle={
        available.react ? (emoji) => handlers.react(thread, emoji) : undefined
      }
      onRetry={available.react ? handlers.retryReaction : undefined}
    />
  );

  // The chips sit below the bubble; the smiley stays in the bubble footer.
  const reactionsRow = reacted ? (
    <div
      className={cn(
        "relative flex flex-wrap items-center gap-1",
        outgoing && "justify-end",
      )}
    >
      {chips}
    </div>
  ) : null;

  const quote = replyQuote ? (
    <ReplyQuote quote={replyQuote} onJump={handlers.jumpTo} />
  ) : null;

  const text = (
    <MessageText
      text={message.text}
      mentionName={mentionName}
      {...(handlers.openNode ? { onOpenNode: handlers.openNode } : {})}
      {...(myNodeNum === undefined ? {} : { myNodeNum })}
      outgoing={outgoing}
    />
  );

  // The bubble with the reply button beside it on the open side,
  // centred, as in WhatsApp; the actions bar anchors to the pair, so it
  // sits beyond the button. Swipe to reply (touch): the bubble follows the
  // finger over a reply arrow that fades in behind it. Horizontal drags
  // only (`pan-y` leaves vertical ones to the list).
  const bubbleRow = (bubble: ReactNode, className?: string) => (
    <div
      data-bubble-row=""
      className={cn(
        "flex max-w-full items-center gap-1.5",
        outgoing && "flex-row-reverse",
        className,
      )}
    >
      {swipeEnabled ? (
        <div data-swipe-target="" className="relative min-w-0 touch-pan-y">
          <ReplyIcon
            aria-hidden="true"
            className="absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted [opacity:var(--swipe-progress,0)]"
          />
          {bubble}
        </div>
      ) : (
        <div className="min-w-0">{bubble}</div>
      )}
      {replyButton}
    </div>
  );

  // `contents`: takes no room in the column; the bar positions itself.
  // The bubble and the row under it are `relative` so their screen-reader
  // text (absolute) is placed in the scrolled list. Placed against the
  // list's frame instead, it lands where it would sit unscrolled, far below
  // the window, and the page can then scroll.
  const slot = <div data-bar-slot="" className="contents" />;

  const columnClass = cn(
    "flex min-w-0 flex-col gap-1",
    touch ? "max-w-[78%]" : "max-w-[60%]",
  );

  if (outgoing) {
    const failed = delivery?.kind === "failed";
    const pending = delivery?.kind === "pending";
    return (
      <div
        {...rowProps}
        className={cn("flex flex-col items-end outline-none", pressClass)}
      >
        {startsRun ? (
          <div aria-hidden="true" className="flex pb-0.5">
            {headerTime}
          </div>
        ) : null}
        <div data-bubble-column="" className={cn(columnClass, "items-end")}>
          {bubbleRow(
            <div
              data-message-bubble=""
              className={cn(
                "relative flex max-w-full flex-col gap-1 rounded-bubble rounded-br-tail px-3.5 py-2.5",
                swipeEnabled && SWIPE_MOTION,
                failed
                  ? "bg-bubble-failed text-on-bubble-failed"
                  : pending
                    ? "bg-bubble-pending text-on-bubble-pending"
                    : "bg-bubble-sent text-on-bubble-sent",
                highlighted && "ring-2 ring-accent",
              )}
            >
              <span className="sr-only">{t("bubble.fromYou")}: </span>
              {quote}
              {text}
              {srTime}
              {delivery || footerPick ? (
                <div className="flex flex-wrap items-center justify-end gap-x-1.5 gap-y-1 pt-1 text-meta text-muted">
                  {delivery ? (
                    <DeliveryStatus
                      line={delivery}
                      onShowDetails={() => handlers.deliveryDetails(thread)}
                      onRetry={
                        available.retry
                          ? () => handlers.retry(thread)
                          : undefined
                      }
                    />
                  ) : null}
                  {footerPick}
                </div>
              ) : null}
            </div>,
          )}
          {reactionsRow}
          {slot}
        </div>
      </div>
    );
  }

  return (
    <div
      {...rowProps}
      className={cn("flex flex-col items-start outline-none", pressClass)}
    >
      {startsRun && sender ? (
        // Decorative: the bubble names its sender and time for screen
        // readers, every bubble of the run alike.
        <div
          aria-hidden="true"
          className="flex max-w-full min-w-0 items-center gap-1.5 pb-1"
        >
          <NodeAvatar
            initials={sender.initials}
            tone={{ kind: "node", nodeNum: sender.nodeNum }}
            size="sm"
          />
          <span className="min-w-0 truncate text-meta font-medium text-muted">
            {sender.name}
          </span>
          {headerTime}
        </div>
      ) : null}
      <div data-bubble-column="" className={columnClass}>
        {bubbleRow(
          <div
            data-message-bubble=""
            className={cn(
              "relative flex max-w-full flex-col gap-[3px] rounded-bubble rounded-bl-tail px-3.5 py-2.5",
              swipeEnabled && SWIPE_MOTION,
              mentionsMe
                ? "border border-accent-tint bg-accent-tint text-on-accent-tint"
                : "bg-raised",
              // Shown only because the user revealed filtered messages.
              thread.filtered && "border border-dashed border-control",
              highlighted && "ring-2 ring-accent",
            )}
          >
            {sender ? <span className="sr-only">{sender.name}: </span> : null}
            {mentionsMe ? (
              <span className="sr-only">{t("mentions.mentionsYou")}. </span>
            ) : null}
            {quote}
            {text}
            {srTime}
            {meta || thread.filtered || footerPick ? (
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 pt-1 text-meta text-muted">
                {meta ? <IncomingMetaLine meta={meta} locale={locale} /> : null}
                {thread.filtered ? (
                  <span className="font-semibold text-secondary">
                    {t("filter.filteredLabel")}
                  </span>
                ) : null}
                {footerPick ? (
                  <span className="ms-auto">{footerPick}</span>
                ) : null}
              </div>
            ) : null}
          </div>,
          "self-start",
        )}
        {reactionsRow}
        {slot}
      </div>
    </div>
  );
});
