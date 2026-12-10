import { screen, within } from "@testing-library/react";
import { makeActivity, makeDashboard, mockApi, renderApp } from "../test/pageHelpers";

test("shows the headline, the charts, the follow-ups and recent activity", async () => {
  mockApi({
    "GET /dashboard": makeDashboard({
      recent_activity: [makeActivity({ id: 5, description: "Called about pricing" })],
    }),
  });
  renderApp("/");
  expect(await screen.findByTestId("headline")).toHaveTextContent(
    /You have 1 overdue follow-up and \$239k in negotiation\./,
  );
  expect(screen.getByRole("figure", { name: /Sales funnel/ })).toBeInTheDocument();
  expect(screen.getByRole("figure", { name: /Deals closed by month/ })).toBeInTheDocument();
  expect(screen.getByRole("figure", { name: "Open pipeline by stage" })).toBeInTheDocument();
  expect(screen.getByRole("figure", { name: /Revenue won/ })).toBeInTheDocument();
  expect(screen.getByText("No open follow-ups. Nice.")).toBeInTheDocument();
  const recent = screen.getByRole("list", { name: "Recent activity" });
  expect(within(recent).getByText("Called about pricing")).toBeInTheDocument();
});

test("says when nothing has happened yet", async () => {
  mockApi({ "GET /dashboard": makeDashboard() });
  renderApp("/");
  expect(await screen.findByText("Nothing has happened yet.")).toBeInTheDocument();
});

test("says when the dashboard can't load", async () => {
  mockApi({ "GET /dashboard": () => new Response("{}", { status: 500 }) });
  renderApp("/");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The dashboard couldn't load. Is the server running?",
  );
});
