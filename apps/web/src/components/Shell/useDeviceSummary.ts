import { useLocalRadioManaged } from "@core/hooks/useLocalRadioManaged.ts";
import {
  useLocalNodeAsProto,
  useNodeAsProto,
} from "@core/hooks/useNodesAsProto.ts";
import { useDisplayedConnection, useLocalDevice } from "@core/stores";
import { useRemotelyManagedNodeNum } from "@pages/Settings/RemoteSettingsScope.tsx";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  type DeviceSummary,
  deriveDeviceSummary,
  remotelyManagedNode,
} from "./deviceSummary.ts";

/**
 * The connected radio, as the rail, device card and device menu show it;
 * the local one even while another node's settings are open, with that
 * node in `managingRemotely`.
 */
export function useDeviceSummary(): DeviceSummary {
  const { t, i18n } = useTranslation("common");
  const locale = i18n.language;
  const myNode = useLocalNodeAsProto();
  const { metadata } = useLocalDevice();
  const connection = useDisplayedConnection();
  const firmwareVersion = metadata.get(0)?.firmwareVersion;
  const managed = useLocalRadioManaged();
  const managingNodeNum = useRemotelyManagedNodeNum();
  const managingUser = useNodeAsProto(managingNodeNum)?.user;

  return useMemo(() => {
    const fallbackName = (last4: string) => t("fallbackName", { last4 });
    const summary = deriveDeviceSummary({
      myNode,
      firmwareVersion,
      connection,
      fallbackName,
      unknownName: t("unknown.longName"),
      locale,
    });
    return {
      ...summary,
      ...(managed ? { managed } : {}),
      ...(managingNodeNum === undefined
        ? {}
        : {
            managingRemotely: remotelyManagedNode(
              managingNodeNum,
              managingUser,
              fallbackName,
            ),
          }),
    };
  }, [
    myNode,
    firmwareVersion,
    connection,
    t,
    locale,
    managed,
    managingNodeNum,
    managingUser,
  ]);
}
