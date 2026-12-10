import type { Deal, PipelineBoard } from "../api/types";
import {
  applyMove,
  cancelledMessage,
  droppedMessage,
  moveCard,
  movingMessage,
  openTotalsOf,
  pickedUpMessage,
  serverIndex,
  type Columns,
} from "./move";
import { STAGE_KEYS, type Stage } from "./stages";
import { expectedRevenueCents } from "./totals";

const cols = (c: Partial<Columns>): Columns =>
  Object.fromEntries(STAGE_KEYS.map((s) => [s, c[s] ?? []])) as Columns;

// The same cases as backend/tests/test_rules.py (BR-8).
test.each([
  [3, 0, [3, 1, 2, 4]],
  [1, 2, [2, 3, 1, 4]],
  [2, 0, [2, 1, 3, 4]],
  [1, 3, [2, 3, 4, 1]],
  [1, 99, [2, 3, 4, 1]],
  [4, -3, [4, 1, 2, 3]],
])("within a column: move %i to %i", (deal, index, expected) => {
  expect(moveCard(cols({ new: [1, 2, 3, 4] }), deal, "new", index).new).toEqual(expected);
});

test("across columns, into an empty column, past the end, and from Lost back to open", () => {
  const r = moveCard(cols({ new: [1, 2, 3], proposal: [7, 8] }), 2, "proposal", 1);
  expect([r.new, r.proposal]).toEqual([
    [1, 3],
    [7, 2, 8],
  ]);
  expect(moveCard(cols({ new: [1, 2] }), 1, "won", 0).won).toEqual([1]);
  expect(moveCard(cols({ new: [1], lost: [5, 6] }), 1, "lost", 10).lost).toEqual([5, 6, 1]);
  const back = moveCard(cols({ lost: [5, 6], negotiation: [9] }), 6, "negotiation", 0);
  expect([back.lost, back.negotiation]).toEqual([[5], [6, 9]]);
});

let nextId = 1;
function deal(stage: Stage, value: number, position: number, extra: Partial<Deal> = {}): Deal {
  const probability =
    extra.probability ??
    { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 }[stage];
  return {
    id: nextId++,
    name: `D${nextId}`,
    organization_id: null,
    organization_name: null,
    main_contact_id: null,
    contact_name: null,
    stage,
    value_cents: value,
    probability,
    close_date: null,
    position,
    furthest_stage: stage,
    expected_revenue_cents: expectedRevenueCents(value, probability),
    is_late: false,
    ...extra,
  };
}

function board(deals: Deal[]): PipelineBoard {
  const columns = STAGE_KEYS.map((stage) => {
    const ds = deals.filter((d) => d.stage === stage).sort((a, b) => a.position - b.position);
    return {
      stage,
      deals: ds,
      count: ds.length,
      value_cents: ds.reduce((t, d) => t + d.value_cents, 0),
      expected_cents: ds.reduce((t, d) => t + d.expected_revenue_cents, 0),
    };
  });
  const open = columns.filter((c) =>
    ["new", "qualified", "proposal", "negotiation"].includes(c.stage),
  );
  return {
    columns,
    filtered: false,
    late_count: 0,
    board: open.reduce(
      (t, c) => ({
        count: t.count + c.count,
        value_cents: t.value_cents + c.value_cents,
        expected_cents: t.expected_cents + c.expected_cents,
      }),
      { count: 0, value_cents: 0, expected_cents: 0 },
    ),
  };
}

test("the optimistic board's totals match totals.ts; Won and Lost are left out", () => {
  const a = deal("new", 1_000_000, 0);
  const b = deal("proposal", 333, 0, { probability: 33 }); // hand-set
  const c = deal("negotiation", 2_500_050, 0);
  const w = deal("won", 9_999_900, 0);
  let bd = board([a, b, c, w]);
  expect(bd.board).toEqual(openTotalsOf(bd));

  bd = applyMove(bd, b.id, "negotiation", 1); // BR-2: probability resets to 75
  const moved = bd.columns.find((x) => x.stage === "negotiation")!.deals[1];
  expect(moved).toMatchObject({
    id: b.id,
    stage: "negotiation",
    probability: 75,
    expected_revenue_cents: 250,
  });
  expect(bd.board).toEqual(openTotalsOf(bd));

  bd = applyMove(bd, c.id, "won", 0);
  expect(bd.board).toEqual(openTotalsOf(bd));
  expect(bd.board.count).toBe(2);
  const won = bd.columns.find((x) => x.stage === "won")!;
  expect(won.count).toBe(2);
  expect(won.value_cents).toBe(9_999_900 + 2_500_050);

  bd = applyMove(bd, w.id, "lost", 0);
  expect(bd.columns.find((x) => x.stage === "lost")!.deals[0]).toMatchObject({
    probability: 0,
    expected_revenue_cents: 0,
  });
  bd = applyMove(bd, w.id, "new", 0); // from Lost back to an open stage
  expect(bd.board).toEqual(openTotalsOf(bd));
});

test("a move within a column changes the order but not the totals", () => {
  const ds = [deal("new", 100, 0), deal("new", 200, 1), deal("new", 300, 2)];
  const before = board(ds);
  const after = applyMove(before, ds[0].id, "new", 2);
  expect(after.columns[0].deals.map((d) => d.id)).toEqual([ds[1].id, ds[2].id, ds[0].id]);
  expect(after.board).toEqual(before.board);
});

test("column totals change by difference when only the first cards are loaded", () => {
  const shown = deal("proposal", 1000, 0);
  const bd = board([shown]);
  bd.columns[2] = { ...bd.columns[2], count: 80, value_cents: 500_000, expected_cents: 250_000 }; // 79 more not loaded
  const after = applyMove(bd, shown.id, "new", 0);
  expect(after.columns[2]).toMatchObject({
    count: 79,
    value_cents: 499_000,
    expected_cents: 249_500,
  });
  expect(after.columns[0]).toMatchObject({ count: 1, value_cents: 1000, expected_cents: 100 });
});

test("server index from the cards shown, including a filtered column", () => {
  // Column positions 0..5; only 1, 3 and 5 are shown (filtered).
  const col = [0, 1, 2, 3, 4, 5].map((p) => deal("proposal", 100, p));
  const shown = [col[1], col[3], col[5]];
  const other = deal("new", 100, 0);
  expect(serverIndex(shown, 0, other, "proposal")).toBe(1); // before position 1
  expect(serverIndex(shown, 1, other, "proposal")).toBe(2); // after position 1
  expect(serverIndex(shown, 3, other, "proposal")).toBe(6); // after the last
  // Moving a shown card down within its own column: positions above it shift up by one.
  expect(serverIndex(shown, 1, col[1], "proposal")).toBe(3); // just after position 3 → index 3 once 1 is taken out
  expect(serverIndex(shown, 2, col[1], "proposal")).toBe(5); // after the last shown card
  expect(serverIndex(shown, 0, col[5], "proposal")).toBe(1);
  expect(serverIndex([], 0, other, "won")).toBe(0);
  // Unfiltered, it equals the drop index.
  const all = [0, 1, 2, 3].map((p) => deal("qualified", 100, p));
  for (let i = 0; i <= 3; i++) expect(serverIndex(all, i, all[0], "qualified")).toBe(i);
  for (let i = 0; i <= 4; i++) expect(serverIndex(all, i, other, "qualified")).toBe(i);
});

test("keyboard move messages", () => {
  expect(pickedUpMessage("Acme renewal", "proposal", 2, 7)).toBe(
    "Picked up Acme renewal. Proposal, position 2 of 7. Use arrow keys to move, Space to drop, Esc to cancel.",
  );
  expect(movingMessage("Acme renewal", "negotiation", 1, 4)).toBe(
    "Acme renewal: Negotiation, position 1 of 4.",
  );
  expect(droppedMessage("Acme renewal", "negotiation", 1, 4)).toBe(
    "Dropped Acme renewal in Negotiation, position 1 of 4.",
  );
  expect(cancelledMessage("Acme renewal", "proposal", 2, 7)).toBe(
    "Move cancelled. Acme renewal is back in Proposal, position 2 of 7.",
  );
});

test("positions are renumbered as the server does, so a second quick move gets the right index", () => {
  // new: a0 b1 c2 d3; proposal: p0 q1
  const [a, b, c, d] = [0, 1, 2, 3].map((p) => deal("new", 100, p));
  const [p, q] = [0, 1].map((x) => deal("proposal", 100, x));
  let bd = board([a, b, c, d, p, q]);
  // a to the bottom of its column: server index 3
  bd = applyMove(bd, a.id, "new", 3, serverIndex(bd.columns[0].deals, 3, a, "new"));
  expect(bd.columns[0].deals.map((x) => [x.id, x.position])).toEqual([
    [b.id, 0],
    [c.id, 1],
    [d.id, 2],
    [a.id, 3],
  ]);
  // b into Proposal between p and q: index 1; New closes the gap, Proposal makes room
  const bNow = bd.columns[0].deals[0];
  bd = applyMove(bd, b.id, "proposal", 1, serverIndex(bd.columns[2].deals, 1, bNow, "proposal"));
  expect(bd.columns[0].deals.map((x) => x.position)).toEqual([0, 1, 2]);
  expect(bd.columns[2].deals.map((x) => [x.id, x.position])).toEqual([
    [p.id, 0],
    [b.id, 1],
    [q.id, 2],
  ]);
  // A second move using the renumbered cache: d (now position 1) above c (position 0)
  const dNow = bd.columns[0].deals.find((x) => x.id === d.id)!;
  expect(serverIndex(bd.columns[0].deals, 0, dNow, "new")).toBe(0);
});

test("a card sent past the loaded cards leaves the view", () => {
  const shown = [0, 1].map((p) => deal("qualified", 100, p));
  const bd = board(shown);
  bd.columns[1] = { ...bd.columns[1], count: 60 }; // 58 more not loaded
  const after = applyMove(bd, shown[0].id, "qualified", 1, 59); // bottom of column
  expect(after.columns[1].deals.map((x) => [x.id, x.position])).toEqual([[shown[1].id, 0]]);
  expect(after.columns[1].count).toBe(60);
  // Just after the last loaded card is still in view.
  const near = applyMove(bd, shown[0].id, "qualified", 1, 1);
  expect(near.columns[1].deals.map((x) => x.id)).toEqual([shown[1].id, shown[0].id]);
});

test("Move down from the last card shown goes one place down in the whole column", () => {
  const shown = [0, 1].map((p) => deal("negotiation", 100, p));
  const bd = board(shown);
  bd.columns[3] = { ...bd.columns[3], count: 70 }; // 68 more not loaded
  // MoveMenu sends index position + 1 for the last card shown; it moves past the next, unloaded, card.
  const after = applyMove(bd, shown[1].id, "negotiation", 1, shown[1].position + 1);
  expect(after.columns[3].deals.map((x) => x.id)).toEqual([shown[0].id]);
  expect(after.columns[3].count).toBe(70);
});
