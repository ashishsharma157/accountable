import { render, screen, within } from "@testing-library/react";
import type { Dashboard } from "../../api/types";
import { ChartTable } from "./ChartTable";
import { closedRows, funnelRows, revenueRows, stageRows, winRate } from "./data";

const months = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`);
const d = {
  revenue_by_month: months.map((month, i) => ({ month, value_cents: i * 100_000, count: i })),
  closed_by_month: months.map((month, i) => ({
    month,
    won_count: i % 3,
    won_value_cents: 0,
    lost_count: i % 2,
    lost_value_cents: 0,
  })),
  funnel: [
    { stage: "new", count: 10, value_cents: 1_000_000 },
    { stage: "qualified", count: 8, value_cents: 780_000 },
    { stage: "proposal", count: 6, value_cents: 500_000 },
    { stage: "negotiation", count: 4, value_cents: 400_000 },
    { stage: "won", count: 3, value_cents: 300_000 },
  ],
  open_by_stage: ["new", "qualified", "proposal", "negotiation"].map((stage) => ({
    stage,
    count: 1,
    value_cents: 100,
    expected_cents: 10,
  })),
} as unknown as Dashboard;

test.each([
  ["Revenue won by month", ["Month", "Revenue won", "Deals"], revenueRows(d), 12],
  ["Deals closed by month", ["Month", "Won", "Lost"], closedRows(d), 12],
  ["Sales funnel", ["Stage", "Value", "Deals", "Share"], funnelRows(d), 5],
  ["Open pipeline by stage", ["Stage", "Value", "Expected", "Deals"], stageRows(d), 4],
])("%s: the hidden table has one row per data point", (caption, headers, rows, n) => {
  render(<ChartTable caption={caption} headers={headers} rows={rows} />);
  const table = screen.getByRole("table", { name: caption });
  expect(within(table).getAllByRole("row")).toHaveLength(n + 1);
  expect(
    within(table)
      .getAllByRole("columnheader")
      .map((h) => h.textContent),
  ).toEqual(headers);
});

test("table contents", () => {
  expect(revenueRows(d)[1]).toEqual(["Feb 2026", "$1,000", 1]);
  expect(funnelRows(d)[0][3]).toBe("—");
  expect(funnelRows(d)[1][3]).toBe("78% of New");
  expect(winRate(d)).toBe(Math.round((12 / 18) * 100));
});
