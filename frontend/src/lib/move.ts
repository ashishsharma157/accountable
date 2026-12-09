/**
 * Pipeline moves on the client (risk 1 and 2). Pure functions, unit-tested against
 * the same cases as rules.move_card (BR-8) and rules.expected_revenue_cents (BR-6).
 */
import type { Deal, PipelineBoard, Totals } from "../api/types";
import { defaultProbability } from "./probability";
import { STAGE_KEYS, isOpenStage, stageLabel, type Stage } from "./stages";
import { addTotals, expectedRevenueCents, sumDeals } from "./totals";

export type Columns = Record<Stage, number[]>;

/** BR-8: remove the card, insert it at `index` (clamped) in `toStage`. Mirrors rules.move_card. */
export function moveCard(columns: Columns, dealId: number, toStage: Stage, index: number): Columns {
  const out = Object.fromEntries(STAGE_KEYS.map((s) => [s, (columns[s] ?? []).filter((id) => id !== dealId)])) as Columns;
  const target = out[toStage];
  const i = Math.max(0, Math.min(index, target.length));
  target.splice(i, 0, dealId);
  return out;
}

export function columnsOf(board: PipelineBoard): Columns {
  return Object.fromEntries(board.columns.map((c) => [c.stage, c.deals.map((d) => d.id)])) as Columns;
}

export function findStage(columns: Columns, id: number): Stage | null {
  for (const s of STAGE_KEYS) if (columns[s]?.includes(id)) return s;
  return null;
}

/**
 * The index to send to the server. Cards shown may be a filtered subset of the column,
 * so the drop is placed just after the card above it (or just before the card below it)
 * using those cards' real positions.
 */
export function serverIndex(visible: Deal[], dropIndex: number, moving: Deal, toStage: Stage): number {
  const others = visible.filter((d) => d.id !== moving.id);
  const same = moving.stage === toStage;
  const adjust = (pos: number) => (same && moving.position < pos ? pos - 1 : pos);
  const above = others[dropIndex - 1];
  if (above) return adjust(above.position) + 1;
  const below = others[dropIndex];
  if (below) return adjust(below.position);
  return 0;
}

function dealTotals(d: Pick<Deal, "value_cents" | "probability">): Totals {
  return { count: 1, value_cents: d.value_cents, expected_cents: expectedRevenueCents(d.value_cents, d.probability) };
}

/**
 * The optimistic board after a move (R-PIPE-5): the card in its new place, its new stage
 * and probability (BR-2), and column and board totals changed by the card's amounts.
 * Columns may hold only their first 50 cards, so totals change by difference, not by re-summing.
 */
export function applyMove(board: PipelineBoard, dealId: number, toStage: Stage, visibleIndex: number): PipelineBoard {
  const from = board.columns.find((c) => c.deals.some((d) => d.id === dealId));
  if (!from) return board;
  const deal = from.deals.find((d) => d.id === dealId)!;
  const changed = deal.stage !== toStage;
  const moved: Deal = changed
    ? (() => {
        const probability = defaultProbability(toStage);
        return {
          ...deal,
          stage: toStage,
          probability,
          expected_revenue_cents: expectedRevenueCents(deal.value_cents, probability),
          is_late: deal.is_late && isOpenStage(toStage),
        };
      })()
    : deal;
  const columns = board.columns.map((c) => {
    let deals = c.deals.filter((d) => d.id !== dealId);
    let totals: Totals = { count: c.count, value_cents: c.value_cents, expected_cents: c.expected_cents };
    if (c.stage === from.stage && changed) totals = addTotals(totals, dealTotals(deal), -1);
    if (c.stage === toStage) {
      const i = Math.max(0, Math.min(visibleIndex, deals.length));
      deals = [...deals.slice(0, i), moved, ...deals.slice(i)];
      if (changed) totals = addTotals(totals, dealTotals(moved));
    }
    return { ...c, ...totals, deals };
  });
  const open = columns.filter((c) => isOpenStage(c.stage));
  const boardTotals = open.reduce<Totals>((t, c) => addTotals(t, c), { count: 0, value_cents: 0, expected_cents: 0 });
  return { ...board, columns, board: boardTotals };
}

/** The board's open totals from the cards themselves (for checking applyMove against totals.ts). */
export function openTotalsOf(board: PipelineBoard): Totals {
  return sumDeals(board.columns.filter((c) => isOpenStage(c.stage)).flatMap((c) => c.deals));
}

// Keyboard move messages (R-PIPE-6) --------------------------------------------
export function pickedUpMessage(name: string, stage: Stage, position: number, count: number): string {
  return `Picked up ${name}. ${stageLabel(stage)}, position ${position} of ${count}. Use arrow keys to move, Space to drop, Esc to cancel.`;
}

export function movingMessage(name: string, stage: Stage, position: number, count: number): string {
  return `${name}: ${stageLabel(stage)}, position ${position} of ${count}.`;
}

export function droppedMessage(name: string, stage: Stage, position: number, count: number): string {
  return `Dropped ${name} in ${stageLabel(stage)}, position ${position} of ${count}.`;
}

export function cancelledMessage(name: string, stage: Stage, position: number, count: number): string {
  return `Move cancelled. ${name} is back in ${stageLabel(stage)}, position ${position} of ${count}.`;
}
