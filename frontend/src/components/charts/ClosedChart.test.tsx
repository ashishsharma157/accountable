import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { cloneElement, type ReactElement } from "react";
import { vi } from "vitest";
import { makeDashboard } from "../../test/pageHelpers";
import { ClosedChart } from "./ClosedChart";

// jsdom has no layout, so give the chart a fixed size instead of measuring its container.
vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactElement<object> }) =>
      cloneElement(children, { width: 600, height: 240 } as object),
  };
});

test("shows won and lost totals, the win rate, and a tooltip per month", async () => {
  const data = makeDashboard();
  render(<ClosedChart data={data} />);
  const fig = screen.getByRole("figure", { name: "Deals closed by month, last 12 months" });
  expect(within(fig).getByText("Won 12")).toBeInTheDocument();
  expect(within(fig).getByText("Lost 6")).toBeInTheDocument();
  expect(within(fig).getByText("67%")).toBeInTheDocument();

  // The arrow keys step through the months and show each one's tooltip.
  within(fig).getByRole("application").focus();
  await userEvent.keyboard("{ArrowRight}");
  expect(await within(fig).findByText("Won 1")).toBeInTheDocument();
  expect(within(fig).getByText("Lost 1")).toBeInTheDocument();
});

test("has no win rate before any deal closes", () => {
  const data = makeDashboard({
    closed_by_month: [
      { month: "2026-12", won_count: 0, won_value_cents: 0, lost_count: 0, lost_value_cents: 0 },
    ],
  });
  render(<ClosedChart data={data} />);
  expect(screen.queryByText("Win rate")).toBeNull();
});
