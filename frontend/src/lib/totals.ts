import { isOpenStage, type Stage } from "./stages";

export interface Money {
  stage: Stage;
  value_cents: number;
  probability: number;
}

export interface Totals {
  count: number;
  value_cents: number;
  expected_cents: number;
}

/** BR-6: value × probability / 100 in cents, half up. Mirrors rules.expected_revenue_cents. */
export function expectedRevenueCents(valueCents: number, probability: number): number {
  return Math.floor((valueCents * probability + 50) / 100);
}

export function sumDeals(deals: Iterable<Money>): Totals {
  const t: Totals = { count: 0, value_cents: 0, expected_cents: 0 };
  for (const d of deals) {
    t.count += 1;
    t.value_cents += d.value_cents;
    t.expected_cents += expectedRevenueCents(d.value_cents, d.probability);
  }
  return t;
}

/** BR-6: board totals count open deals only. */
export function openTotals(deals: Iterable<Money>): Totals {
  return sumDeals([...deals].filter((d) => isOpenStage(d.stage)));
}

export function addTotals(a: Totals, b: Totals, sign = 1): Totals {
  return {
    count: a.count + sign * b.count,
    value_cents: a.value_cents + sign * b.value_cents,
    expected_cents: a.expected_cents + sign * b.expected_cents,
  };
}
