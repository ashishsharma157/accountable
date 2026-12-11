import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Dashboard } from "../../api/types";
import { monthLabel } from "../../lib/dates";
import { formatMoney, formatMoneyShort } from "../../lib/money";
import s from "../dashboard/dashboard.module.css";
import { ChartTable } from "./ChartTable";
import { monthYear, revenueRows } from "./data";

const SEA = "var(--sea-on-dark)";
const AXIS = {
  fill: "var(--on-dark-muted)",
  fontSize: 12,
  fontFamily: "JetBrains Mono, monospace",
};

type Point = { month: string; value_cents: number; count: number };

function Tip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className={s.tip}>
      {monthYear(p.month)} · {p.count} {p.count === 1 ? "deal" : "deals"}
      <b>{formatMoney(p.value_cents)}</b>
    </div>
  );
}

/** R-DASH-2: revenue won by month, a Sea Green line on Midnight. */
export function RevenueChart({ data }: { data: Dashboard }) {
  const id = useId();
  const grad = `rev-${id.replace(/:/g, "")}`;
  const total = data.revenue_by_month.reduce((t, m) => t + m.value_cents, 0);
  const title = "Revenue won, last 12 months";
  return (
    <figure className={s.figure} aria-label={title} data-testid="revenue-chart">
      <div className={s.chartHead}>
        <h2>Revenue won</h2>
        <span className={s.sub}>Last 12 months</span>
        <span className={s.right}>
          <span className={s.total} data-testid="revenue-total">
            {formatMoney(total)} USD
          </span>
        </span>
      </div>
      <div style={{ height: 290 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data.revenue_by_month}
            margin={{ top: 16, right: 12, bottom: 0, left: 0 }}
            accessibilityLayer
          >
            <defs>
              <linearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={SEA} stopOpacity={0.32} />
                <stop offset="100%" stopColor={SEA} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--midnight-grid)" strokeDasharray="3 5" />
            <XAxis
              dataKey="month"
              tickFormatter={monthLabel}
              tick={AXIS}
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              interval={0}
            />
            <YAxis
              tickFormatter={(v: number) => formatMoneyShort(v)}
              tick={AXIS}
              axisLine={false}
              tickLine={false}
              width={64}
            />
            <Tooltip
              content={<Tip />}
              cursor={{ stroke: "var(--midnight-cursor)", strokeWidth: 1 }}
            />
            <Area
              type="monotone"
              dataKey="value_cents"
              name="Revenue won"
              stroke={SEA}
              strokeWidth={2.5}
              fill={`url(#${grad})`}
              dot={{ r: 4, fill: "var(--midnight-panel)", stroke: SEA, strokeWidth: 2 }}
              activeDot={{ r: 6, fill: SEA, stroke: "var(--midnight-panel)", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption={title}
        headers={["Month", "Revenue won", "Deals"]}
        rows={revenueRows(data)}
      />
    </figure>
  );
}
