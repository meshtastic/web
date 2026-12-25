import {
  DEFAULT_PIN_LABEL_MODE,
  isPinLabelMode,
  type PinLabelMode,
} from "./mapPins.ts";

/** Which overlays the map draws, and how toggling them interacts. */

export const MAP_LAYER_KEYS = [
  "nodeMarkers",
  "directNeighbors",
  "remoteNeighbors",
  "waypoints",
  "positionPrecision",
  "heatmap",
] as const;

export type MapLayerKey = (typeof MAP_LAYER_KEYS)[number];

export type VisibilityState = Record<MapLayerKey, boolean>;

export const defaultVisibilityState: VisibilityState = {
  nodeMarkers: true,
  directNeighbors: false,
  remoteNeighbors: false,
  waypoints: true,
  positionPrecision: false,
  heatmap: false,
};

/**
 * Flips one layer. Turning the heatmap on hides everything else so the
 * heatmap can be read; the other layers can be turned back on afterwards.
 */
export const toggleLayer = (
  state: VisibilityState,
  key: MapLayerKey,
): VisibilityState => {
  if (key === "heatmap" && !state.heatmap) {
    return {
      nodeMarkers: false,
      directNeighbors: false,
      remoteNeighbors: false,
      waypoints: false,
      positionPrecision: false,
      heatmap: true,
    };
  }
  return { ...state, [key]: !state[key] };
};

export const countVisibleLayers = (state: VisibilityState): number =>
  MAP_LAYER_KEYS.filter((key) => state[key]).length;

/** What the heatmap shades: where nodes are, or how well they're heard. */
export type MapHeatmapMode = "density" | "snr";

/** The map's layer choices, kept between visits. */
export interface MapLayerSettings {
  readonly visibility: VisibilityState;
  readonly heatmapMode: MapHeatmapMode;
  readonly pinLabelMode: PinLabelMode;
}

export const defaultMapLayerSettings: MapLayerSettings = {
  visibility: defaultVisibilityState,
  heatmapMode: "density",
  pinLabelMode: DEFAULT_PIN_LABEL_MODE,
};

/** Stored layer choices; a missing or malformed value keeps its default. */
export const parseMapLayerSettings = (value: unknown): MapLayerSettings => {
  if (typeof value !== "object" || value === null) {
    return defaultMapLayerSettings;
  }
  const { visibility, heatmapMode, pinLabelMode } = value as Record<
    string,
    unknown
  >;
  const stored =
    typeof visibility === "object" && visibility !== null
      ? (visibility as Record<string, unknown>)
      : {};
  return {
    visibility: Object.fromEntries(
      MAP_LAYER_KEYS.map((key) => [
        key,
        typeof stored[key] === "boolean"
          ? stored[key]
          : defaultVisibilityState[key],
      ]),
    ) as VisibilityState,
    heatmapMode:
      heatmapMode === "density" || heatmapMode === "snr"
        ? heatmapMode
        : defaultMapLayerSettings.heatmapMode,
    pinLabelMode: isPinLabelMode(pinLabelMode)
      ? pinLabelMode
      : DEFAULT_PIN_LABEL_MODE,
  };
};
