import type { Activity, Dashboard } from "../api/types";

export type FollowUpTab = "all" | "overdue" | "today" | "upcoming";

/** Oldest follow-up date first; ties by when the activity happened, then id. */
function byDue(a: Activity, b: Activity): number {
  return (
    (a.follow_up_date ?? "").localeCompare(b.follow_up_date ?? "") ||
    a.occurred_at.localeCompare(b.occurred_at) ||
    a.id - b.id
  );
}

export function tabCounts(f: Dashboard["follow_ups"]): Record<FollowUpTab, number> {
  return {
    all: f.overdue.count + f.today.count + f.upcoming.count,
    overdue: f.overdue.count,
    today: f.today.count,
    upcoming: f.upcoming.count,
  };
}

/** R-DASH-6: All lists overdue, then today, then upcoming, oldest first within each. */
export function tabItems(f: Dashboard["follow_ups"], tab: FollowUpTab): Activity[] {
  if (tab !== "all") return [...f[tab].items].sort(byDue);
  return [...f.overdue.items]
    .sort(byDue)
    .concat([...f.today.items].sort(byDue), [...f.upcoming.items].sort(byDue));
}

export const FOLLOW_UPS_SHOWN = 10;
