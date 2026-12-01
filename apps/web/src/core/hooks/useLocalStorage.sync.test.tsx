import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeEach, expect, it } from "vitest";
import useLocalStorage from "./useLocalStorage.ts";

// As the details panel: its close button and the header's toggle live in
// different components, each holding the key.
const Close = () => {
  const [, setOpen] = useLocalStorage("panel", true);
  return <button onClick={() => setOpen(false)}>Close</button>;
};
const Toggle = () => {
  const [open, setOpen] = useLocalStorage("panel", true);
  return (
    <button aria-pressed={open} onClick={() => setOpen((was) => !was)}>
      Toggle
    </button>
  );
};

beforeEach(() => localStorage.clear());

it("lets a toggle build on another component's update", () => {
  render(
    <StrictMode>
      <Toggle />
      <Close />
    </StrictMode>,
  );
  const toggle = screen.getByRole("button", { name: "Toggle" });
  act(() => fireEvent.click(screen.getByRole("button", { name: "Close" })));
  expect(toggle).toHaveAttribute("aria-pressed", "false");
  act(() => fireEvent.click(toggle));
  expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(localStorage.getItem("panel")).toBe("true");
});
