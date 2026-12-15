import type { HeatmapMode } from "@components/PageComponents/Map/Layers/HeatmapLayer.tsx";
import { Segmented } from "@components/UI/Segmented.tsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@components/UI/Select.tsx";
import {
  MAP_LAYER_KEYS,
  type MapLayerKey,
  type VisibilityState,
} from "@core/nodes/mapLayers.ts";
import {
  DEFAULT_PIN_LABEL_MODE,
  isPinLabelMode,
  PIN_LABEL_MODES,
  type PinLabelMode,
} from "@core/nodes/mapPins.ts";
import { cn } from "@core/utils/cn.ts";
import { useId } from "react";
import { useTranslation } from "react-i18next";

export interface LayersControlProps {
  visibility: VisibilityState;
  onToggle: (key: MapLayerKey) => void;
  pinLabelMode?: PinLabelMode;
  onPinLabelModeChange?: (mode: PinLabelMode) => void;
  heatmapMode: HeatmapMode;
  onHeatmapModeChange: (mode: HeatmapMode) => void;
  className?: string;
}

/** Checkboxes for the map overlays, plus node pin labels and heatmap mode. */
export const LayersControl = ({
  visibility,
  onToggle,
  pinLabelMode = DEFAULT_PIN_LABEL_MODE,
  onPinLabelModeChange,
  heatmapMode,
  onHeatmapModeChange,
  className,
}: LayersControlProps) => {
  const { t } = useTranslation("map");
  const headingId = useId();
  const pinLabelId = useId();
  const pinLabelHeadingId = useId();
  return (
    <fieldset
      aria-labelledby={headingId}
      className={cn(
        "m-0 flex min-w-0 flex-col gap-2 rounded-panel border border-control bg-surface p-3 text-primary",
        className,
      )}
    >
      <h2
        id={headingId}
        className="m-0 mb-0.5 text-meta font-semibold tracking-[0.06em] text-muted uppercase"
      >
        {t("layers.title")}
      </h2>
      {MAP_LAYER_KEYS.map((key) => {
        const isNodeMarkersVisible =
          key === "nodeMarkers" && visibility.nodeMarkers;
        return (
          <div key={key} className="flex flex-col gap-1.5">
            <label className="flex min-h-6 cursor-pointer items-center gap-2 text-help">
              <input
                type="checkbox"
                checked={visibility[key]}
                onChange={() => onToggle(key)}
                className="size-4 cursor-pointer accent-accent"
              />
              {t(`layers.${key}`)}
            </label>
            {isNodeMarkersVisible && onPinLabelModeChange ? (
              <div className="ml-6 flex flex-col gap-1">
                <label
                  id={pinLabelHeadingId}
                  htmlFor={pinLabelId}
                  className="text-meta text-muted"
                >
                  {t("layers.pinLabels")}
                </label>
                <Select
                  value={pinLabelMode}
                  onValueChange={(value) => {
                    if (isPinLabelMode(value)) {
                      onPinLabelModeChange(value);
                    }
                  }}
                >
                  <SelectTrigger
                    id={pinLabelId}
                    aria-labelledby={pinLabelHeadingId}
                    className="h-8 min-h-11 w-full px-2.5 text-help"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PIN_LABEL_MODES.map((mode) => (
                      <SelectItem key={mode} value={mode} className="text-help">
                        {t(`layers.pinLabelModes.${mode}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
          </div>
        );
      })}
      {visibility.heatmap ? (
        <Segmented
          aria-label={t("layers.heatmapMode")}
          size="sm"
          options={[
            { value: "density", label: t("layers.density") },
            { value: "snr", label: t("layers.snr") },
          ]}
          value={heatmapMode}
          onValueChange={onHeatmapModeChange}
          className="ml-6 self-start"
        />
      ) : null}
    </fieldset>
  );
};
