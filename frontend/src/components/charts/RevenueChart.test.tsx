import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { cloneElement, type ReactElement } from "react";
import { vi } from "vitest";
import { makeDashboard } from "../../test/pageHelpers";
import { RevenueChart } from "./RevenueChart";

// jsdom has no layout, so give the chart a fixed size instead of measuring its container.
vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("recharts")>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactElement<object> }) =>
      cloneElement(children, { width: 600, height: 290 } as object),
  };
});

test("shows the 12-month total and a tooltip per month", async () => {
  render(<RevenueChart data={makeDashboard()} />);
  const fig = screen.getByRole("figure", { name: "Revenue won, last 12 months" });
  expect(within(fig).getByTestId("revenue-total")).toHaveTextContent("$66,000 USD");
  expect(
    within(fig).getByRole("table", { name: "Revenue won, last 12 months" }),
  ).toBeInTheDocument();

  // The arrow keys step through the months and show each one's tooltip.
  within(fig).getByRole("application").focus();
  await userEvent.keyboard("{ArrowRight}");
  expect(await within(fig).findByText("Feb 2026 · 1 deal")).toBeInTheDocument();
  await userEvent.keyboard("{ArrowRight}");
  expect(await within(fig).findByText("Mar 2026 · 2 deals")).toBeInTheDocument();
});
