import type { Dashboard } from "../../api/types";
import { monthName } from "../../lib/dates";
import { headline } from "../../lib/headline";
import { formatMoney, formatMoneyShort } from "../../lib/money";
import { RevenueChart } from "../charts/RevenueChart";
import s from "./dashboard.module.css";

function lastMonthName(today: string): string {
  const [y, m] = today.split("-").map(Number);
  const d = new Date(y, m - 2, 1);
  return d.toLocaleString("en-US", { month: "short" });
}

function Kpi({
  label,
  value,
  exact,
  unit,
  note,
  testId,
}: {
  label: string;
  value: string;
  exact?: string;
  unit?: string;
  note: React.ReactNode;
  testId: string;
}) {
  return (
    <div>
      <div className={s.kpiLabel}>{label}</div>
      <div
        className={s.kpiValue}
        data-testid={testId}
        title={exact ? `${exact} ${unit ?? ""}`.trim() : undefined}
      >
        {value}
        {unit && <small>{unit}</small>}
      </div>
      <div className={s.kpiNote}>{note}</div>
    </div>
  );
}

/** R-DASH-1 and R-DASH-2: the Midnight headline panel. */
export function Headline({
  data,
  hour = new Date().getHours(),
}: {
  data: Dashboard;
  hour?: number;
}) {
  const k = data.kpis;
  const month = monthName(data.today);
  const last = lastMonthName(data.today);
  const diff = k.revenue_won_this_month_cents - k.revenue_won_last_month_cents;
  return (
    <section className={s.hero} aria-label="Headline">
      <div>
        <p className={s.sentence} data-testid="headline">
          {headline(k.overdue_follow_ups, k.negotiation_value_cents, hour).map((p, i) =>
            p.alert ? (
              <span key={i} className={s.alert}>
                {p.text}
              </span>
            ) : (
              <span key={i}>{p.text}</span>
            ),
          )}
        </p>
        <div className={s.kpis}>
          <Kpi
            label={`Revenue won, ${month}`}
            value={formatMoney(k.revenue_won_this_month_cents)}
            exact={formatMoney(k.revenue_won_this_month_cents)}
            unit="USD"
            testId="kpi-revenue"
            note={
              diff === 0 ? (
                `Same as ${last}`
              ) : (
                <>
                  <span className={diff > 0 ? s.up : s.down}>
                    {diff > 0 ? "▲ " : "▼ "}
                    {formatMoneyShort(Math.abs(diff))}
                  </span>{" "}
                  vs {last}
                </>
              )
            }
          />
          <Kpi
            label={`Deals won, ${month}`}
            value={String(k.deals_won_this_month)}
            testId="kpi-won"
            note={`${k.deals_won_last_month} in ${last}`}
          />
          <Kpi
            label="Open pipeline"
            value={formatMoneyShort(k.open_pipeline_cents)}
            exact={formatMoney(k.open_pipeline_cents)}
            unit="USD"
            testId="kpi-pipeline"
            note={`${k.open_deal_count} open ${k.open_deal_count === 1 ? "deal" : "deals"}`}
          />
          <Kpi
            label="Expected revenue"
            value={formatMoneyShort(k.expected_revenue_cents)}
            exact={formatMoney(k.expected_revenue_cents)}
            unit="USD"
            testId="kpi-expected"
            note="Value × probability"
          />
        </div>
      </div>
      <RevenueChart data={data} />
    </section>
  );
}
