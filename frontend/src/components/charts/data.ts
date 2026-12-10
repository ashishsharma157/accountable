/** Chart data shaped for the charts and their hidden tables (one row per data point). */
import type { Dashboard } from "../../api/types";
import { monthLabel } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { shareOfPrevious } from "../../lib/funnel";
import { stageLabel } from "../../lib/stages";

export function monthYear(yyyyMm: string): string {
  return `${monthLabel(yyyyMm)} ${yyyyMm.slice(0, 4)}`;
}

export function revenueRows(d: Dashboard) {
  return d.revenue_by_month.map((m) => [monthYear(m.month), formatMoney(m.value_cents), m.count]);
}

export function closedRows(d: Dashboard) {
  return d.closed_by_month.map((m) => [monthYear(m.month), m.won_count, m.lost_count]);
}

export function funnelRows(d: Dashboard) {
  const values = d.funnel.map((f) => f.value_cents);
  return d.funnel.map((f, i) => {
    const share = shareOfPrevious(values, i);
    return [
      stageLabel(f.stage),
      formatMoney(f.value_cents),
      f.count,
      share === null ? "—" : `${share}% of ${stageLabel(d.funnel[i - 1].stage)}`,
    ];
  });
}

export function stageRows(d: Dashboard) {
  return d.open_by_stage.map((s) => [
    stageLabel(s.stage),
    formatMoney(s.value_cents),
    formatMoney(s.expected_cents),
    s.count,
  ]);
}

export function winRate(d: Dashboard): number | null {
  const won = d.closed_by_month.reduce((t, m) => t + m.won_count, 0);
  const lost = d.closed_by_month.reduce((t, m) => t + m.lost_count, 0);
  return won + lost === 0 ? null : Math.round((won / (won + lost)) * 100);
}
