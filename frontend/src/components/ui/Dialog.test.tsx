import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { Dialog } from "./Dialog";

function renderDialog(props: { description?: string; onAttemptClose?: () => boolean } = {}) {
  const onOpenChange = vi.fn();
  render(
    <Dialog
      open
      title="Rename"
      onOpenChange={onOpenChange}
      footer={<button type="button">OK</button>}
      {...props}
    >
      <p>Body</p>
    </Dialog>,
  );
  return { onOpenChange, user: userEvent.setup() };
}

test("a dialog is named by its title and described by its description", () => {
  renderDialog({ description: "Pick a new name" });
  const dialog = screen.getByRole("dialog", { name: "Rename" });
  expect(dialog).toHaveAccessibleDescription("Pick a new name");
  expect(screen.getByRole("button", { name: "OK" })).toBeInTheDocument();
});

test("the close button, Esc and a click outside close it", async () => {
  const { onOpenChange } = renderDialog();
  // The page behind a modal ignores the pointer, so the check is skipped to click it.
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  await user.click(screen.getByRole("button", { name: "Close" }));
  await user.keyboard("{Escape}");
  await user.pointer({ keys: "[MouseLeft]", target: document.body });
  expect(onOpenChange).toHaveBeenCalledTimes(3);
  expect(onOpenChange).toHaveBeenCalledWith(false);
});

test("a dialog that refuses to close stays open", async () => {
  const onAttemptClose = vi.fn(() => false);
  const { onOpenChange, user } = renderDialog({ onAttemptClose });
  await user.click(screen.getByRole("button", { name: "Close" }));
  await user.keyboard("{Escape}");
  expect(onAttemptClose).toHaveBeenCalledTimes(2);
  expect(onOpenChange).not.toHaveBeenCalled();
});
