import { render, screen } from "@testing-library/react";
import { CloseDate } from "./DateCell";

test("no date says so", () => {
  render(<CloseDate date={null} late={false} />);
  expect(screen.getByText("No date")).toBeInTheDocument();
});

test("a date on time has no Late badge", () => {
  render(<CloseDate date="2026-12-08" late={false} />);
  expect(screen.getByText("8 Dec 2026")).toBeInTheDocument();
  expect(screen.queryByText("Late")).not.toBeInTheDocument();
});

test("a late date has a Late badge", () => {
  render(<CloseDate date="2026-11-30" late />);
  expect(screen.getByText("30 Nov 2026")).toBeInTheDocument();
  expect(screen.getByText("Late")).toBeInTheDocument();
});
