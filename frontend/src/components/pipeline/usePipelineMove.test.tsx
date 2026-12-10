import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import {
  ApiFailure,
  makeDeal,
  pipelineServer,
  renderPipeline,
  type PipelineServer,
} from "../../test/pipelineHelpers";

afterEach(() => vi.unstubAllGlobals());

const column = (name: string) =>
  screen.getByRole("region", { name: new RegExp(`^${name}\\s*\\d+ deals$`) });
const cardsIn = (name: string) =>
  within(column(name))
    .queryAllByRole("link")
    .map((a) => a.textContent);
const moves = (server: PipelineServer) =>
  server.calls.filter((c) => c.method === "POST").map((c) => c.body);

async function chooseMove(dealName: string, item: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: `Move ${dealName} to…` }));
  const menu = await screen.findByRole("menu", { name: `Move ${dealName} to…` });
  await user.click(within(menu).getByRole("menuitem", { name: item }));
}

test("'Move to' another stage moves the card there at once, then saves it", async () => {
  const server = pipelineServer({
    new: [makeDeal(1, { value_cents: 200_000 }), makeDeal(2)],
    proposal: [makeDeal(3, { stage: "proposal" })],
  });
  renderPipeline();
  await chooseMove("Deal 1", "Proposal");
  expect(cardsIn("Proposal")).toEqual(["Deal 1", "Deal 3"]);
  expect(cardsIn("New")).toEqual(["Deal 2"]);
  expect(moves(server)).toEqual([{ stage: "proposal", index: 0 }]);
  // The server's figures replace the optimistic ones: $2,000 at 50% plus $1,000 at 50%.
  await waitFor(() => expect(column("Proposal")).toHaveTextContent("expected $1,500"));
  expect(screen.getByRole("region", { name: "Board totals" })).toHaveTextContent("$4,000");
});

test("the menu offers every other stage and only the positions the card can move to", async () => {
  pipelineServer({ new: [makeDeal(1), makeDeal(2)] });
  const user = userEvent.setup();
  renderPipeline();
  await user.click(await screen.findByRole("button", { name: "Move Deal 1 to…" }));
  const menu = await screen.findByRole("menu", { name: "Move Deal 1 to…" });
  const items = within(menu).getAllByRole("menuitem");
  expect(items.map((i) => i.textContent)).toEqual([
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
    "Move up",
    "Move down",
    "Top of column",
    "Bottom of column",
  ]);
  const disabled = (name: string) =>
    within(menu).getByRole("menuitem", { name }).getAttribute("aria-disabled") === "true";
  expect(disabled("Move up")).toBe(true);
  expect(disabled("Top of column")).toBe(true);
  expect(disabled("Move down")).toBe(false);
  expect(disabled("Bottom of column")).toBe(false);
});

test.each([
  ["Deal 2", "Move up", ["Deal 2", "Deal 1", "Deal 3"], 0],
  ["Deal 2", "Move down", ["Deal 1", "Deal 3", "Deal 2"], 2],
  ["Deal 3", "Top of column", ["Deal 3", "Deal 1", "Deal 2"], 0],
  ["Deal 1", "Bottom of column", ["Deal 2", "Deal 3", "Deal 1"], 2],
])("%s: '%s' reorders the column", async (name, item, order, index) => {
  const server = pipelineServer({ new: [makeDeal(1), makeDeal(2), makeDeal(3)] });
  renderPipeline();
  await chooseMove(name, item);
  expect(cardsIn("New")).toEqual(order);
  expect(moves(server)).toEqual([{ stage: "new", index }]);
  await waitFor(() => expect(server.calls.filter((c) => c.path === "/pipeline")).toHaveLength(2));
  expect(cardsIn("New")).toEqual(order);
});

test("moving the last card shown down puts it below the next card, out of view, and says so", async () => {
  const server = pipelineServer({ new: [makeDeal(1), makeDeal(2), makeDeal(3)] }, { pageSize: 2 });
  renderPipeline();
  await chooseMove("Deal 2", "Move down");
  expect(server.calls.find((c) => c.path === "/pipeline/new")?.params).toEqual({
    offset: "2",
    limit: "1",
  });
  expect(moves(server)).toEqual([{ stage: "new", index: 2 }]);
  expect(await screen.findByTestId("move-message")).toHaveTextContent(
    "Moved Deal 2 to position 3 of 3 in New, below the cards shown. Use Show more to see it.",
  );
  await waitFor(() => expect(screen.getByRole("button", { name: "Show 1 more" })).toHaveFocus());
  expect(cardsIn("New")).toEqual(["Deal 1", "Deal 3"]);
});

test("'Bottom of column' in a column with cards not loaded sends the card to the very end", async () => {
  const server = pipelineServer(
    { new: [makeDeal(1), makeDeal(2), makeDeal(3), makeDeal(4)] },
    { pageSize: 2 },
  );
  renderPipeline();
  await chooseMove("Deal 1", "Bottom of column");
  expect(moves(server)).toEqual([{ stage: "new", index: 3 }]);
  expect(await screen.findByText(/^Moved Deal 1 to position 4 of 4 in New/)).toBeInTheDocument();
});

test("moving the last card down does nothing when there is no next card to go below", async () => {
  const server = pipelineServer({ new: [makeDeal(1), makeDeal(2), makeDeal(3)] }, { pageSize: 2 });
  // The column says there are more cards, but they have gone by the time we ask.
  server.intercept = (c) => (c.path === "/pipeline/new" ? { deals: [] } : undefined);
  renderPipeline();
  await chooseMove("Deal 2", "Move down");
  await waitFor(() => expect(server.calls.some((c) => c.path === "/pipeline/new")).toBe(true));
  expect(moves(server)).toEqual([]);
  expect(cardsIn("New")).toEqual(["Deal 1", "Deal 2"]);
});

test.each([
  [new ApiFailure(500, "Database is busy."), "Couldn't move Deal 2. Database is busy."],
  [new Response("not json"), "Couldn't move Deal 2. Try again."],
])("when the next card can't be loaded, a toast says so and nothing moves", async (reply, msg) => {
  const server = pipelineServer({ new: [makeDeal(1), makeDeal(2), makeDeal(3)] }, { pageSize: 2 });
  server.intercept = (c) => (c.path === "/pipeline/new" ? reply : undefined);
  renderPipeline();
  await chooseMove("Deal 2", "Move down");
  expect(await screen.findByText(msg)).toBeInTheDocument();
  expect(moves(server)).toEqual([]);
});

test.each([
  [
    new ApiFailure(404, "That deal no longer exists."),
    "Couldn't move Deal 1 to Won. That deal no longer exists. It's back where it was.",
  ],
  [
    new Response("not json"),
    "Couldn't move Deal 1 to Won. Something went wrong. It's back where it was.",
  ],
])("a rejected move puts the card back and says why", async (reply, msg) => {
  const server = pipelineServer({ new: [makeDeal(1), makeDeal(2)] });
  let reject: () => void = () => {};
  server.intercept = (c) =>
    c.method === "POST" ? new Promise((resolve) => (reject = () => resolve(reply))) : undefined;
  renderPipeline();
  await chooseMove("Deal 1", "Won");
  expect(cardsIn("Won")).toEqual(["Deal 1"]);
  reject();
  expect(await screen.findByText(msg)).toBeInTheDocument();
  await waitFor(() => expect(cardsIn("New")).toEqual(["Deal 1", "Deal 2"]));
  expect(cardsIn("Won")).toEqual([]);
});

test("on a filtered board, a move keeps the board's filtered totals", async () => {
  const server = pipelineServer(
    { new: [makeDeal(1)], qualified: [makeDeal(2, { stage: "qualified" })] },
    { filtered: true },
  );
  renderPipeline("/pipeline?filter=late");
  await chooseMove("Deal 1", "Qualified");
  expect(cardsIn("Qualified")).toEqual(["Deal 1", "Deal 2"]);
  await waitFor(() => expect(moves(server)).toHaveLength(1));
  await waitFor(() => expect(server.calls.filter((c) => c.path === "/pipeline")).toHaveLength(2));
  expect(screen.getByText("Filtered")).toBeInTheDocument();
});
