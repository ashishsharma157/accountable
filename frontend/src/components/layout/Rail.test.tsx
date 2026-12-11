import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { TooltipProvider } from "../ui/Tooltip";
import { Rail } from "./Rail";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <TooltipProvider>
        <Rail />
      </TooltipProvider>
    </MemoryRouter>,
  );
}

test("each link has an accessible name, Dashboard first", () => {
  renderAt("/");
  const nav = screen.getByRole("navigation", { name: "Sections" });
  const links = nav.querySelectorAll("a[aria-label]:not([tabindex='-1'])");
  expect([...links].map((l) => l.getAttribute("aria-label"))).toEqual([
    "Dashboard",
    "Organizations",
    "Contacts",
    "Deals",
    "Pipeline",
  ]);
});

test("the current section has aria-current", () => {
  renderAt("/contacts/12");
  expect(screen.getByRole("link", { name: "Contacts" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
});

test("the dark mode toggle sits at the rail's foot, before the shortcuts button", () => {
  render(
    <MemoryRouter>
      <TooltipProvider>
        <Rail onShortcuts={() => {}} />
      </TooltipProvider>
    </MemoryRouter>,
  );
  const nav = screen.getByRole("navigation", { name: "Sections" });
  const buttons = within(nav).getAllByRole("button");
  expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([
    "Dark mode",
    "Keyboard shortcuts",
  ]);
  expect(buttons[0]).toHaveAttribute("aria-pressed", "false");
});
