import { useNodeAsProto } from "@core/hooks/useNodesAsProto.ts";
import type { Protobuf } from "@core/protobuf.ts";
import type { Types } from "@meshtastic/web-sdk";
import { numberToHexUnpadded } from "@noble/curves/utils.js";
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../UI/Dialog.tsx";

export interface LocationResponseDialogProps {
  location: Types.PacketMetadata<Protobuf.Mesh.Position> | undefined;
  open: boolean;
  onOpenChange: () => void;
}

export const LocationResponseDialog = ({
  location,
  open,
  onOpenChange,
}: LocationResponseDialogProps) => {
  const { t } = useTranslation("dialog");
  const from = useNodeAsProto(location?.from ?? 0);
  const longName =
    from?.user?.longName ??
    (from ? `!${numberToHexUnpadded(from?.num)}` : t("unknown.shortName"));
  const shortName =
    from?.user?.shortName ??
    (from
      ? `${numberToHexUnpadded(from?.num).substring(0, 4)}`
      : t("unknown.shortName"));

  const position = location?.data;

  const hasCoordinates =
    position &&
    typeof position.latitudeI === "number" &&
    typeof position.longitudeI === "number" &&
    typeof position.altitude === "number";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogClose />
        <DialogHeader>
          <DialogTitle>
            {t("locationResponse.title", {
              interpolation: { escapeValue: false },
              identifier: `${longName} (${shortName})`,
            })}
          </DialogTitle>
        </DialogHeader>
        <DialogDescription>
          {hasCoordinates ? (
            <div className="ml-5 flex">
              <span className="ml-4 border-l-2 border-l-control pl-2 text-primary">
                <p>
                  {t("locationResponse.coordinates")}
                  <a
                    className="text-accent underline-offset-4 hover:text-accent-hover hover:underline"
                    href={`https://www.openstreetmap.org/?mlat=${
                      position.latitudeI ?? 0 / 1e7
                    }&mlon=${position.longitudeI ?? 0 / 1e7}&layers=N`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {" "}
                    {position.latitudeI ?? 0 / 1e7},{" "}
                    {position.longitudeI ?? 0 / 1e7}
                  </a>
                </p>
                <p>
                  {t("locationResponse.altitude")} {position.altitude}
                  {(position.altitude ?? 0) < 1
                    ? t("unit.meter.one")
                    : t("unit.meter.plural")}
                </p>
              </span>
            </div>
          ) : (
            // Optional: Show a message if coordinates are not available
            <p className="text-primary">
              {t("locationResponse.noCoordinates")}
            </p>
          )}
        </DialogDescription>
      </DialogContent>
    </Dialog>
  );
};
