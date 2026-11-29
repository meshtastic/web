import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";

const VERCEL_URL = "https://vercel.com/?utm_source=meshtastic&utm_campaign=oss";
const LEGAL_URL = "https://meshtastic.org/docs/legal";

const FooterLink = ({
  href,
  children,
}: {
  href: string;
  /** Optional so `<Trans>` can supply the link text from the translation. */
  children?: ReactNode;
}) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
  >
    {children}
  </a>
);

const Separator = () => <span aria-hidden="true">•</span>;

/**
 * Hosting credit and trademark notice under the sidebar and the page, so
 * the device card and the composer above it stay level.
 */
export const ShellFooter = () => {
  const { t } = useTranslation("ui");
  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2 text-help text-muted">
      <span>
        <Trans
          t={t}
          i18nKey="shell.footer.poweredBy"
          components={[<FooterLink key="vercel" href={VERCEL_URL} />]}
        />
      </span>
      <Separator />
      <span>{t("shell.footer.trademark")}</span>
      <Separator />
      <FooterLink href={LEGAL_URL}>{t("shell.footer.legal")}</FooterLink>
    </footer>
  );
};
