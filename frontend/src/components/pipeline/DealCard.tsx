import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Ellipsis } from "lucide-react";
import { useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Deal } from "../../api/types";
import { formatDayMonth } from "../../lib/dates";
import { stageInfo } from "../../lib/stages";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Money } from "../ui/Money";
import { ProbabilityRing } from "../ui/ProbabilityRing";
import { useKeyboardMove } from "./keyboardMove";
import { MoveMenu, type MoveTarget } from "./MoveMenu";
import s from "./pipeline.module.css";

export function initials(name: string | null): string {
  if (!name) return "";
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")
  ).toUpperCase();
}

/** R-PIPE-3: the card's content. */
export function CardBody({ deal, linkProps }: { deal: Deal; linkProps?: Record<string, unknown> }) {
  const info = stageInfo(deal.stage);
  return (
    <>
      <Link to={`/deals/${deal.id}`} className={s.nm} draggable={false} {...linkProps}>
        {deal.name}
      </Link>
      <span className={s.ring}>
        <ProbabilityRing value={deal.probability} color={info.color} />
      </span>
      <div className={s.org}>{deal.organization_name ?? ""}</div>
      <div className={s.foot}>
        {deal.contact_name && (
          <span
            className={s.av}
            title={deal.contact_name}
            aria-label={`Main contact ${deal.contact_name}`}
            role="img"
          >
            {initials(deal.contact_name)}
          </span>
        )}
        <Money cents={deal.value_cents} className={s.val} />
        {deal.is_late && deal.close_date ? (
          <span className={s.lateBadge}>
            <Badge tone="raspberry">Late · {formatDayMonth(deal.close_date)}</Badge>
          </span>
        ) : deal.close_date ? (
          <span className={s.dt}>{formatDayMonth(deal.close_date)}</span>
        ) : null}
      </div>
    </>
  );
}

export function SortableDealCard({
  deal,
  onMove,
  position,
  count,
  total = count,
}: {
  deal: Deal;
  onMove: (t: MoveTarget) => void;
  position: number;
  /** cards shown in the column */
  count: number;
  /** cards in the column, including those "Show more" hasn't loaded */
  total?: number;
}) {
  const nav = useNavigate();
  const kb = useKeyboardMove();
  const lifted = kb.activeId === deal.id;
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: deal.id, data: { deal } });
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const { role: _role, ...attrs } = attributes;
  void _role;
  return (
    // The card's click is a mouse shortcut for its link, which is what keyboards and screen readers use.
    <div
      ref={setNodeRef}
      role="presentation"
      data-testid="deal-card"
      data-deal-id={deal.id}
      className={[s.card, deal.is_late && s.late, isDragging && s.placeholder, lifted && s.lifted]
        .filter(Boolean)
        .join(" ")}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        pointerStart.current = { x: e.clientX, y: e.clientY };
        listeners?.onPointerDown?.(e);
      }}
      onClick={(e) => {
        // R-PIPE-9: a click (not a drag) opens the deal.
        const start = pointerStart.current;
        pointerStart.current = null;
        if ((e.target as HTMLElement).closest("button,a,[role=menu]")) return;
        if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4) return;
        nav(`/deals/${deal.id}`);
      }}
    >
      <CardBody
        deal={deal}
        linkProps={{
          ref: setActivatorNodeRef,
          ...attrs,
          "aria-roledescription": "deal card",
          "aria-label": `${deal.name}, ${stageInfo(deal.stage).label}, position ${position} of ${count}`,
          "aria-pressed": lifted ? true : undefined,
          onKeyDown: (e: React.KeyboardEvent) => kb.onKey(deal, e),
          onBlur: () => kb.onBlur(deal),
          onClick: (e: React.MouseEvent) => {
            const start = pointerStart.current;
            if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4)
              e.preventDefault();
          },
        }}
      />
      <span className={s.cardMenu}>
        <MoveMenu
          deal={deal}
          position={position}
          count={count}
          total={total}
          onMove={onMove}
          trigger={
            <Button size="sm" variant="ghost" iconOnly aria-label={`Move ${deal.name} to…`}>
              <Ellipsis size={15} aria-hidden="true" />
            </Button>
          }
        />
      </span>
    </div>
  );
}

export function OverlayCard({ deal }: { deal: Deal }) {
  return (
    <div className={[s.card, s.lifted, deal.is_late && s.late].filter(Boolean).join(" ")}>
      <CardBody deal={deal} linkProps={{ tabIndex: -1 }} />
    </div>
  );
}
