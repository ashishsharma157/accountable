import type { Activity } from "../../api/types";
import { TimelineItem, type TimelineContext } from "./TimelineItem";
import s from "./timeline.module.css";

/** Newest first, by occurred_at then id (R-ACT-3). */
export function sortTimeline(items: Activity[]): Activity[] {
  return [...items].sort((a, b) =>
    a.occurred_at === b.occurred_at ? b.id - a.id : a.occurred_at < b.occurred_at ? 1 : -1,
  );
}

export function Timeline({
  items,
  context,
  label,
  today,
  emptyText = "Nothing logged yet.",
}: {
  items: Activity[];
  context: TimelineContext;
  label: string;
  today?: string;
  emptyText?: string;
}) {
  if (!items.length) return <p className={s.empty}>{emptyText}</p>;
  return (
    <ol className={s.list} aria-label={label}>
      {sortTimeline(items).map((a) => (
        <TimelineItem key={a.id} a={a} context={context} today={today} />
      ))}
    </ol>
  );
}
