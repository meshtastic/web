import { Button } from "@components/UI/Button.tsx";
import { ProgressBar } from "@components/UI/ProgressBar.tsx";
import { StatusDot } from "@components/UI/StatusDot.tsx";
import { cn } from "@core/utils/cn.ts";
import { AlertCircleIcon, CheckCircle2Icon, Loader2Icon } from "lucide-react";
import { useTranslation } from "react-i18next";

/** What the bar shows once Save is pressed; `pending` before that. */
export type SaveBarStatus =
  | { readonly kind: "pending" }
  | {
      readonly kind: "saving";
      /** What's happening now, e.g. "EAO1 is restarting to apply them…". */
      readonly label: string;
      /** Which step this is, from 1; none for a save with one step. */
      readonly step?: { readonly current: number; readonly total: number };
    }
  | { readonly kind: "saved"; readonly detail: string }
  /** Saved, but the radio hasn't come back. */
  | {
      readonly kind: "unreachable";
      readonly detail: string;
      readonly onDismiss: () => void;
    };

export interface UnsavedChangesBarProps {
  /** What saving does, e.g. "Saving restarts EAO1…". */
  note: string;
  /** Shown instead of the note: invalid fields, or why a save failed. */
  error?: string;
  onReset: () => void;
  onSave: () => void;
  status?: SaveBarStatus;
  saveDisabled?: boolean;
  className?: string;
}

const PENDING: SaveBarStatus = { kind: "pending" };

/**
 * Floating bar over the bottom of the settings page while edits are
 * pending: what saving will do, Reset and Save. Once saving, it follows
 * the save through the radio's restart, then says it's saved.
 */
export const UnsavedChangesBar = ({
  note,
  error,
  onReset,
  onSave,
  status = PENDING,
  saveDisabled = false,
  className,
}: UnsavedChangesBarProps) => {
  const { t } = useTranslation("config");
  const title =
    status.kind === "pending"
      ? t("settingsLayout.unsavedTitle")
      : status.kind === "saving"
        ? t("settingsLayout.savingTitle")
        : t("settingsLayout.savedTitle");
  const detail =
    status.kind === "pending"
      ? (error ?? note)
      : status.kind === "saving"
        ? status.label
        : status.detail;
  return (
    <section
      aria-label={title}
      aria-busy={status.kind === "saving" || undefined}
      className={cn(
        "flex w-full max-w-[720px] flex-wrap items-center gap-3 rounded-panel border bg-app py-3 pr-3 pl-4.5 shadow-floating",
        status.kind === "pending" || status.kind === "unreachable"
          ? "border-warning-subtle"
          : "border-subtle",
        className,
      )}
    >
      <SaveStatusIcon kind={status.kind} />
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className="font-semibold text-header">{title}</span>
        <span
          className={cn(
            "text-body",
            status.kind === "pending" && error ? "text-danger" : "text-muted",
          )}
          aria-live="polite"
        >
          {detail}
        </span>
      </span>
      {status.kind === "pending" ? (
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={onReset}>
            {t("button.reset", { ns: "common" })}
          </Button>
          <Button variant="primary" disabled={saveDisabled} onClick={onSave}>
            {t("button.saveChanges", { ns: "common" })}
          </Button>
        </div>
      ) : status.kind === "unreachable" ? (
        <Button variant="ghost" onClick={status.onDismiss}>
          {t("button.dismiss", { ns: "common" })}
        </Button>
      ) : null}
      {status.kind === "saving" && status.step ? (
        <SaveStepBar step={status.step} className="basis-full" />
      ) : null}
    </section>
  );
};

/** The bar's leading mark: unsaved dot, spinner, tick or warning. */
export const SaveStatusIcon = ({ kind }: { kind: SaveBarStatus["kind"] }) =>
  kind === "saving" ? (
    <Loader2Icon
      aria-hidden="true"
      className="size-4 shrink-0 animate-spin text-accent motion-reduce:animate-none"
    />
  ) : kind === "saved" ? (
    <CheckCircle2Icon
      aria-hidden="true"
      className="size-4 shrink-0 text-online"
    />
  ) : kind === "unreachable" ? (
    <AlertCircleIcon
      aria-hidden="true"
      className="size-4 shrink-0 text-warning"
    />
  ) : (
    <StatusDot status="dirty" size="md" label={null} />
  );

/** How far through its steps a save is, each step filling as it runs. */
export const SaveStepBar = ({
  step,
  className,
}: {
  step: { readonly current: number; readonly total: number };
  className?: string;
}) => {
  const { t } = useTranslation("ui");
  return (
    <ProgressBar
      className={className}
      label={t("primitives.stepOf", step)}
      value={((step.current - 0.5) / step.total) * 100}
    />
  );
};
