import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { Stage } from "../../lib/stages";
import { StageStepper } from "./StageStepper";

function renderStepper(stage: Stage, disabled = false) {
  const onChange = vi.fn();
  render(<StageStepper stage={stage} onChange={onChange} disabled={disabled} />);
  return { onChange, user: userEvent.setup() };
}

test("the current stage is marked and another stage can be chosen", async () => {
  const { onChange, user } = renderStepper("proposal");
  const current = screen.getByRole("button", { name: "Proposal, current stage" });
  expect(current).toHaveAttribute("aria-current", "step");
  await user.click(current);
  expect(onChange).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Move to Negotiation" }));
  expect(onChange).toHaveBeenCalledWith("negotiation");
});

test("arrow keys move between stages and wrap around", async () => {
  const { user } = renderStepper("new");
  screen.getByRole("button", { name: "New, current stage" }).focus();
  await user.keyboard("{ArrowRight}");
  expect(screen.getByRole("button", { name: "Move to Qualified" })).toHaveFocus();
  await user.keyboard("{ArrowLeft}{ArrowLeft}");
  expect(screen.getByRole("button", { name: "Move to Lost" })).toHaveFocus();
  await user.keyboard("{ArrowDown}");
  expect(screen.getByRole("button", { name: "Move to Lost" })).toHaveFocus();
});

test.each<Stage>(["won", "lost"])("a %s deal shows every stage and can be disabled", (stage) => {
  renderStepper(stage, true);
  const steps = screen.getAllByRole("button");
  expect(steps).toHaveLength(6);
  for (const step of steps) expect(step).toBeDisabled();
});
