import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setTheme, THEME_KEY } from "../../lib/theme";
import { TooltipProvider } from "../ui/Tooltip";
import { ThemeToggle } from "./ThemeToggle";

beforeEach(() => {
  setTheme("light");
  localStorage.clear();
});

function renderToggle() {
  render(
    <TooltipProvider>
      <ThemeToggle />
    </TooltipProvider>,
  );
  return { user: userEvent.setup(), button: screen.getByRole("button", { name: "Dark mode" }) };
}

test("it starts off, in light mode", () => {
  const { button } = renderToggle();
  expect(button).toHaveAttribute("aria-pressed", "false");
});

test("clicking switches to dark mode, and clicking again back to light", async () => {
  const { user, button } = renderToggle();

  await user.click(button);
  expect(button).toHaveAttribute("aria-pressed", "true");
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  expect(localStorage.getItem(THEME_KEY)).toBe("dark");

  await user.click(button);
  expect(button).toHaveAttribute("aria-pressed", "false");
  expect(document.documentElement).not.toHaveAttribute("data-theme");
  expect(localStorage.getItem(THEME_KEY)).toBe("light");
});

test("the tooltip names the mode it switches to", async () => {
  const { user, button } = renderToggle();

  await user.hover(button);
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Dark mode (T)");

  await user.click(button);
  await user.unhover(button);
  await user.hover(button);
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Light mode (T)");
});

test("it follows a switch made elsewhere, such as the T shortcut", () => {
  const { button } = renderToggle();
  act(() => setTheme("dark"));
  expect(button).toHaveAttribute("aria-pressed", "true");
});
