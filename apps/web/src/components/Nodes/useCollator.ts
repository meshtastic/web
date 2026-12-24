import { useMemo } from "react";
import { useTranslation } from "react-i18next";

/** Case- and accent-insensitive collator for the UI language,
 * with optional numeric sorting. */
export function useCollator({
  numeric,
}: { numeric?: boolean } = {}): Intl.Collator {
  const { i18n } = useTranslation();
  return useMemo(
    () =>
      new Intl.Collator(i18n.language, {
        sensitivity: "base",
        numeric,
      }),
    [i18n.language, numeric],
  );
}
