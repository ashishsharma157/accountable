import { expectedRevenueCents, openTotals, sumDeals, type Money } from "./totals";

// Same fixture as backend/tests/test_rules.py (BR-6).
const FIXTURE: Money[] = [
  { stage: "new", value_cents: 1_000_000, probability: 10 },
  { stage: "qualified", value_cents: 333, probability: 25 },
  { stage: "proposal", value_cents: 101, probability: 50 },
  { stage: "negotiation", value_cents: 2_500_050, probability: 75 },
  { stage: "won", value_cents: 9_999_900, probability: 100 },
  { stage: "lost", value_cents: 5_000_000, probability: 0 },
];

test.each([
  [1_000_000, 10, 100_000],
  [333, 25, 83],
  [101, 50, 51],
  [2_500_050, 75, 1_875_038],
  [1, 49, 0],
  [1, 50, 1],
  [0, 75, 0],
])("expected revenue of %i at %i%% is %i cents", (v, p, e) => {
  expect(expectedRevenueCents(v, p)).toBe(e);
});

test("open totals leave out Won and Lost", () => {
  expect(openTotals(FIXTURE)).toEqual({
    count: 4,
    value_cents: 1_000_000 + 333 + 101 + 2_500_050,
    expected_cents: 100_000 + 83 + 51 + 1_875_038,
  });
});

test("column totals include everything given", () => {
  expect(sumDeals(FIXTURE.filter((d) => d.stage === "won"))).toEqual({
    count: 1,
    value_cents: 9_999_900,
    expected_cents: 9_999_900,
  });
});
