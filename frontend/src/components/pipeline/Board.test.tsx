import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { Stage } from "../../lib/stages";
import {
  fakeBoardLayout,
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
const message = () => screen.getByTestId("move-message");
const card = (name: string) => screen.getByRole("link", { name: new RegExp(`^${name}, `) });

/** Renders the board and focuses `name`'s card, ready for keyboard moves. */
async function focusCard(name: string) {
  const user = userEvent.setup();
  renderPipeline();
  (await screen.findByRole("link", { name: new RegExp(`^${name}, `) })).focus();
  return user;
}

/** Presses `key`, then waits for the moving card to have focus again. */
async function press(user: ReturnType<typeof userEvent.setup>, key: string, name: string) {
  await user.keyboard(key);
  await waitFor(() => expect(card(name)).toHaveFocus());
}

test("Space picks a card up, arrows move it within its column, Space drops it there", async () => {
  const server = pipelineServer({ new: [makeDeal(1), makeDeal(2), makeDeal(3)] });
  const user = await focusCard("Deal 1");
  await user.keyboard(" ");
  expect(message()).toHaveTextContent(
    "Picked up Deal 1. New, position 1 of 3. Use arrow keys to move, Space to drop, Esc to cancel.",
  );
  expect(card("Deal 1")).toHaveAttribute("aria-pressed", "true");
  await press(user, "{ArrowDown}", "Deal 1");
  await press(user, "{ArrowDown}", "Deal 1");
  await press(user, "{ArrowDown}", "Deal 1");
  expect(message()).toHaveTextContent("Deal 1: New, position 3 of 3.");
  await press(user, "{ArrowUp}", "Deal 1");
  expect(message()).toHaveTextContent("Deal 1: New, position 2 of 3.");
  expect(cardsIn("New")).toEqual(["Deal 2", "Deal 1", "Deal 3"]);
  expect(moves(server)).toEqual([]);
  await press(user, " ", "Deal 1");
  expect(message()).toHaveTextContent("Dropped Deal 1 in New, position 2 of 3.");
  expect(moves(server)).toEqual([{ stage: "new", index: 1 }]);
  expect(card("Deal 1")).not.toHaveAttribute("aria-pressed");
  await waitFor(() => expect(server.calls.filter((c) => c.path === "/pipeline")).toHaveLength(2));
  expect(cardsIn("New")).toEqual(["Deal 2", "Deal 1", "Deal 3"]);
});

test("left and right arrows move a picked-up card between columns; Enter drops it", async () => {
  const server = pipelineServer({
    new: [makeDeal(1)],
    qualified: [makeDeal(2, { stage: "qualified" })],
  });
  const user = await focusCard("Deal 1");
  await user.keyboard(" ");
  await user.keyboard("{ArrowLeft}"); // already in the first column
  await user.keyboard("x"); // not a move key
  expect(message()).toHaveTextContent(/^Picked up Deal 1/);
  await press(user, "{ArrowRight}", "Deal 1");
  expect(message()).toHaveTextContent("Deal 1: Qualified, position 1 of 2.");
  await press(user, "{ArrowRight}", "Deal 1");
  await press(user, "{ArrowLeft}", "Deal 1");
  await press(user, "{ArrowDown}", "Deal 1");
  expect(cardsIn("Qualified")).toEqual(["Deal 2", "Deal 1"]);
  await press(user, "{Enter}", "Deal 1");
  expect(message()).toHaveTextContent("Dropped Deal 1 in Qualified, position 2 of 2.");
  expect(moves(server)).toEqual([{ stage: "qualified", index: 1 }]);
  expect(screen.queryByRole("heading", { name: "Deal page" })).toBeNull();
});

test("a card can't be moved right past the last column", async () => {
  pipelineServer({ lost: [makeDeal(1, { stage: "lost" })] });
  const user = await focusCard("Deal 1");
  await user.keyboard(" {ArrowRight}");
  expect(message()).toHaveTextContent(/^Picked up Deal 1. Lost/);
});

test("Escape cancels a keyboard move and puts the card back", async () => {
  const server = pipelineServer({ new: [makeDeal(1), makeDeal(2)] });
  const user = await focusCard("Deal 1");
  await user.keyboard(" ");
  await press(user, "{ArrowRight}", "Deal 1");
  expect(cardsIn("Qualified")).toEqual(["Deal 1"]);
  await press(user, "{Escape}", "Deal 1");
  expect(message()).toHaveTextContent("Move cancelled. Deal 1 is back in New, position 1 of 2.");
  expect(cardsIn("New")).toEqual(["Deal 1", "Deal 2"]);
  expect(moves(server)).toEqual([]);
});

test("dropping a card where it was picked up saves nothing", async () => {
  const server = pipelineServer({ new: [makeDeal(1), makeDeal(2)] });
  const user = await focusCard("Deal 2");
  await user.keyboard(" ");
  await press(user, "{ArrowUp}", "Deal 2");
  await press(user, "{ArrowDown}", "Deal 2");
  await press(user, " ", "Deal 2");
  expect(message()).toHaveTextContent("Dropped Deal 2 in New, position 2 of 2.");
  expect(moves(server)).toEqual([]);
  expect(cardsIn("New")).toEqual(["Deal 1", "Deal 2"]);
});

test("while one card is picked up, Space on another card does nothing", async () => {
  pipelineServer({ new: [makeDeal(1), makeDeal(2)] });
  const user = await focusCard("Deal 1");
  await user.keyboard(" ");
  // Space reaches Deal 2 before leaving Deal 1 has cancelled its move.
  card("Deal 2").focus();
  fireEvent.keyDown(card("Deal 2"), { key: " " });
  await waitFor(() => expect(message()).toHaveTextContent(/^Move cancelled. Deal 1/));
  expect(card("Deal 2")).not.toHaveAttribute("aria-pressed");
});

test("leaving a picked-up card cancels the move; moving within the card doesn't", async () => {
  pipelineServer({ new: [makeDeal(1), makeDeal(2)] });
  const user = await focusCard("Deal 1");
  await user.keyboard(" ");
  await user.tab(); // to the card's own "Move to…" button
  expect(screen.getByRole("button", { name: "Move Deal 1 to…" })).toHaveFocus();
  await waitFor(() => expect(message()).toHaveTextContent(/^Picked up Deal 1/));
  expect(card("Deal 1")).toHaveAttribute("aria-pressed", "true");
  card("Deal 1").focus();
  await user.tab({ shift: true }); // back to the column's "Add deal"
  await waitFor(() =>
    expect(message()).toHaveTextContent("Move cancelled. Deal 1 is back in New, position 1 of 2."),
  );
  expect(card("Deal 1")).not.toHaveAttribute("aria-pressed");
});

test("the move message clears a few seconds after a drop", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    pipelineServer({ new: [makeDeal(1), makeDeal(2)] });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderPipeline();
    (await screen.findByRole("link", { name: /^Deal 1, / })).focus();
    await user.keyboard(" ");
    await press(user, " ", "Deal 1");
    expect(message()).toHaveTextContent(/^Dropped Deal 1/);
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(message()).toHaveTextContent(/^$/);
  } finally {
    vi.useRealTimers();
  }
});

describe("dragging with the mouse", () => {
  let restoreLayout: () => void;
  beforeEach(() => {
    restoreLayout = fakeBoardLayout();
  });
  afterEach(() => restoreLayout());

  /** Presses on `name`'s card, then moves the pointer through `points`, letting the board catch up. */
  async function drag(name: string, ...points: [number, number][]) {
    const el = (await screen.findByText(`${name} org`)).closest("[data-deal-id]")!;
    const r = el.getBoundingClientRect();
    fireEvent.pointerDown(el, {
      clientX: r.left + 90,
      clientY: r.top + 25,
      button: 0,
      isPrimary: true,
    });
    for (const [x, y] of points) {
      fireEvent.pointerMove(document, { clientX: x, clientY: y });
      await act(async () => {});
    }
    return el;
  }
  async function release(x: number, y: number) {
    fireEvent.pointerUp(document, { clientX: x, clientY: y });
    await act(async () => {});
  }
  const deal = (id: number, stage: Stage = "new") =>
    makeDeal(id, { stage, organization_name: `Deal ${id} org` });

  test("dropping a card in another column puts it where the pointer is", async () => {
    const server = pipelineServer({
      new: [deal(1), deal(2)],
      qualified: [deal(3, "qualified"), deal(4, "qualified")],
    });
    renderPipeline();
    await drag("Deal 1", [150, 125], [290, 170]);
    expect(message()).toHaveTextContent("Deal 1: Qualified, position 2 of 3.");
    await release(290, 170);
    expect(message()).toHaveTextContent("Dropped Deal 1 in Qualified, position 2 of 3.");
    expect(moves(server)).toEqual([{ stage: "qualified", index: 1 }]);
    expect(cardsIn("Qualified")).toEqual(["Deal 3", "Deal 1", "Deal 4"]);
  });

  test("a card dragged above a card's middle lands above it", async () => {
    const server = pipelineServer({ new: [deal(1)], qualified: [deal(3, "qualified")] });
    renderPipeline();
    await drag("Deal 1", [150, 125], [290, 105]);
    expect(message()).toHaveTextContent("Deal 1: Qualified, position 1 of 2.");
    await release(290, 105);
    expect(moves(server)).toEqual([{ stage: "qualified", index: 0 }]);
  });

  test("a card dragged into an empty column lands there", async () => {
    const server = pipelineServer({ new: [deal(1)] });
    renderPipeline();
    await drag("Deal 1", [150, 125], [850, 400]);
    expect(message()).toHaveTextContent("Deal 1: Won, position 1 of 1.");
    await release(850, 400);
    expect(moves(server)).toEqual([{ stage: "won", index: 0 }]);
  });

  test("dropping a card on another in its column takes that card's place", async () => {
    const server = pipelineServer({ new: [deal(1), deal(2), deal(3)] });
    renderPipeline();
    await drag("Deal 1", [90, 140], [90, 245]);
    expect(message()).toHaveTextContent(/^Deal 1: New, position 3 of 3\.$/);
    await release(90, 245);
    expect(message()).toHaveTextContent("Dropped Deal 1 in New, position 3 of 3.");
    expect(moves(server)).toEqual([{ stage: "new", index: 2 }]);
  });

  test("a card dropped where it started is not moved, and the click doesn't open it", async () => {
    const server = pipelineServer({ new: [deal(1), deal(2)] });
    renderPipeline();
    const el = await drag("Deal 1", [150, 125], [90, 125]);
    expect(message()).toHaveTextContent(/^Picked up Deal 1. New, position 1 of 2/);
    await release(90, 125);
    await act(() => new Promise((done) => setTimeout(done, 60))); // past dnd-kit's click guard
    fireEvent.click(el, { clientX: 150, clientY: 125 });
    expect(message()).toHaveTextContent("Dropped Deal 1 in New, position 1 of 2.");
    expect(moves(server)).toEqual([]);
    expect(screen.queryByRole("heading", { name: "Deal page" })).toBeNull();
  });

  test("a card dropped past the board's edge goes to the nearest column", async () => {
    const server = pipelineServer({ new: [deal(1)] });
    renderPipeline();
    await drag("Deal 1", [150, 125], [2000, 2000]);
    expect(message()).toHaveTextContent("Deal 1: Lost, position 1 of 1.");
    await release(2000, 2000);
    expect(moves(server)).toEqual([{ stage: "lost", index: 0 }]);
  });

  test("a drag that starts on the card's name doesn't open the deal", async () => {
    pipelineServer({ new: [deal(1), deal(2)] });
    renderPipeline();
    const link = await screen.findByRole("link", { name: /^Deal 1, / });
    fireEvent.pointerDown(link, { clientX: 20, clientY: 110, button: 0, isPrimary: true });
    fireEvent.pointerMove(document, { clientX: 60, clientY: 110 });
    await act(async () => {});
    await release(60, 110);
    // dnd-kit swallows clicks for 50 ms after a drag; a click after that reaches the card.
    await act(() => new Promise((done) => setTimeout(done, 60)));
    fireEvent.click(link, { clientX: 60, clientY: 110 });
    expect(screen.queryByRole("heading", { name: "Deal page" })).toBeNull();
  });

  test("Escape during a drag cancels it", async () => {
    const late = { ...deal(1), is_late: true, close_date: "2026-01-05" };
    const server = pipelineServer({ new: [late], qualified: [deal(3, "qualified")] });
    renderPipeline();
    await drag("Deal 1", [150, 125], [290, 125]);
    expect(cardsIn("Qualified")).toHaveLength(2);
    // The keyboard can't pick a card up while the mouse is dragging one.
    fireEvent.keyDown(screen.getByRole("link", { name: /^Deal 3, / }), { key: " " });
    expect(message()).toHaveTextContent("Deal 1: Qualified, position 1 of 2.");
    fireEvent.keyDown(document, { key: "Escape", code: "Escape" });
    await act(async () => {});
    expect(message()).toHaveTextContent("Move cancelled. Deal 1 is back in New, position 1 of 1.");
    expect(cardsIn("Qualified")).toEqual(["Deal 3"]);
    expect(moves(server)).toEqual([]);
  });
});
