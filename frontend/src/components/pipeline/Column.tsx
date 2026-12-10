import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import type { Deal, PipelineColumn } from "../../api/types";
import { formatMoney } from "../../lib/money";
import { stageInfo } from "../../lib/stages";
import { Button } from "../ui/Button";
import { SortableDealCard } from "./DealCard";
import type { MoveTarget } from "./MoveMenu";
import s from "./pipeline.module.css";

export function Column({
  column,
  deals,
  onAdd,
  onMove,
  onMore,
  loadingMore,
}: {
  column: PipelineColumn;
  deals: Deal[];
  onAdd: () => void;
  onMove: (t: MoveTarget) => void;
  onMore: () => void;
  loadingMore: boolean;
}) {
  const info = stageInfo(column.stage);
  const { setNodeRef, isOver } = useDroppable({
    id: `col:${column.stage}`,
    data: { stage: column.stage },
  });
  const headId = `col-${column.stage}`;
  const remaining = column.count - column.deals.length;
  return (
    <section
      className={[s.col, !info.open && s.closed, isOver && s.over].filter(Boolean).join(" ")}
      aria-labelledby={headId}
      data-testid={`column-${column.stage}`}
    >
      <div className={s.colHead}>
        <h2
          id={headId}
          className={s.pill}
          style={{ background: info.tint, color: info.text, fontSize: 14, margin: 0 }}
        >
          <span
            style={{ width: 10, height: 10, borderRadius: "50%", background: info.color }}
            aria-hidden="true"
          />
          {info.label}
          <span className={s.ct} aria-label={`${column.count} deals`} data-testid="col-count">
            {column.count}
          </span>
        </h2>
        <div className={s.figs}>
          <span className={s.v} data-testid="col-value">
            {formatMoney(column.value_cents)}
          </span>
          <span className={s.e} data-testid="col-expected">
            {info.open ? `expected ${formatMoney(column.expected_cents)}` : "Not in board totals"}
          </span>
        </div>
      </div>
      <Button
        variant="info"
        size="sm"
        onClick={onAdd}
        style={{ justifyContent: "flex-start" }}
        aria-label={`Add deal in ${info.label}`}
      >
        <Plus size={14} aria-hidden="true" /> Add deal
      </Button>
      <SortableContext
        id={column.stage}
        items={deals.map((d) => d.id)}
        strategy={verticalListSortingStrategy}
      >
        <div ref={setNodeRef} className={s.cards} data-cards="">
          {deals.map((d, i) => (
            <SortableDealCard
              key={d.id}
              deal={d}
              onMove={onMove}
              position={i + 1}
              count={deals.length}
              total={column.count}
            />
          ))}
          {deals.length === 0 && (
            <div className={s.emptyCol}>No deals here. Drop a card or add one.</div>
          )}
          {remaining > 0 && (
            <Button
              size="sm"
              className={s.more}
              onClick={onMore}
              disabled={loadingMore}
              data-show-more=""
            >
              {loadingMore ? "Loading…" : `Show ${Math.min(30, remaining)} more`}
            </Button>
          )}
        </div>
      </SortableContext>
    </section>
  );
}
