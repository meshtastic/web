import { Kbd } from "@components/UI/Kbd.tsx";
import { cn } from "@core/utils/cn.ts";
import { useTranslation } from "react-i18next";

/** "G then M": two keys pressed one after the other. */
export const KeySequence = ({
  keys,
  className,
}: {
  keys: readonly [string, string];
  className?: string;
}) => {
  const { t } = useTranslation("commandPalette");
  const [first, second] = keys;
  return (
    <span className={cn("flex items-center gap-1", className)}>
      <span aria-hidden="true" className="flex items-center gap-1">
        <Kbd>{first}</Kbd>
        {t("keys.then")}
        <Kbd>{second}</Kbd>
      </span>
      <span className="sr-only">
        {t("primitives.shortcut", {
          ns: "ui",
          keys: t("keys.sequence", { first, second }),
        })}
      </span>
    </span>
  );
};
