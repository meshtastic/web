import { Protobuf } from "@core/protobuf.ts";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import uiEN from "@public/i18n/locales/en/ui.json" with { type: "json" };
import i18n from "i18next";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { FilterControl } from "./FilterControl.tsx";
import { useFilterNode } from "./useFilterNode.ts";

beforeAll(() => {
  if (!i18n.hasResourceBundle("en", "ui")) {
    i18n.addResourceBundle("en", "ui", uiEN);
  }
});

function TestFilterControl() {
  const { defaultFilterValues } = useFilterNode();

  return (
    <FilterControl
      filterState={defaultFilterValues}
      defaultFilterValues={defaultFilterValues}
      setFilterState={vi.fn()}
    />
  );
}

describe("FilterControl", () => {
  it("lists all hardware filter options in natural alphabetical order", async () => {
    const user = userEvent.setup();

    render(<TestFilterControl />);

    await user.click(screen.getByRole("button", { name: /^filter$/i }));

    await user.click(screen.getByRole("button", { name: /^hardware$/i }));

    const checkboxes = screen.getAllByRole("checkbox");

    const labels = checkboxes.map(
      (checkbox) => checkbox.closest("label")?.textContent?.trim() ?? "",
    );

    const hardwareModels = Object.values(Protobuf.Mesh.HardwareModel).filter(
      (v): v is string => typeof v === "string",
    );

    // Every hardware model should appear exactly once.
    expect(labels).toHaveLength(hardwareModels.length);
    expect(new Set(labels.map((label) => label.replace(/ /g, "_")))).toEqual(
      new Set(hardwareModels),
    );

    // Enum identifiers should be displayed as readable labels.
    expect(labels).toContain("HELTEC V3");

    // Model numbers should sort numerically.
    expect(labels).toContain("RAK4631");
    expect(labels).toContain("RAK11200");
    expect(labels.indexOf("RAK4631")).toBeLessThan(labels.indexOf("RAK11200"));

    // Each label should precede or equal the next label.
    const collator = new Intl.Collator(i18n.language, {
      sensitivity: "base",
      numeric: true,
    });

    for (const [index, label] of labels.entries()) {
      const next = labels[index + 1];
      if (next !== undefined) {
        expect(collator.compare(label, next)).toBeLessThanOrEqual(0);
      }
    }
  });
});
