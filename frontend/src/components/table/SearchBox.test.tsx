import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { SearchBox } from "./SearchBox";

function renderBox(value = "") {
  const onChange = vi.fn();
  const view = render(<SearchBox value={value} onChange={onChange} label="Search contacts" />);
  return { onChange, user: userEvent.setup(), view };
}

const box = () => screen.getByRole("searchbox", { name: "Search contacts" });

test("typing reports the text once the typing pauses", async () => {
  const { onChange, user } = renderBox();
  expect(box()).toHaveAttribute("placeholder", "Search contacts");
  await user.type(box(), "acme");
  expect(onChange).not.toHaveBeenCalled();
  await waitFor(() => expect(onChange).toHaveBeenCalledWith("acme"));
  expect(onChange).toHaveBeenCalledTimes(1);
});

test("Esc clears the text at once", async () => {
  const { onChange, user } = renderBox("acme");
  expect(box()).toHaveValue("acme");
  await user.click(box());
  await user.keyboard("{Escape}");
  expect(box()).toHaveValue("");
  expect(onChange).toHaveBeenCalledWith("");
});

test("Esc in an empty box is left to others; with text it is not", async () => {
  const escapes = vi.fn();
  const onKey = (e: KeyboardEvent) => e.key === "Escape" && escapes();
  window.addEventListener("keydown", onKey);
  const { user } = renderBox("acme");
  await user.click(box());
  await user.keyboard("{Escape}");
  expect(escapes).not.toHaveBeenCalled();
  await user.keyboard("{Escape}");
  expect(escapes).toHaveBeenCalledTimes(1);
  window.removeEventListener("keydown", onKey);
});

test("the clear button empties the box", async () => {
  const { onChange, user } = renderBox("acme");
  await user.click(screen.getByRole("button", { name: "Clear search text" }));
  expect(box()).toHaveValue("");
  expect(onChange).toHaveBeenCalledWith("");
  expect(screen.queryByRole("button", { name: "Clear search text" })).not.toBeInTheDocument();
});

test("a new value from outside replaces the text", () => {
  const { onChange, view } = renderBox("acme");
  view.rerender(<SearchBox value="beta" onChange={onChange} label="Search contacts" />);
  expect(box()).toHaveValue("beta");
});
