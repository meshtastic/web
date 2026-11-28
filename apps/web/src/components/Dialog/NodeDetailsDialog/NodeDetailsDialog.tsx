import { NodeTelemetry } from "@components/Dialog/NodeDetailsDialog/NodeTelemetry.tsx";
import { DeviceImage } from "@components/generic/DeviceImage.tsx";
import { NodeTrustIndicators } from "@components/generic/NodeTrustIndicators.tsx";
import { TimeAgo } from "@components/generic/TimeAgo.tsx";
import { Uptime } from "@components/generic/Uptime.tsx";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@components/UI/Accordion.tsx";
import { Button } from "@components/UI/Button.tsx";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@components/UI/Dialog.tsx";
import { Separator } from "@components/UI/Separator.tsx";
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@components/UI/Tooltip.tsx";
import { useFavoriteNode } from "@core/hooks/useFavoriteNode.ts";
import { useIgnoreNode } from "@core/hooks/useIgnoreNode.ts";
import { toast } from "@core/hooks/useToast.ts";
import { useNodeAsProto } from "@core/hooks/useNodesAsProto.ts";
import { useActiveClient } from "@core/kmp/hooks";
import { useAppStore, useDevice } from "@core/stores";
import { cn } from "@core/utils/cn.ts";
import { Protobuf } from "@core/protobuf.ts";
import { numberToHexUnpadded } from "@noble/curves/utils.js";
import { useNavigate } from "@tanstack/react-router";
import { base64Encode } from "@bufbuild/protobuf/wire";
import {
  BellIcon,
  BellOffIcon,
  MapPinnedIcon,
  MessageSquareIcon,
  ShieldCheckIcon,
  StarIcon,
  TrashIcon,
  WaypointsIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

export interface NodeDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const NodeDetailsDialog = ({
  open,
  onOpenChange,
}: NodeDetailsDialogProps) => {
  const { t } = useTranslation("dialog");
  const { setDialogOpen } = useDevice();
  const connection = useActiveClient();
  const navigate = useNavigate();
  const { setNodeNumToBeRemoved, nodeNumDetails } = useAppStore();
  const { updateFavorite } = useFavoriteNode();
  const { updateIgnored } = useIgnoreNode();

  const node = useNodeAsProto(nodeNumDetails);

  const [isFavoriteState, setIsFavoriteState] = useState<boolean>(
    node?.isFavorite ?? false,
  );
  const [isIgnoredState, setIsIgnoredState] = useState<boolean>(
    node?.isIgnored ?? false,
  );

  useEffect(() => {
    if (!node) {
      return;
    }
    setIsFavoriteState(node?.isFavorite);
    setIsIgnoredState(node?.isIgnored);
  }, [node]);

  if (!node) {
    return;
  }

  function handleDirectMessage() {
    if (!node) {
      return;
    }
    navigate({ to: `/messages/direct/${node.num}` });
    setDialogOpen("nodeDetails", false);
  }

  function handleRequestPosition() {
    if (!node) {
      return;
    }

    toast({
      title: t("toast.requestingPosition.title", { ns: "ui" }),
    });
    connection?.requestPosition(node.num).then(() =>
      toast({
        title: t("toast.positionRequestSent.title", { ns: "ui" }),
      }),
    );
    onOpenChange(false);
  }

  function handleTraceroute() {
    if (!node) {
      return;
    }

    toast({
      title: t("toast.sendingTraceroute.title", { ns: "ui" }),
    });
    connection?.traceRoute(node.num).then(() =>
      toast({
        title: t("toast.tracerouteSent.title", { ns: "ui" }),
      }),
    );
    onOpenChange(false);
  }

  function handleInitiateKeyVerification() {
    if (!node) {
      return;
    }
    connection
      ?.sendKeyVerification(
        Protobuf.Admin.KeyVerificationAdmin_MessageType.INITIATE_VERIFICATION,
        node.num,
        0n,
      )
      .catch((error) => {
        console.error("Failed to initiate key verification:", error);
      });
    onOpenChange(false);
  }

  function handleNodeRemove() {
    if (!node) {
      return;
    }

    setNodeNumToBeRemoved(node?.num);
    setDialogOpen("nodeRemoval", true);
    onOpenChange(false);
  }

  function handleToggleFavorite() {
    if (!node) {
      return;
    }

    updateFavorite({ nodeNum: node.num, isFavorite: !isFavoriteState });
    setIsFavoriteState(!isFavoriteState);
  }

  function handleToggleIgnored() {
    if (!node) {
      return;
    }

    updateIgnored({ nodeNum: node.num, isIgnored: !isIgnoredState });
    setIsIgnoredState(!isIgnoredState);
  }

  const deviceMetricsMap = [
    {
      key: "airUtilTx",
      label: t("nodeDetails.airTxUtilization"),
      value: node.deviceMetrics?.airUtilTx,
      format: (val: number) => `${val.toFixed(2)}%`,
    },
    {
      key: "channelUtilization",
      label: t("nodeDetails.channelUtilization"),
      value: node.deviceMetrics?.channelUtilization,
      format: (val: number) => `${val.toFixed(2)}%`,
    },
    {
      key: "batteryLevel",
      label: t("nodeDetails.batteryLevel"),
      value: node.deviceMetrics?.batteryLevel,
      format: (val: number) =>
        val === 101 ? t("batteryStatus.pluggedIn") : `${val.toFixed(2)}%`,
    },
    {
      key: "voltage",
      label: t("nodeDetails.voltage"),
      value:
        typeof node.deviceMetrics?.voltage === "number"
          ? Math.abs(node.deviceMetrics?.voltage)
          : undefined,
      format: (val: number) => `${val.toFixed(2)}V`,
    },
  ];

  const sectionClassName =
    "text-primary bg-inset border border-subtle p-4 rounded-card mt-3";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined}>
        <DialogClose />
        <DialogHeader>
          <DialogTitle>
            {t("nodeDetails.title", {
              interpolation: { escapeValue: false },
              identifier: `${node.user?.longName ?? t("unknown.shortName")} (${
                node.user?.shortName ?? t("unknown.shortName")
              })`,
            })}
            <NodeTrustIndicators
              node={node}
              size={16}
              className="ml-2 align-middle"
            />
          </DialogTitle>
        </DialogHeader>
        <DialogFooter>
          <div className="w-full ">
            <div className="flex flex-row flex-wrap space-y-1">
              <Button
                className="mr-1"
                name="message"
                onClick={handleDirectMessage}
              >
                <MessageSquareIcon className="mr-2" />
                {t("nodeDetails.message")}
              </Button>
              <Button
                className="mr-1"
                name="traceRoute"
                onClick={handleTraceroute}
              >
                <WaypointsIcon className="mr-2" />
                {t("nodeDetails.traceRoute")}
              </Button>
              <Button
                className="mr-1"
                onClick={handleToggleFavorite}
                aria-label={
                  isFavoriteState
                    ? t("details.removeFavorite", { ns: "nodes" })
                    : t("details.addFavorite", { ns: "nodes" })
                }
              >
                <StarIcon
                  className={cn(
                    isFavoriteState ? "fill-dirty stroke-dirty" : "",
                  )}
                />
              </Button>
              {node.user?.publicKey && node.user.publicKey.length > 0 && (
                <Button
                  className="mr-1"
                  name="verifyKey"
                  onClick={handleInitiateKeyVerification}
                >
                  <ShieldCheckIcon className="mr-2" />
                  {t("nodeDetails.verifyKey")}
                </Button>
              )}
              <div className="flex flex-1 justify-start" />

              <TooltipProvider delayDuration={300}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      className={cn(
                        "flex justify-end mr-1",
                        isIgnoredState
                          ? "border border-danger bg-danger text-on-danger hover:border-danger-strong hover:opacity-100"
                          : "",
                      )}
                      aria-label={
                        isIgnoredState
                          ? t("nodeDetails.unignoreNode")
                          : t("nodeDetails.ignoreNode")
                      }
                      onClick={handleToggleIgnored}
                    >
                      {isIgnoredState ? <BellIcon /> : <BellOffIcon />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {isIgnoredState
                      ? t("nodeDetails.unignoreNode")
                      : t("nodeDetails.ignoreNode")}
                    <TooltipArrow className="fill-[var(--mt-bg-raised)]" />
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>

              <TooltipProvider delayDuration={300}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="destructive"
                      className="flex justify-end"
                      aria-label={t("nodeDetails.removeNode")}
                      onClick={handleNodeRemove}
                    >
                      <TrashIcon />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {t("nodeDetails.removeNode")}
                    <TooltipArrow className="fill-[var(--mt-bg-raised)]" />
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>

            <Separator className="mt-5 mb-2" />

            <div className="flex flex-col flex-wrap space-x-1 space-y-1">
              <div className="flex flex-row space-x-2">
                <div className="w-full bg-inset text-primary border border-subtle p-3 rounded-card">
                  <p className="text-lg font-semibold">
                    {t("nodeDetails.details")}
                  </p>
                  <table className="table-fixed w-full">
                    <tbody>
                      <tr>
                        <td>{t("nodeDetails.nodeNumber")}</td>
                        <td>{node.num}</td>
                      </tr>
                      <tr>
                        <td>{t("nodeDetails.nodeHexPrefix")}</td>
                        <td>!{numberToHexUnpadded(node.num)}</td>
                      </tr>
                      <tr>
                        <td>{t("nodeDetails.role")}</td>
                        <td>
                          {Protobuf.Config.Config_DeviceConfig_Role[
                            node.user?.role ?? 0
                          ]?.replace(/_/g, " ")}
                        </td>
                      </tr>
                      <tr>
                        <td>{t("nodeDetails.lastHeard")}</td>
                        <td>
                          {node.lastHeard === 0 ? (
                            t("nodesTable.lastHeardStatus.never", {
                              ns: "nodes",
                            })
                          ) : (
                            <TimeAgo timestamp={node.lastHeard * 1000} />
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td>{t("nodeDetails.hardware")}</td>
                        <td>
                          {(
                            Protobuf.Mesh.HardwareModel[
                              node.user?.hwModel ?? 0
                            ] ?? t("unknown.shortName")
                          ).replace(/_/g, " ")}
                        </td>
                      </tr>
                      {node.status && (
                        <tr>
                          <td>{t("nodeDetails.statusMessage")}</td>
                          <td className="break-words">{node.status}</td>
                        </tr>
                      )}
                      <tr>
                        <td>{t("nodeDetails.messageable")}</td>
                        <td>
                          {node.user?.isUnmessagable ? t("no") : t("yes")}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <DeviceImage
                  className="w-40 p-2 rounded-card border border-subtle bg-inset"
                  deviceType={
                    Protobuf.Mesh.HardwareModel[node.user?.hwModel ?? 0] ??
                    "UNKNOWN"
                  }
                />
              </div>
            </div>

            <div>
              <div className={sectionClassName}>
                <p className="text-lg font-semibold">
                  {t("nodeDetails.security")}
                </p>
                <table className="table-auto w-full">
                  <tbody>
                    <tr>
                      <td className="pr-2">{t("nodeDetails.publicKey")}</td>
                      <td>
                        <pre className="text-meta pt-0.5">
                          {node.user?.publicKey &&
                          node.user?.publicKey.length > 0
                            ? base64Encode(node.user.publicKey)
                            : t("unknown.longName")}
                        </pre>
                      </td>
                    </tr>
                    <tr>
                      <td></td>
                      <td>
                        {node.isKeyManuallyVerified
                          ? t("nodeDetails.KeyManuallyVerifiedTrue")
                          : t("nodeDetails.KeyManuallyVerifiedFalse")}
                      </td>
                    </tr>
                    {node.hasXeddsaSigned && (
                      <tr>
                        <td></td>
                        <td>{t("nodeDetails.signedTrue")}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className={sectionClassName}>
                <p className="text-lg font-semibold">
                  {t("nodeDetails.position")}
                </p>

                {node.position ? (
                  <table className="table-auto w-full">
                    <tbody>
                      {node.position.latitudeI && node.position.longitudeI && (
                        <tr>
                          <td>{t("locationResponse.coordinates")}</td>
                          <td>
                            <a
                              className="text-accent underline-offset-4 hover:text-accent-hover hover:underline"
                              href={`https://www.openstreetmap.org/?mlat=${
                                node.position.latitudeI / 1e7
                              }&mlon=${node.position.longitudeI / 1e7}&layers=N`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {node.position.latitudeI / 1e7},{" "}
                              {node.position.longitudeI / 1e7}
                            </a>
                          </td>
                        </tr>
                      )}
                      {node.position.altitude && (
                        <tr>
                          <td>{t("locationResponse.altitude")}</td>
                          <td>
                            {node.position.altitude}
                            {t("unit.meter.suffix")}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                ) : (
                  <p>{t("unknown.longName")}</p>
                )}
                <Button
                  onClick={handleRequestPosition}
                  name="requestPosition"
                  className="mt-2"
                >
                  <MapPinnedIcon className="mr-2" />
                  {t("nodeDetails.requestPosition")}
                </Button>
              </div>

              {node.deviceMetrics && (
                <div className={sectionClassName}>
                  <p className="text-lg font-semibold text-primary">
                    {t("nodeDetails.deviceMetrics")}
                  </p>
                  <table className="table-fixed w-full">
                    <tbody>
                      {deviceMetricsMap
                        .filter((metric) => metric.value !== undefined)
                        .map((metric) => (
                          <tr key={metric.key}>
                            <td>{metric.label}: </td>
                            <td>{metric.format(metric?.value ?? 0)}</td>
                          </tr>
                        ))}
                      {node.deviceMetrics.uptimeSeconds && (
                        <tr>
                          <td>{t("nodeDetails.uptime")}</td>
                          <td>
                            <Uptime
                              seconds={node.deviceMetrics.uptimeSeconds}
                            />
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              <NodeTelemetry nodeNum={node.num} className={sectionClassName} />
            </div>

            <div className="text-primary w-full max-w-[464px] bg-inset border border-subtle rounded-card mt-3">
              <Accordion className="AccordionRoot" type="single" collapsible>
                <AccordionItem className="AccordionItem" value="item-1">
                  <AccordionTrigger>
                    <p className="text-lg font-semibold text-primary">
                      {t("nodeDetails.allRawMetrics")}
                    </p>
                  </AccordionTrigger>
                  <AccordionContent className="overflow-x-scroll">
                    <pre className="text-meta w-full">
                      {JSON.stringify(node, null, 2)}
                    </pre>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
