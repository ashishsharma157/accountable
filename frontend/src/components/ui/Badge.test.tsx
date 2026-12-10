import { render, screen } from "@testing-library/react";
import { Badge, StageBadge, StatusBadge, statusLabel } from "./Badge";

test("a status shows its label", () => {
  render(<StatusBadge status="qualified" />);
  expect(screen.getByText("Qualified")).toBeInTheDocument();
  expect(statusLabel("lead")).toBe("Lead");
  expect(statusLabel("customer")).toBe("Customer");
});

test("a stage shows its label", () => {
  render(<StageBadge stage="negotiation" />);
  expect(screen.getByText("Negotiation")).toBeInTheDocument();
});

test("a badge can carry a title", () => {
  render(<Badge title="3 days late">Late</Badge>);
  expect(screen.getByText("Late")).toHaveAttribute("title", "3 days late");
});
