import { Ellipsis, Mail, Pencil, Phone, StickyNote, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import type { Activity } from "../../api/types";
import { followUpLabel, formatWhen, todayISO } from "../../lib/dates";
import { stageInfo } from "../../lib/stages";
import { useUI } from "../../ui";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Menu } from "../ui/Menu";
import { FollowUpCheckbox } from "./FollowUpCheckbox";
import s from "./timeline.module.css";

export type TimelineContext = "contact" | "deal" | "dashboard";

const ICONS = { note: StickyNote, call: Phone, email: Mail } as const;
const TYPE_LABEL = { note: "Note", call: "Call", email: "Email", stage_change: "Stage change" } as const;

export function FollowUpBadge({ date, today = todayISO() }: { date: string; today?: string }) {
  const text = followUpLabel(date, today);
  const tone = date < today ? "raspberry" : date === today ? "marigold" : "neutral";
  return <Badge tone={tone}>{text}</Badge>;
}

export function TimelineItem({ a, context, today = todayISO(), editable = true }: { a: Activity; context: TimelineContext; today?: string; editable?: boolean }) {
  const ui = useUI();
  const isStage = a.type === "stage_change" && a.from_stage && a.to_stage;
  const dot = isStage ? stageInfo(a.to_stage!).color : "#cdd8db";
  const showContact = context !== "contact";
  const showDeal = context !== "deal";
  const linkNodes = [];
  if (showContact && a.contact_id) linkNodes.push(<Link key="c" to={`/contacts/${a.contact_id}`}>{a.contact_name}</Link>);
  if (showDeal && a.deal_id) linkNodes.push(<Link key="d" to={`/deals/${a.deal_id}`}>{a.deal_name}</Link>);
  if (context === "dashboard" && !a.deal_id && !a.contact_id) {
    linkNodes.push(<span key="g" className={s.gone}>{a.type === "stage_change" ? "Deleted deal" : "Deleted record"}</span>);
  } else if (context === "dashboard" && a.type === "stage_change" && !a.deal_id) {
    linkNodes.push(<span key="g" className={s.gone}>Deleted deal</span>);
  }
  const Icon = a.type !== "stage_change" ? ICONS[a.type] : null;
  return (
    <li className={s.item} style={{ ["--dot" as string]: dot }} data-testid="timeline-item">
      <div className={s.head}>
        {Icon && <Icon size={14} className={s.icon} aria-label={TYPE_LABEL[a.type]} />}
        <span className={s.desc}>
          {isStage ? (
            <>
              <span className="visually-hidden">Moved from </span>
              {stageInfo(a.from_stage!).label}
              <span aria-hidden="true"> → </span>
              <span className="visually-hidden"> to </span>
              <span className={s.stageTo} style={{ color: stageInfo(a.to_stage!).text }}>
                {stageInfo(a.to_stage!).label}
              </span>
            </>
          ) : (
            a.description
          )}
        </span>
        <span className={s.when}>{formatWhen(a.occurred_at, today)}</span>
        {editable && a.type !== "stage_change" && (
          <span className={s.menu}>
            <Menu
              label="Activity actions"
              trigger={
                <Button size="sm" variant="ghost" iconOnly aria-label={`Actions for activity: ${a.description}`}>
                  <Ellipsis size={15} aria-hidden="true" />
                </Button>
              }
              items={[
                { label: "Edit", icon: <Pencil size={15} aria-hidden="true" />, onSelect: () => ui.openForm({ kind: "activity", record: a }) },
                { label: "Delete", icon: <Trash2 size={15} aria-hidden="true" />, danger: true, onSelect: () => ui.confirmDelete({ kind: "activity", id: a.id, name: a.description }) },
              ]}
            />
          </span>
        )}
      </div>
      {linkNodes.length > 0 && <div className={s.links}>{linkNodes.flatMap((n, i) => (i ? [<span key={`s${i}`} aria-hidden="true">·</span>, n] : [n]))}</div>}
      {a.follow_up_date && (
        <div className={s.followUp}>
          <FollowUpCheckbox id={a.id} done={a.done} label={a.description} showLabel />
          {a.done ? <Badge tone="sea">Follow-up {followUpLabel(a.follow_up_date, today).replace(/ overdue$/, " ago")}</Badge> : <FollowUpBadge date={a.follow_up_date} today={today} />}
        </div>
      )}
    </li>
  );
}
