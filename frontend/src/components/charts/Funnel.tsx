import type { Dashboard } from "../../api/types";
import { funnelBands, overallConversion, shareOfPrevious } from "../../lib/funnel";
import { formatMoney } from "../../lib/money";
import { stageInfo } from "../../lib/stages";
import s from "../dashboard/dashboard.module.css";
import { ChartTable } from "./ChartTable";
import { funnelRows } from "./data";

const W = 1000;
const H = 220;

/** R-DASH-4: the flowing funnel, New → Won, each band as tall as the value that reached it. */
export function Funnel({ data }: { data: Dashboard }) {
  const values = data.funnel.map((f) => f.value_cents);
  const bands = funnelBands(values, W, H, 4);
  const conv = overallConversion(values);
  const title = "Sales funnel: value that reached each stage";
  return (
    <figure className={`${s.panel} ${s.figure}`} aria-label={title} data-testid="funnel">
      <div className={s.chartHead}>
        <h2>Sales funnel</h2>
        <span className={s.sub}>Value that reached each stage</span>
        {conv !== null && (
          <span className={s.right}>
            Overall conversion{" "}
            <span className={s.strong} data-testid="conversion">
              {conv}%
            </span>
          </span>
        )}
      </div>
      <svg
        className={s.funnelSvg}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {bands.map((b, i) =>
          b.path ? (
            <path
              key={data.funnel[i].stage}
              d={b.path}
              fill={stageInfo(data.funnel[i].stage).color}
            />
          ) : null,
        )}
      </svg>
      <div
        className={s.funnelLabels}
        style={{ gridTemplateColumns: `repeat(${data.funnel.length}, minmax(0, 1fr))` }}
        aria-hidden="true"
      >
        {data.funnel.map((f, i) => {
          const share = shareOfPrevious(values, i);
          const info = stageInfo(f.stage);
          return (
            <div key={f.stage} className={s.fl}>
              <div className={s.flName}>
                <i style={{ background: info.color }} />
                {info.label}
              </div>
              <div className={s.flValue}>{formatMoney(f.value_cents)}</div>
              <div className={s.flNote}>
                {f.count} {f.count === 1 ? "deal" : "deals"}
                {share !== null && ` · ${share}% of ${stageInfo(data.funnel[i - 1].stage).label}`}
              </div>
            </div>
          );
        })}
      </div>
      <ChartTable
        caption={title}
        headers={["Stage", "Value", "Deals", "Share"]}
        rows={funnelRows(data)}
      />
    </figure>
  );
}
