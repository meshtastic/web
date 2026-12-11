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
  it("lists hardware filter options in alphabetical order", async () => {
    const user = userEvent.setup();

    render(<TestFilterControl />);

    await user.click(screen.getByRole("button", { name: /^filter$/i }));

    await user.click(screen.getByRole("button", { name: /^hardware$/i }));

    const checkboxes = screen.getAllByRole("checkbox");

    const labels = checkboxes.map(
      (checkbox) => checkbox.closest("label")?.textContent?.trim() ?? "",
    );

    const expectedLabels = Object.values(Protobuf.Mesh.HardwareModel)
      .filter((v): v is number => typeof v === "number")
      .map((v) =>
        (Protobuf.Mesh.HardwareModel[v] ?? "UNKNOWN").replace(/_/g, " "),
      )
      .sort((a, b) => a.localeCompare(b));

    expect(labels.length).toBeGreaterThan(0);
    expect(labels).toEqual(expectedLabels);
  });
});
