import { render, screen } from "@testing-library/react";
import type { Dashboard } from "../../api/types";
import { makeDashboard } from "../../test/pageHelpers";
import { Headline } from "./Headline";

const withKpis = (k: Partial<Dashboard["kpis"]>) => {
  const d = makeDashboard();
  return { ...d, kpis: { ...d.kpis, ...k } };
};

test("greets, and shows this month's KPIs against last month", () => {
  render(<Headline data={makeDashboard()} hour={9} />);
  expect(screen.getByTestId("headline")).toHaveTextContent(
    "Good morning. You have 1 overdue follow-up and $239k in negotiation.",
  );
  expect(screen.getByText("1 overdue follow-up")).toBeInTheDocument();
  expect(screen.getByText("Revenue won, Dec")).toBeInTheDocument();
  expect(screen.getByTestId("kpi-revenue")).toHaveTextContent("$25,000USD");
  expect(screen.getByTestId("kpi-revenue")).toHaveAttribute("title", "$25,000 USD");
  expect(screen.getByText("▲ $15k")).toBeInTheDocument();
  expect(screen.getByTestId("kpi-won")).toHaveTextContent("3");
  expect(screen.getByText("2 in Nov")).toBeInTheDocument();
  expect(screen.getByTestId("kpi-pipeline")).toHaveTextContent("$120kUSD");
  expect(screen.getByText("7 open deals")).toBeInTheDocument();
  expect(screen.getByTestId("kpi-expected")).toHaveTextContent("$40kUSD");
});

test("revenue down on last month, one open deal, nothing overdue", () => {
  render(
    <Headline
      data={withKpis({
        revenue_won_this_month_cents: 0,
        open_deal_count: 1,
        overdue_follow_ups: 0,
      })}
      hour={20}
    />,
  );
  expect(screen.getByTestId("headline")).toHaveTextContent(
    "Good evening. No overdue follow-ups, and $239k in negotiation.",
  );
  expect(screen.getByText("▼ $10k")).toBeInTheDocument();
  expect(screen.getByText("1 open deal")).toBeInTheDocument();
});

test("revenue the same as last month", () => {
  render(<Headline data={withKpis({ revenue_won_last_month_cents: 2_500_000 })} hour={14} />);
  expect(screen.getByText("Same as Nov")).toBeInTheDocument();
});
