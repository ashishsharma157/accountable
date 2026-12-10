import * as Tabs from "@radix-ui/react-tabs";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAllFollowUps } from "../../api/hooks";
import type { Dashboard } from "../../api/types";
import { FOLLOW_UPS_SHOWN, tabCounts, tabItems, type FollowUpTab } from "../../lib/followups";
import { FollowUpCheckbox } from "../timeline/FollowUpCheckbox";
import { FollowUpBadge } from "../timeline/TimelineItem";
import { Button } from "../ui/Button";
import s from "./dashboard.module.css";

const TABS: { value: FollowUpTab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Today" },
  { value: "upcoming", label: "Upcoming" },
];

const EMPTY: Record<FollowUpTab, string> = {
  all: "No open follow-ups. Nice.",
  overdue: "Nothing overdue.",
  today: "Nothing due today.",
  upcoming: "Nothing due in the next 14 days.",
};

/** R-DASH-6: open follow-ups in tabs, with a Done checkbox on each. */
export function FollowUps({ data }: { data: Dashboard }) {
  const [tab, setTab] = useState<FollowUpTab>("all");
  const [all, setAll] = useState(false);
  // The dashboard holds the first 50 of each group; "Show all" fetches the rest when there are more.
  const truncated = (["overdue", "today", "upcoming"] as const).some(
    (g) => data.follow_ups[g].count > data.follow_ups[g].items.length,
  );
  const full = useAllFollowUps(all && truncated);
  const source = all && full.data ? full.data : data.follow_ups;
  const counts = tabCounts(data.follow_ups);
  return (
    <section className={s.panel} aria-labelledby="fu-title" data-testid="follow-ups">
      <div className={s.chartHead}>
        <h2 id="fu-title">Follow-ups</h2>
      </div>
      <Tabs.Root
        value={tab}
        onValueChange={(v) => {
          setTab(v as FollowUpTab);
          setAll(false);
        }}
      >
        <Tabs.List className={s.tabs} aria-label="Follow-ups by due date">
          {TABS.map((t) => (
            <Tabs.Trigger
              key={t.value}
              value={t.value}
              className={`${s.tab} ${t.value === "overdue" ? s.over : ""}`}
            >
              {t.label} <span>{counts[t.value]}</span>
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {TABS.map((t) => {
          const items = tabItems(source, t.value);
          const shown = all ? items : items.slice(0, FOLLOW_UPS_SHOWN);
          return (
            <Tabs.Content key={t.value} value={t.value}>
              {items.length === 0 ? (
                <p className={s.empty}>{EMPTY[t.value]}</p>
              ) : (
                <ul className={s.fuList}>
                  {shown.map((a) => (
                    <li key={a.id} className={s.fuRow} data-testid="follow-up">
                      <FollowUpCheckbox id={a.id} done={a.done} label={a.description} />
                      <div>
                        <div className={s.fuDesc}>{a.description}</div>
                        <div className={s.fuLinks}>
                          {a.contact_id && (
                            <Link to={`/contacts/${a.contact_id}`}>{a.contact_name}</Link>
                          )}
                          {a.contact_id && a.deal_id && <span aria-hidden="true">·</span>}
                          {a.deal_id && <Link to={`/deals/${a.deal_id}`}>{a.deal_name}</Link>}
                        </div>
                      </div>
                      <FollowUpBadge date={a.follow_up_date!} today={data.today} />
                    </li>
                  ))}
                </ul>
              )}
              {!all && counts[t.value] > FOLLOW_UPS_SHOWN && (
                <Button
                  size="sm"
                  variant="ghost"
                  className={s.showAll}
                  onClick={() => setAll(true)}
                >
                  Show all {counts[t.value]}
                </Button>
              )}
            </Tabs.Content>
          );
        })}
      </Tabs.Root>
    </section>
  );
}
