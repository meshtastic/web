import { NodeAvatar } from "@components/UI/NodeAvatar.tsx";
import {
  DEFAULT_PIN_LABEL_MODE,
  type MapPin,
  type MapStack,
  type PinLabelMode,
  type PinTone,
  pinPresentation,
} from "@core/nodes/mapPins.ts";
import type { NodeRow } from "@core/nodes/nodeRow.ts";
import { cn } from "@core/utils/cn.ts";
import { nodeAvatarColors } from "@core/utils/nodeIdentity.ts";
import { ShieldKeyholeIcon, StarIcon } from "lucide-react";
import { memo, useCallback, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Marker, type MarkerEvent } from "react-map-gl/maplibre";

const toneRing: Record<PinTone, string> = {
  selected: "border-accent",
  self: "border-device-avatar",
  default: "border-control",
};

/** Border (2px) + padding (3px) + half the xs avatar's 52px width. */
const AVATAR_CENTER_PX = 31;

/** Border (2px) + left padding (8px) + half the full-name pin's 12px dot. */
const FULL_DOT_CENTER_PX = 16;

/** Half the dot-only pin's 24px width (`size-6`). */
const DOT_CENTER_PX = 12;

/** Stops a marker click reaching the map, whose click clears the selection. */
const swallow = (event: MarkerEvent<MouseEvent>) => {
  event.originalEvent.stopPropagation();
};

/** Only primitives, so `memo` can skip pins whose node didn't change. */
interface PinProps {
  num: number;
  lng: number;
  lat: number;
  dx: number;
  dy: number;
  name: string;
  initials: string;
  isFavorite: boolean;
  hasAdminAccess: boolean;
  isSelf: boolean;
  isSelected: boolean;
  tone: PinTone;
  showShortName: boolean;
  showFullName: boolean;
  /** Not matching the list search: drawn faded. */
  dimmed: boolean;
  onSelect: (num: number) => void;
}

const Pin = memo(function Pin({
  num,
  lng,
  lat,
  dx,
  dy,
  name,
  initials,
  isFavorite,
  hasAdminAccess,
  isSelf,
  isSelected,
  tone,
  showShortName,
  showFullName,
  dimmed,
  onSelect,
}: PinProps) {
  const isDotOnly = !showShortName && !showFullName;
  const isFullNameOnly = !showShortName && showFullName;
  const dotColor =
    !showShortName && !isSelf ? nodeAvatarColors(num).background : undefined;

  const centerPx = showShortName
    ? AVATAR_CENTER_PX
    : showFullName
      ? FULL_DOT_CENTER_PX
      : DOT_CENTER_PX;

  return (
    <Marker
      longitude={lng}
      latitude={lat}
      // react-map-gl reads `anchor` only on mount; keeping "left" across every
      // mode and shifting by the active glyph's center keeps the pin on its
      // GPS point without remounting markers when switching modes.
      anchor="left"
      offset={[dx - centerPx, dy]}
      style={{ zIndex: isSelected ? 2 : isSelf ? 1 : 0 }}
      onClick={(event) => {
        swallow(event);
        onSelect(num);
      }}
    >
      {/* Out of the tab order: the node list is the keyboard path. */}
      <button
        type="button"
        tabIndex={-1}
        aria-label={name}
        title={name}
        aria-pressed={isSelected}
        className={cn(
          "relative flex cursor-pointer items-center border-2 bg-surface pointer-coarse:touch-target text-meta font-medium text-primary shadow-floating transition-opacity",
          showShortName && [
            // Squircle ring concentric with the avatar: its 8px corner plus
            // the 3px padding and 2px border.
            "gap-1.5 rounded-avatar p-[3px] [--avatar-r:13px]",
            showFullName && "pr-2.5",
          ],
          isFullNameOnly && "min-h-7 gap-1.5 rounded-full py-1 pr-2.5 pl-2",
          isDotOnly && "size-6 justify-center rounded-full p-[3px]",
          dimmed && "opacity-40",
          toneRing[tone],
        )}
      >
        {showShortName ? (
          <NodeAvatar
            initials={initials}
            tone={isSelf ? { kind: "device" } : { kind: "node", nodeNum: num }}
            size="xs"
            adminAccess={hasAdminAccess}
          >
            {isFavorite ? (
              <span className="absolute -top-1 -right-1 flex size-3.5 items-center justify-center rounded-full bg-surface text-warning">
                <StarIcon
                  aria-hidden="true"
                  className="size-2.5 fill-current"
                />
              </span>
            ) : null}
          </NodeAvatar>
        ) : (
          <>
            <span
              aria-hidden="true"
              className={cn(
                "shrink-0 rounded-full",
                isDotOnly ? "size-full" : "size-3",
                isSelf && "bg-device-avatar",
              )}
              style={dotColor ? { backgroundColor: dotColor } : undefined}
            />
            {isFavorite ? (
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 flex size-3.5 items-center justify-center rounded-full bg-surface text-warning"
              >
                <StarIcon
                  aria-hidden="true"
                  className="size-2.5 fill-current"
                />
              </span>
            ) : null}
            {hasAdminAccess ? (
              <span
                aria-hidden="true"
                className="absolute -bottom-1 -left-1 flex size-4 items-center justify-center rounded-full bg-surface text-accent"
              >
                <ShieldKeyholeIcon aria-hidden="true" className="size-3" />
              </span>
            ) : null}
          </>
        )}
        {showFullName ? (
          <span aria-hidden="true" className="max-w-40 truncate">
            {name}
          </span>
        ) : null}
      </button>
    </Marker>
  );
});

interface StackProps {
  clusterKey: string;
  lng: number;
  lat: number;
  hiddenCount: number;
  compact: boolean;
  onExpand: (key: string) => void;
}

const StackBadge = memo(function StackBadge({
  clusterKey,
  lng,
  lat,
  hiddenCount,
  compact,
  onExpand,
}: StackProps) {
  const { t } = useTranslation("map");
  return (
    <Marker
      longitude={lng}
      latitude={lat}
      anchor="center"
      offset={compact ? [14, -14] : [20, -20]}
      style={{ zIndex: 3 }}
      onClick={(event) => {
        swallow(event);
        onExpand(clusterKey);
      }}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={t("pins.expandStack", { count: hiddenCount })}
        className="relative cursor-pointer rounded-full bg-accent px-2 py-0.5 pointer-coarse:touch-target text-meta font-bold text-on-accent shadow-floating"
      >
        +{hiddenCount}
      </button>
    </Marker>
  );
});

/** A callback whose identity never changes but always calls the latest `fn`. */
function useStableCallback<A extends unknown[]>(
  fn: (...args: A) => void,
): (...args: A) => void {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  }, [fn]);
  return useCallback((...args: A) => ref.current(...args), []);
}

export interface NodePinsProps {
  pins: readonly MapPin[];
  stacks: readonly MapStack[];
  rowsByNum: ReadonlyMap<number, NodeRow>;
  /** Past the zoom where every pin shows its name in `auto` mode. */
  zoomedIn: boolean;
  /** Which name elements each pin displays. */
  labelMode?: PinLabelMode;
  /** Nodes matching the list search; others are faded. All when undefined. */
  matchingNums?: ReadonlySet<number>;
  onSelect: (num: number) => void;
  onExpandStack: (key: string) => void;
}

/**
 * Avatar pins for nodes with a position, and "+N" badges on stacks.
 *
 * DOM markers keep pins as real buttons with the avatar styling. They stay
 * smooth up to roughly `DOM_PIN_SOFT_LIMIT` (300) pins; a node DB much
 * larger than that would call for a GeoJSON symbol layer instead.
 */
export const NodePins = ({
  pins,
  stacks,
  rowsByNum,
  zoomedIn,
  labelMode = DEFAULT_PIN_LABEL_MODE,
  matchingNums,
  onSelect,
  onExpandStack,
}: NodePinsProps) => {
  const select = useStableCallback(onSelect);
  const expand = useStableCallback(onExpandStack);
  const compactStack = labelMode === "dot";
  return (
    <>
      {pins.map((pin) => {
        const row = rowsByNum.get(pin.num);
        if (!row) {
          return null;
        }
        const { showShortName, showFullName } = pinPresentation(
          pin,
          zoomedIn,
          labelMode,
        );
        return (
          <Pin
            key={`${pin.clusterKey}-${pin.num}`}
            num={pin.num}
            lng={pin.lngLat[0]}
            lat={pin.lngLat[1]}
            dx={pin.offsetPx[0]}
            dy={pin.offsetPx[1]}
            name={row.name}
            initials={row.initials}
            isFavorite={row.isFavorite}
            hasAdminAccess={row.hasAdminAccess}
            isSelf={pin.isSelf}
            isSelected={pin.isSelected}
            tone={pin.tone}
            showShortName={showShortName}
            showFullName={showFullName}
            dimmed={matchingNums !== undefined && !matchingNums.has(pin.num)}
            onSelect={select}
          />
        );
      })}
      {stacks.map((stack) => (
        <StackBadge
          key={`stack-${stack.clusterKey}`}
          clusterKey={stack.clusterKey}
          lng={stack.lngLat[0]}
          lat={stack.lngLat[1]}
          hiddenCount={stack.hiddenCount}
          compact={compactStack}
          onExpand={expand}
        />
      ))}
    </>
  );
};
