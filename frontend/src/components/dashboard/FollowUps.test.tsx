import { screen, waitFor, within } from "@testing-library/react";
import type { Activity } from "../../api/types";
import { makeActivity, makeDashboard, mockApi, renderWithProviders } from "../../test/pageHelpers";
import { FollowUps } from "./FollowUps";

const followUp = (id: number, date: string, a: Partial<Activity> = {}) =>
  makeActivity({ id, description: `Follow-up ${id}`, follow_up_date: date, ...a });

function dataWith(
  overdue: Activity[],
  today: Activity[],
  upcoming: Activity[],
  counts: { overdue?: number; today?: number; upcoming?: number } = {},
) {
  return makeDashboard({
    follow_ups: {
      overdue: { count: counts.overdue ?? overdue.length, items: overdue },
      today: { count: counts.today ?? today.length, items: today },
      upcoming: { count: counts.upcoming ?? upcoming.length, items: upcoming },
    },
  });
}

const rows = () => screen.getAllByTestId("follow-up");

test("tabs split the follow-ups by due date, each with its links", async () => {
  mockApi({});
  const data = dataWith(
    [followUp(1, "2026-12-01", { description: "Chase invoice" })],
    [followUp(2, "2026-12-08", { description: "Call back", deal_id: null, deal_name: null })],
    [],
  );
  const { user } = renderWithProviders(<FollowUps data={data} />);
  const tabs = screen.getByRole("tablist", { name: "Follow-ups by due date" });
  expect(within(tabs).getByRole("tab", { name: "All 2" })).toHaveAttribute("aria-selected", "true");
  expect(rows().map((r) => within(r).getByRole("checkbox").getAttribute("aria-label"))).toEqual([
    "Mark done: Chase invoice",
    "Mark done: Call back",
  ]);
  const first = rows()[0];
  expect(within(first).getByRole("link", { name: "Ann Lee" })).toHaveAttribute(
    "href",
    "/contacts/1",
  );
  expect(within(first).getByRole("link", { name: "Acme renewal" })).toHaveAttribute(
    "href",
    "/deals/1",
  );
  expect(within(first).getByText("7 days overdue")).toBeInTheDocument();
  expect(within(rows()[1]).queryByRole("link", { name: "Acme renewal" })).toBeNull();
  expect(within(rows()[1]).getByText("Today")).toBeInTheDocument();

  await user.click(within(tabs).getByRole("tab", { name: "Overdue 1" }));
  expect(rows()).toHaveLength(1);
  expect(rows()[0]).toHaveTextContent("Chase invoice");

  await user.click(within(tabs).getByRole("tab", { name: "Today 1" }));
  expect(rows()[0]).toHaveTextContent("Call back");

  await user.click(within(tabs).getByRole("tab", { name: "Upcoming 0" }));
  expect(screen.getByText("Nothing due in the next 14 days.")).toBeInTheDocument();
});

test("empty tabs say so", async () => {
  mockApi({});
  const data = dataWith([], [], [followUp(3, "2026-12-20", { contact_id: null })]);
  const { user } = renderWithProviders(<FollowUps data={data} />);
  expect(within(rows()[0]).queryByRole("link", { name: "Ann Lee" })).toBeNull();
  expect(within(rows()[0]).getByRole("link", { name: "Acme renewal" })).toBeInTheDocument();
  await user.click(screen.getByRole("tab", { name: "Overdue 0" }));
  expect(screen.getByText("Nothing overdue.")).toBeInTheDocument();
  await user.click(screen.getByRole("tab", { name: "Today 0" }));
  expect(screen.getByText("Nothing due today.")).toBeInTheDocument();
});

test("Show all lists every follow-up already loaded", async () => {
  const calls = mockApi({});
  const overdue = Array.from({ length: 12 }, (_, i) => followUp(i + 1, "2026-12-01"));
  const { user } = renderWithProviders(<FollowUps data={dataWith(overdue, [], [])} />);
  expect(rows()).toHaveLength(10);
  await user.click(screen.getByRole("button", { name: "Show all 12" }));
  expect(rows()).toHaveLength(12);
  expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull();
  expect(calls.filter((c) => c.path === "/follow-ups")).toHaveLength(0);
});

test("Show all fetches the rest when the dashboard holds only the first ones", async () => {
  const all = Array.from({ length: 14 }, (_, i) => followUp(i + 1, "2026-12-01"));
  mockApi({
    "GET /follow-ups": {
      overdue: { count: 14, items: all },
      today: { count: 0, items: [] },
      upcoming: { count: 0, items: [] },
    },
  });
  const data = dataWith(all.slice(0, 12), [], [], { overdue: 14 });
  const { user } = renderWithProviders(<FollowUps data={data} />);
  await user.click(screen.getByRole("button", { name: "Show all 14" }));
  await waitFor(() => expect(rows()).toHaveLength(14));
  // Changing tab goes back to the first ten.
  await user.click(screen.getByRole("tab", { name: "Overdue 14" }));
  expect(rows()).toHaveLength(10);
});

test("ticking a follow-up marks it done, and Undo reopens it", async () => {
  const calls = mockApi({
    "PATCH /activities/7/done": (c: { body: unknown }) =>
      makeActivity({ id: 7, done: (c.body as { done: boolean }).done }),
  });
  const data = dataWith([followUp(7, "2026-12-01", { description: "Chase invoice" })], [], []);
  const { user } = renderWithProviders(<FollowUps data={data} />);
  const box = screen.getByRole("checkbox", { name: "Mark done: Chase invoice" });
  await user.click(box);
  expect(box).toBeChecked();
  expect(await screen.findByText("Follow-up done")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() =>
    expect(calls.filter((c) => c.method === "PATCH").map((c) => c.body)).toEqual([
      { done: true },
      { done: false },
    ]),
  );
});

test("a failed tick is rolled back with an error", async () => {
  mockApi({
    "PATCH /activities/7/done": () =>
      new Response(JSON.stringify({ detail: "Activity not found" }), { status: 404 }),
  });
  const data = dataWith(
    [followUp(7, "2026-12-01", { description: "Chase invoice", done: true })],
    [],
    [],
  );
  const { user } = renderWithProviders(<FollowUps data={data} />);
  const box = screen.getByRole("checkbox", { name: "Mark done: Chase invoice" });
  expect(box).toBeChecked();
  await user.click(box);
  expect(await screen.findByText("Activity not found")).toBeInTheDocument();
  expect(box).toBeChecked();
});
