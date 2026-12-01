import { Dialog, DialogContent, DialogTitle } from "@components/UI/Dialog.tsx";
import { Button } from "@components/UI/Button.tsx";
import { useDeviceStore } from "@core/stores";
import { cn } from "@core/utils/cn.ts";
import { useConnections } from "@app/pages/Connections/useConnections";
import { useLockdown } from "@core/hooks/useLockdown.ts";
import { useConnectionProgress, useSignal } from "@core/kmp/hooks";
import { restartingFromSave } from "@core/settings/saveProgress.ts";
import { Bluetooth, Cable, CheckCircle2, Globe, Loader2 } from "lucide-react";
import type { ComponentType, ReactElement } from "react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

const STUCK_THRESHOLD_MS = 15_000;

const TRANSPORT_ICON: Record<
  "http" | "bluetooth" | "serial",
  ComponentType<{ className?: string }>
> = {
  http: Globe,
  bluetooth: Bluetooth,
  serial: Cable,
};

/**
 * Hero-card connect overlay. Visible while any saved connection's status
 * is "connecting" or "configuring" — driven from the saved-connection
 * status field rather than `device.connectionPhase` so the overlay shows
 * during transport-open + storage-open (the device entry doesn't exist
 * yet during those phases).
 *
 * Center: device name + transport icon with an animated radial pulse.
 * Surrounding: 4 stat chips (Identity / Channels / Nodes / Metadata)
 * that flip from gray to green as the SDK reports each piece arriving.
 * Auto-dismisses on "configured" (with a brief success state) or
 * "disconnected" / "error".
 */
export const ConnectingOverlay = (): ReactElement | null => {
  const savedConnections = useDeviceStore((s) => s.savedConnections);
  const progress = useConnectionProgress();
  const { disconnect } = useConnections();
  const { t } = useTranslation("connections");
  // A locked radio waits for its passphrase; LockdownGate asks for it.
  const { isLocked } = useLockdown();
  // The settings page shows a save's restart in its own save bar.
  const savingRestart = useSignal(restartingFromSave);

  const active = savedConnections.find(
    (c) => c.status === "connecting" || c.status === "configuring",
  );

  // Stuck-detection: once an attempt has been visible for STUCK_THRESHOLD_MS,
  // surface a Cancel button so the user can bail out of the overlay even when
  // the handshake never completes (firmware in CLI / bootloader, framing
  // out of sync, etc.). Resets when a fresh attempt starts.
  const [showCancel, setShowCancel] = useState(false);
  useEffect(() => {
    if (!active) {
      setShowCancel(false);
      return;
    }
    setShowCancel(false);
    const t = setTimeout(() => setShowCancel(true), STUCK_THRESHOLD_MS);
    return () => clearTimeout(t);
  }, [active?.id]);
  // Cancel appears late, after the dialog took focus; move focus onto it
  // so keyboard and screen reader users find the way out.
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (showCancel) cancelRef.current?.focus();
  }, [showCancel]);

  if (!active || isLocked || savingRestart) return null;

  const Icon = TRANSPORT_ICON[active.type];
  const counters =
    progress.phase === "configuring" || progress.phase === "configured"
      ? progress.received
      : {
          config: 0,
          modules: 0,
          channels: 0,
          nodes: 0,
          myInfo: false,
          metadata: false,
        };

  const isConnecting = active.status === "connecting";
  // A connection that has been connected before is being reconnected.
  const title =
    active.reconnect || active.lastConnectedAt !== undefined
      ? t("overlay.title.reconnecting")
      : t("overlay.title.connecting");
  // The SDK reports which reconnect attempt it is on.
  const phaseLabel = active.reconnect
    ? t("overlay.phase.reconnecting", {
        attempt: active.reconnect.attempt,
        max: active.reconnect.maxAttempts,
      })
    : isConnecting
      ? t("overlay.phase.connecting", { defaultValue: "Opening transport…" })
      : t("overlay.phase.configuring", {
          defaultValue: "Streaming configuration…",
        });

  return (
    <Dialog open>
      <DialogContent
        className="max-w-md overflow-hidden bg-surface p-0 text-primary shadow-dialog"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <div className="flex flex-col items-center gap-6 px-8 pt-10 pb-8">
          {/* Hero icon with radial pings — uses the theme accent color so light
              and dark modes both look at-home. */}
          <div className="relative flex h-28 w-28 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-accent/20 [animation-duration:1.8s]" />
            <span className="absolute inset-3 animate-ping rounded-full bg-accent/30 [animation-duration:2.4s] [animation-delay:0.4s]" />
            <span className="absolute inset-6 rounded-full bg-accent shadow-lg shadow-accent/40" />
            <Icon className="relative h-9 w-9 text-on-accent" />
          </div>

          {/* What's happening, to which device, and the current phase */}
          <div className="flex flex-col items-center gap-1 text-center">
            <DialogTitle className="text-2xl font-semibold tracking-tight text-primary">
              {title}
            </DialogTitle>
            <div className="text-lg font-medium text-primary">
              {active.name}
            </div>
            <div className="mt-1 inline-flex items-center gap-2 text-base text-secondary">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {phaseLabel}
            </div>
          </div>

          {/* Stat chips — 2x2 grid */}
          <div className="grid w-full grid-cols-2 gap-2">
            <Chip
              label={t("overlay.chip.identity", { defaultValue: "Identity" })}
              done={counters.myInfo}
            />
            <Chip
              label={t("overlay.chip.metadata", { defaultValue: "Metadata" })}
              done={counters.metadata}
            />
            <Chip
              label={t("overlay.chip.channels", { defaultValue: "Channels" })}
              count={counters.channels}
              done={counters.channels > 0 && progress.phase === "configured"}
            />
            <Chip
              label={t("overlay.chip.nodes", { defaultValue: "Nodes" })}
              count={counters.nodes}
              done={counters.nodes > 0 && progress.phase === "configured"}
            />
          </div>

          {showCancel && (
            <div className="flex w-full flex-col items-center gap-2">
              <p className="text-center text-sm text-secondary">
                {t("overlay.stuckHint", {
                  defaultValue:
                    "Taking longer than usual. The device may be in CLI / bootloader mode, or the firmware isn't responding to config requests.",
                })}
              </p>
              <Button
                ref={cancelRef}
                type="button"
                variant="outline"
                onClick={() => void disconnect(active.id)}
              >
                {t("overlay.cancel", { defaultValue: "Cancel" })}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

interface ChipProps {
  label: string;
  count?: number;
  done: boolean;
}

function Chip({ label, count, done }: ChipProps): ReactElement {
  const filled = count !== undefined ? count > 0 : done;
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-base transition-colors",
        filled
          ? "border-accent-tint bg-accent-tint text-on-accent-tint"
          : "border-control bg-inset text-secondary",
      )}
    >
      <span className="font-medium">{label}</span>
      {count !== undefined ? (
        <span className="font-mono text-sm tabular-nums">{count}</span>
      ) : done ? (
        <CheckCircle2 className="h-5 w-5 text-accent" />
      ) : (
        <span className="h-5 w-5 rounded-full border border-dashed border-input" />
      )}
    </div>
  );
}
