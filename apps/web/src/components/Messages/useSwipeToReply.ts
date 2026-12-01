import {
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from "react";

/** Drag distance (px) at which letting go replies, as Android's 64dp. */
export const SWIPE_REPLY_PX = 64;
/** How far past the threshold the bubble may still be dragged. */
const OVERDRAG = 1.5;
/** Movement (px) before the gesture picks an axis. */
const SLOP = 10;
/** A click this soon after a swipe is the finger lifting. */
const SWALLOW_CLICK_MS = 600;

export interface SwipeToReplyHandlers {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
  onClickCapture: (event: MouseEvent<HTMLElement>) => void;
}

/** The element that moves: the bubble and the arrow behind it. */
const bubbleOf = (row: HTMLElement) =>
  row.querySelector<HTMLElement>("[data-swipe-target]");

/**
 * Swipe a message toward the reading direction to reply, as on Android:
 * the bubble follows the finger and a reply arrow fades in behind it;
 * letting go past the threshold replies. Touch only; a mostly vertical
 * drag is left to the list's scroll. The offset and progress are CSS
 * variables (`--swipe`, `--swipe-progress`) on `[data-swipe-target]`, so
 * dragging doesn't re-render.
 */
export function useSwipeToReply(
  onReply: (() => void) | undefined,
): SwipeToReplyHandlers {
  const origin = useRef<{ x: number; y: number } | undefined>(undefined);
  const axis = useRef<"x" | "y" | undefined>(undefined);
  const armed = useRef(false);
  const swipedAt = useRef<number | undefined>(undefined);
  const callback = useRef(onReply);
  useEffect(() => {
    callback.current = onReply;
  }, [onReply]);

  const settle = useCallback((row: HTMLElement) => {
    const bubble = bubbleOf(row);
    if (bubble) {
      delete bubble.dataset.swiping;
      bubble.style.removeProperty("--swipe");
      bubble.style.removeProperty("--swipe-progress");
    }
    origin.current = undefined;
    axis.current = undefined;
    armed.current = false;
  }, []);

  return useMemo<SwipeToReplyHandlers>(
    () => ({
      onPointerDown: (event) => {
        if (event.pointerType !== "touch" || !callback.current) {
          return;
        }
        origin.current = { x: event.clientX, y: event.clientY };
        axis.current = undefined;
        armed.current = false;
      },
      onPointerMove: (event) => {
        const start = origin.current;
        if (!start || axis.current === "y") {
          return;
        }
        const sign =
          getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
        const dx = (event.clientX - start.x) * sign;
        const dy = event.clientY - start.y;
        if (axis.current === undefined) {
          if (Math.hypot(dx, dy) < SLOP) {
            return;
          }
          axis.current = Math.abs(dx) > Math.abs(dy) && dx > 0 ? "x" : "y";
          if (axis.current === "y") {
            return;
          }
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        const bubble = bubbleOf(event.currentTarget);
        if (!bubble) {
          return;
        }
        const offset = Math.min(Math.max(dx, 0), SWIPE_REPLY_PX * OVERDRAG);
        bubble.dataset.swiping = "";
        bubble.style.setProperty("--swipe", `${offset * sign}px`);
        bubble.style.setProperty(
          "--swipe-progress",
          String(Math.min(offset / SWIPE_REPLY_PX, 1)),
        );
        const reached = offset >= SWIPE_REPLY_PX;
        if (reached !== armed.current) {
          armed.current = reached;
          if (reached) {
            navigator.vibrate?.(10);
          }
        }
      },
      onPointerUp: (event) => {
        const reply = axis.current === "x" && armed.current;
        if (axis.current === "x") {
          swipedAt.current = Date.now();
        }
        settle(event.currentTarget);
        if (reply) {
          callback.current?.();
        }
      },
      onPointerCancel: (event) => settle(event.currentTarget),
      onClickCapture: (event) => {
        const swiped = swipedAt.current;
        swipedAt.current = undefined;
        if (swiped !== undefined && Date.now() - swiped < SWALLOW_CLICK_MS) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
    }),
    [settle],
  );
}
