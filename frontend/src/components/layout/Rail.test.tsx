import { render, screen } from "@testing-library/react";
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
