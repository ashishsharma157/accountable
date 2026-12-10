import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { Chips } from "./Chips";

test("the chosen chip is pressed, counts are shown, and a click chooses", async () => {
  const onChange = vi.fn();
  render(
    <Chips
      label="Status"
      value="all"
      onChange={onChange}
      options={[
        { value: "all", label: "All", count: 1200 },
        { value: "lead", label: "Lead" },
      ]}
    />,
  );
  const group = screen.getByRole("group", { name: "Status" });
  expect(group).toBeInTheDocument();
  const all = screen.getByRole("button", { name: /^All/ });
  expect(all).toHaveTextContent("All1,200");
  expect(all).toHaveAttribute("aria-pressed", "true");
  const lead = screen.getByRole("button", { name: "Lead" });
  expect(lead).toHaveAttribute("aria-pressed", "false");
  await userEvent.setup().click(lead);
  expect(onChange).toHaveBeenCalledWith("lead");
});
