import { supportedLanguages } from "@app/i18n-config.ts";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import LanguageSwitcher from "./LanguageSwitcher.tsx";

const openMenu = async () => {
  const user = userEvent.setup();
  render(<LanguageSwitcher />);
  await user.click(screen.getByRole("button", { name: /Language:/ }));
  return user;
};

describe("LanguageSwitcher", () => {
  it("lists every supported language, including non-Latin and regional variants", async () => {
    await openMenu();
    const items = screen.getAllByRole("menuitem");
    expect(items).toHaveLength(supportedLanguages.length);

    for (const { name, flag } of supportedLanguages) {
      expect(
        screen.getByRole("menuitem", { name: `${flag} ${name}` }),
      ).toBeVisible();
    }
  });

  it("offers previously missing languages such as Ukrainian and regional Portuguese", async () => {
    await openMenu();
    expect(
      screen.getByRole("menuitem", { name: "🇺🇦 Українська" }),
    ).toBeVisible();
    expect(
      screen.getByRole("menuitem", { name: "🇧🇷 Português (Brasil)" }),
    ).toBeVisible();
    expect(
      screen.getByRole("menuitem", { name: "🇵🇹 Português (Portugal)" }),
    ).toBeVisible();
  });

  it("orders the list by flag, not by the native display name or code", async () => {
    await openMenu();
    const items = screen.getAllByRole("menuitem");
    const renderedCodes = items.map(
      (item) =>
        supportedLanguages.find((l) => item.textContent?.includes(l.name))
          ?.code,
    );
    const expectedCodes = supportedLanguages
      .toSorted((a, b) => (a.flag < b.flag ? -1 : a.flag > b.flag ? 1 : 0))
      .map((l) => l.code);
    expect(renderedCodes).toEqual(expectedCodes);
  });
});
