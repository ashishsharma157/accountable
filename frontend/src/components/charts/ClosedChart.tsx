import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Dashboard } from "../../api/types";
import { monthLabel } from "../../lib/dates";
import s from "../dashboard/dashboard.module.css";
import { ChartTable } from "./ChartTable";
import { closedRows, monthYear, winRate } from "./data";

const WON = "var(--sea)";
const LOST = "var(--raspberry)";
const AXIS = { fill: "var(--ink-muted)", fontSize: 12, fontFamily: "JetBrains Mono, monospace" };

type Point = Dashboard["closed_by_month"][number];

function Tip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className={s.tip}>
      {monthYear(p.month)}
      <div className={s.tipRow}>
        <span className={s.key}>
          <i style={{ background: WON }} />
        </span>
        Won {p.won_count}
      </div>
      <div className={s.tipRow}>
        <span className={s.key}>
          <i style={{ background: LOST }} />
        </span>
        Lost {p.lost_count}
      </div>
    </div>
  );
}

/** R-DASH-3: deals won and lost by month, as paired bars, with the win rate. */
export function ClosedChart({ data }: { data: Dashboard }) {
  const won = data.closed_by_month.reduce((t, m) => t + m.won_count, 0);
  const lost = data.closed_by_month.reduce((t, m) => t + m.lost_count, 0);
  const rate = winRate(data);
  const title = "Deals closed by month, last 12 months";
  return (
    <figure className={`${s.panel} ${s.figure}`} aria-label={title} data-testid="closed-chart">
      <div className={s.chartHead}>
        <h2>Deals closed</h2>
        <span className={s.sub}>By month</span>
        <span className={s.right}>
          <span className={s.key}>
            <i style={{ background: WON }} />
            Won {won}
          </span>
          <span className={s.key}>
            <i style={{ background: LOST }} />
            Lost {lost}
          </span>
          {rate !== null && (
            <span>
              Win rate <span className={s.strong}>{rate}%</span>
            </span>
          )}
        </span>
      </div>
      <div style={{ height: 240 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data.closed_by_month}
            margin={{ top: 12, right: 4, bottom: 0, left: -18 }}
            barGap={3}
            barCategoryGap="28%"
            accessibilityLayer
          >
            <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 5" />
            <XAxis
              dataKey="month"
              tickFormatter={monthLabel}
              tick={AXIS}
              axisLine={{ stroke: "var(--line)" }}
              tickLine={false}
              tickMargin={8}
              interval={0}
            />
            <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
            <Tooltip content={<Tip />} cursor={{ fill: "var(--chart-cursor)" }} />
            <Bar
              dataKey="won_count"
              name="Won"
              fill={WON}
              radius={[4, 4, 0, 0]}
              maxBarSize={12}
              isAnimationActive={false}
            />
            <Bar
              dataKey="lost_count"
              name="Lost"
              fill={LOST}
              radius={[4, 4, 0, 0]}
              maxBarSize={12}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable caption={title} headers={["Month", "Won", "Lost"]} rows={closedRows(data)} />
    </figure>
  );
}
