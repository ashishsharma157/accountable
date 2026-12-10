import { Link } from "react-router-dom";
import type { Dashboard } from "../../api/types";
import { formatMoney, formatMoneyShort } from "../../lib/money";
import { stageInfo } from "../../lib/stages";
import s from "../dashboard/dashboard.module.css";
import { ChartTable } from "./ChartTable";
import { stageRows } from "./data";

/** R-DASH-5: open value (pale) and expected revenue (solid) per open stage, on one scale. */
export function StageBars({ data }: { data: Dashboard }) {
  const max = Math.max(1, ...data.open_by_stage.map((x) => x.value_cents));
  const total = data.open_by_stage.reduce((t, x) => t + x.value_cents, 0);
  const title = "Open pipeline by stage";
  return (
    <figure className={`${s.panel} ${s.figure}`} aria-label={title} data-testid="stage-bars">
      <div className={s.chartHead}>
        <h2>Open pipeline by stage</h2>
      </div>
      <ul className={s.stageList}>
        {data.open_by_stage.map((x) => {
          const info = stageInfo(x.stage);
          return (
            <li key={x.stage}>
              <Link to="/pipeline" className={s.stageRow} title="Open the pipeline">
                <span className={s.stageName}>
                  <i style={{ background: info.color }} />
                  {info.label}
                </span>
                <span className={s.track} aria-hidden="true">
                  <span
                    style={{ width: `${(x.value_cents / max) * 100}%`, background: info.tint }}
                  />
                  <span
                    style={{ width: `${(x.expected_cents / max) * 100}%`, background: info.color }}
                  />
                </span>
                <span className={s.figs}>
                  <b>{formatMoneyShort(x.value_cents)}</b>
                  <small>exp. {formatMoneyShort(x.expected_cents)}</small>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className={s.foot}>
        Pale bar: value · solid bar: expected revenue · total {formatMoney(total)} USD
      </p>
      <ChartTable
        caption={title}
        headers={["Stage", "Value", "Expected", "Deals"]}
        rows={stageRows(data)}
      />
    </figure>
  );
}
