import { DndContext } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { Deal } from "../../api/types";
import { TooltipProvider } from "../ui/Tooltip";
import { SortableDealCard, initials } from "./DealCard";

const base: Deal = {
  id: 7,
  name: "Acme renewal",
  organization_id: 1,
  organization_name: "Acme",
  main_contact_id: 2,
  contact_name: "Ann van Lee",
  stage: "proposal",
  value_cents: 1_250_000,
  probability: 50,
  close_date: "2026-11-28",
  position: 0,
  furthest_stage: "proposal",
  expected_revenue_cents: 625_000,
  is_late: false,
};

function renderCard(deal: Deal) {
  return render(
    <MemoryRouter>
      <TooltipProvider>
        <DndContext>
          <SortableContext items={[deal.id]}>
            <SortableDealCard deal={deal} onMove={() => {}} position={2} count={7} />
          </SortableContext>
        </DndContext>
      </TooltipProvider>
    </MemoryRouter>,
  );
}

test("a late card shows 'Late · 28 Nov' and has the late ring", () => {
  renderCard({ ...base, is_late: true });
  expect(screen.getByText("Late · 28 Nov")).toBeInTheDocument();
  expect(screen.getByTestId("deal-card").className).toMatch(/late/);
});

test("an on-time card shows its close date, not the late badge", () => {
  renderCard(base);
  expect(screen.queryByText(/Late/)).toBeNull();
  expect(screen.getByText("28 Nov")).toBeInTheDocument();
  expect(screen.getByTestId("deal-card").className).not.toMatch(/late/);
});

test("the probability ring shows the percentage, with the value and contact initials", () => {
  renderCard({ ...base, probability: 65 });
  expect(screen.getByRole("img", { name: "65% probability" })).toHaveTextContent("65");
  expect(screen.getByText("$12,500")).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Main contact Ann van Lee" })).toHaveTextContent("AL");
  expect(
    screen.getByRole("link", { name: /^Acme renewal, Proposal, position 2 of 7/ }),
  ).toHaveAttribute("href", "/deals/7");
  expect(initials("Cher")).toBe("C");
  expect(initials(null)).toBe("");
  expect(initials("  ")).toBe("");
});
