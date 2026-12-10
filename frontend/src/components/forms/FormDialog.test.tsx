import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { FormDialog } from "./FormDialog";

function renderDialog({
  dirty = false,
  saving = false,
  onSubmit = vi.fn(),
}: {
  dirty?: boolean;
  saving?: boolean;
  onSubmit?: () => void | Promise<void>;
} = {}) {
  const onClose = vi.fn();
  render(
    <FormDialog
      title="New thing"
      onSubmit={onSubmit}
      onClose={onClose}
      dirty={dirty}
      saving={saving}
      saveLabel="Create"
      width={500}
    >
      <label>
        Name
        <input />
      </label>
    </FormDialog>,
  );
  return { onClose, onSubmit, user: userEvent.setup() };
}

test("the first field is focused, and Cancel closes a form with no changes", async () => {
  const { onClose, user } = renderDialog();
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus());
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onClose).toHaveBeenCalled();
});

test("Esc and the close button close a form with no changes", async () => {
  const { onClose, user } = renderDialog();
  await user.keyboard("{Escape}");
  expect(onClose).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("closing with unsaved changes asks first; Keep editing returns to the form", async () => {
  const { onClose, user } = renderDialog({ dirty: true });
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  const ask = screen.getByRole("alertdialog", { name: "Unsaved changes" });
  expect(ask).toHaveTextContent("Discard your unsaved changes?");
  await waitFor(() => expect(screen.getByRole("button", { name: "Keep editing" })).toHaveFocus());
  await user.click(screen.getByRole("button", { name: "Keep editing" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
});

test("Esc with unsaved changes asks, and Discard closes", async () => {
  const { onClose, user } = renderDialog({ dirty: true });
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("button", { name: "Discard" }));
  expect(onClose).toHaveBeenCalled();
});

test("pressing Esc again while asking closes the form", async () => {
  const { onClose, user } = renderDialog({ dirty: true });
  await user.keyboard("{Escape}");
  await screen.findByRole("alertdialog");
  await user.keyboard("{Escape}");
  expect(onClose).toHaveBeenCalled();
});

test("Ctrl+Enter saves once, even if pressed again while saving", async () => {
  let finish = () => {};
  const onSubmit = vi.fn(() => new Promise<void>((r) => (finish = r)));
  const { user } = renderDialog({ onSubmit });
  await user.click(screen.getByRole("textbox", { name: "Name" }));
  await user.keyboard("{Control>}{Enter}{/Control}");
  await user.keyboard("{Control>}{Enter}{/Control}");
  expect(onSubmit).toHaveBeenCalledTimes(1);
  finish();
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  await user.click(screen.getByRole("button", { name: "Create" }));
  expect(onSubmit).toHaveBeenCalledTimes(2);
});

test("while saving the button says so and nothing more is sent", async () => {
  const { onSubmit, user } = renderDialog({ saving: true });
  expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
  await user.click(screen.getByRole("textbox", { name: "Name" }));
  await user.keyboard("{Control>}{Enter}{/Control}");
  expect(onSubmit).not.toHaveBeenCalled();
});
