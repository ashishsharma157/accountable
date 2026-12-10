import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { PipelineBoard } from "../api/types";
import {
  ApiFailure,
  fakeApi,
  makeBoard,
  makeDeal,
  renderPipeline,
  type ApiCall,
} from "../test/pipelineHelpers";

afterEach(() => vi.unstubAllGlobals());

const column = (name: string) =>
  screen.getByRole("region", { name: new RegExp(`^${name}\\s*\\d+ deals$`) });

/** A fake API that serves `board` and answers anything else with `other`. */
function serve(board: () => PipelineBoard, other: (c: ApiCall) => unknown = () => ({})) {
  return fakeApi((c) => (c.method === "GET" && c.path === "/pipeline" ? board() : other(c)));
}

test("shows the board totals, each column's figures and its cards", async () => {
  const board = makeBoard(
    {
      new: [makeDeal(1, { value_cents: 300_000 }), makeDeal(2, { value_cents: 100_000 })],
      won: [makeDeal(3, { value_cents: 500_000 })],
    },
    { late_count: 4 },
  );
  serve(() => board);
  renderPipeline();
  const totals = await screen.findByRole("region", { name: "Board totals" });
  expect(within(totals).getByText("Open value")).toBeInTheDocument();
  expect(totals).toHaveTextContent("$4,000");
  expect(within(totals).queryByText("Filtered")).toBeNull();
  expect(
    within(totals).getByRole("img", {
      name: "Open value by stage: New 100%, Qualified 0%, Proposal 0%, Negotiation 0%",
    }),
  ).toBeInTheDocument();
  expect(column("New")).toHaveTextContent("expected $400");
  expect(column("Won")).toHaveTextContent("Not in board totals");
  expect(within(column("Qualified")).getByText(/No deals here/)).toBeInTheDocument();
  expect(within(column("New")).getAllByRole("link")).toHaveLength(2);
  expect(screen.getByRole("button", { name: /Late/ })).toHaveTextContent("4");
});

test("an empty board shows 0% for every stage", async () => {
  serve(() => makeBoard({}));
  renderPipeline();
  expect(
    await screen.findByRole("img", {
      name: "Open value by stage: New 0%, Qualified 0%, Proposal 0%, Negotiation 0%",
    }),
  ).toBeInTheDocument();
});

test("the quick filters and the filter box change the URL and what the board asks for", async () => {
  const calls = serve(() => makeBoard({ new: [makeDeal(1)] }, { filtered: true }));
  const user = userEvent.setup();
  renderPipeline("/pipeline?filter=bogus");
  expect(await screen.findByText("Filtered")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "All deals" })).toHaveAttribute("aria-pressed", "true");

  await user.click(screen.getByRole("button", { name: /Late/ }));
  await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("filter=late"));
  await waitFor(() => expect(calls.at(-1)?.params).toEqual({ filter: "late" }));

  await user.type(screen.getByRole("searchbox", { name: "Filter cards" }), "acme");
  await waitFor(() => expect(calls.at(-1)?.params).toEqual({ q: "acme", filter: "late" }));

  await user.click(screen.getByRole("button", { name: "All deals" }));
  await user.clear(screen.getByRole("searchbox", { name: "Filter cards" }));
  await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent(/^\/pipeline$/));
  await user.click(screen.getByRole("button", { name: "Closing this month" }));
  await waitFor(() => expect(calls.at(-1)?.params).toEqual({ filter: "month" }));
});

test("'New deal' opens the deal form in New; a column's 'Add deal' opens it in that stage", async () => {
  serve(() => makeBoard({}));
  const user = userEvent.setup();
  renderPipeline();
  await user.click(await screen.findByRole("button", { name: "New deal" }));
  expect(screen.getByTestId("open-form")).toHaveTextContent('"stage":"new"');
  await user.click(screen.getByRole("button", { name: "Add deal in Proposal" }));
  expect(screen.getByTestId("open-form")).toHaveTextContent('"stage":"proposal"');
});

test("clicking a card opens the deal", async () => {
  serve(() => makeBoard({ new: [makeDeal(1, { organization_name: "Acme" })] }));
  const user = userEvent.setup();
  renderPipeline();
  await user.click(await screen.findByText("Acme"));
  expect(await screen.findByRole("heading", { name: "Deal page" })).toBeInTheDocument();
  expect(screen.getByTestId("location")).toHaveTextContent("/deals/1");
});

test("'Show more' loads the next cards of a column, skipping any already shown", async () => {
  const board = makeBoard({ new: [makeDeal(1), makeDeal(2)] }, { counts: { new: 40 } });
  let release: () => void = () => {};
  const calls = serve(
    () => board,
    (c) =>
      new Promise((resolve) => {
        release = () => resolve({ deals: [makeDeal(2), makeDeal(3)] });
        expect(c.path).toBe("/pipeline/new");
      }),
  );
  const user = userEvent.setup();
  renderPipeline("/pipeline?q=x");
  await user.click(await screen.findByRole("button", { name: "Show 30 more" }));
  expect(screen.getByRole("button", { name: "Loading…" })).toBeDisabled();
  expect(calls.at(-1)?.params).toEqual({ offset: "2", limit: "30", q: "x" });
  release();
  await waitFor(() =>
    expect(
      within(column("New"))
        .getAllByRole("link")
        .map((a) => a.textContent),
    ).toEqual(["Deal 1", "Deal 2", "Deal 3"]),
  );
  expect(within(column("New")).getByRole("button", { name: "Show 30 more" })).toBeEnabled();
});

test("when 'Show more' fails, a toast says so", async () => {
  serve(
    () => makeBoard({ new: [makeDeal(1)] }, { counts: { new: 3 } }),
    () => new ApiFailure(500, "Database is busy."),
  );
  const user = userEvent.setup();
  renderPipeline();
  await user.click(await screen.findByRole("button", { name: "Show 2 more" }));
  expect(
    await screen.findByText("Couldn't load more deals. Database is busy."),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Show 2 more" })).toBeEnabled();
});

test("when 'Show more' gets a garbled answer, the toast says to try again", async () => {
  serve(
    () => makeBoard({ new: [makeDeal(1)] }, { counts: { new: 3 } }),
    () => new Response("not json", { status: 200 }),
  );
  const user = userEvent.setup();
  renderPipeline();
  await user.click(await screen.findByRole("button", { name: "Show 2 more" }));
  expect(await screen.findByText("Couldn't load more deals. Try again.")).toBeInTheDocument();
});
