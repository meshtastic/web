import { NodeAvatar } from "@components/UI/NodeAvatar.tsx";
import { ChevronsUpDownIcon, LoaderCircleIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DeviceMenu } from "./DeviceMenu.tsx";
import {
  type DeviceCardFact,
  deviceCardFacts,
  isInProgress,
  presenceForState,
  shownDevice,
} from "./deviceSummary.ts";
import {
  deviceButtonLabel,
  stateLabelKeys,
  transportLabelKeys,
} from "./shellLabels.ts";
import { useDeviceSummary } from "./useDeviceSummary.ts";

/** Connected radio summary pinned to the bottom of a page sidebar. */
export const DeviceCard = () => {
  const { t } = useTranslation("ui");
  const summary = useDeviceSummary();

  const factText = (fact: DeviceCardFact): string => {
    switch (fact.kind) {
      case "state":
        return t(stateLabelKeys[fact.state]);
      case "transport":
        return t(transportLabelKeys[fact.transport]);
      case "voltage":
        return t("shell.volts", { value: fact.value });
      case "firmware":
        return t("shell.firmwareShort", { version: fact.version });
    }
  };
  const shown = shownDevice(summary);
  // While managing another node, the subtitle names the radio it goes through.
  const facts = shown.via
    ? t("shell.viaRadio", { radio: shown.via })
    : deviceCardFacts(summary).map(factText).join(" · ");

  return (
    // The whole card opens the device menu, named like the rail's button.
    <div className="p-2">
      <DeviceMenu side="top" align="end">
        <button
          type="button"
          aria-label={deviceButtonLabel(summary, t)}
          className="flex min-h-16 w-full cursor-pointer items-center gap-2.5 rounded-card border border-subtle bg-app p-2.5 text-left transition-colors hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <NodeAvatar
            initials={shown.initials}
            tone={{ kind: "device" }}
            size="sm"
            presence={presenceForState[summary.state]}
            // Other states are spelled out in the subtitle.
            presenceLabel={
              summary.connected ? t(stateLabelKeys.connected) : null
            }
            cutout="app"
            adminAccess={shown.via !== undefined}
          />
          <span className="flex min-w-0 flex-1 flex-col gap-px">
            <span className="truncate text-help font-semibold">
              {shown.name}
            </span>
            {facts ? (
              <span className="flex min-w-0 items-center gap-1 text-meta text-muted">
                {!shown.via && isInProgress(summary.state) ? (
                  <LoaderCircleIcon
                    aria-hidden="true"
                    className="size-3 shrink-0 animate-spin"
                  />
                ) : null}
                <span className="truncate">{facts}</span>
              </span>
            ) : null}
          </span>
          <ChevronsUpDownIcon
            aria-hidden="true"
            className="mx-2 size-[18px] shrink-0 text-muted"
          />
        </button>
      </DeviceMenu>
    </div>
  );
};
