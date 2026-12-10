import {
  closestCorners,
  DndContext,
  pointerWithin,
  type CollisionDetection,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { MoveRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Deal, PipelineBoard } from "../../api/types";
import {
  cancelledMessage,
  columnsOf,
  droppedMessage,
  moveCard,
  movingMessage,
  pickedUpMessage,
  type Columns,
} from "../../lib/move";
import { STAGE_KEYS, stageLabel, type Stage } from "../../lib/stages";
import { KeyboardMoveContext, type KeyboardMove } from "./keyboardMove";
import { Column } from "./Column";
import { OverlayCard } from "./DealCard";
import type { MoveTarget } from "./MoveMenu";
import type { MoveOutcome } from "./usePipelineMove";
import s from "./pipeline.module.css";

const INSTRUCTIONS =
  "To move a deal, press Space to pick it up. Use the arrow keys to move it within its column or to another column, Space to drop it, and Escape to cancel. Press Enter to open the deal.";

/** With a mouse, the card under the pointer wins; with the keyboard, the nearest corners (risk 1). */
const collision: CollisionDetection = (args) => {
  if (args.pointerCoordinates) {
    const hits = pointerWithin(args);
    const cardsHit = hits.filter((h) => typeof h.id === "number");
    if (cardsHit.length) return cardsHit;
    if (hits.length) return hits;
  }
  return closestCorners(args);
};

/** Where the pointer is now, tracked during a mouse or touch drag (null for keyboard). */
let lastPointerY: number | null = null;
function trackPointer(ev: PointerEvent) {
  lastPointerY = ev.clientY;
}
function pointerY(): number | null {
  return lastPointerY;
}

type Position = { stage: Stage; index: number };

function samePlace(a: Position | null, b: Position): boolean {
  return !!a && a.stage === b.stage && a.index === b.index;
}

/** Where an arrow key moves a picked-up card, or null when the key doesn't move it. */
function arrowTarget(key: string, { stage, index }: Position, cols: Columns): Position | null {
  if (key === "ArrowUp") return { stage, index: Math.max(0, index - 1) };
  if (key === "ArrowDown") return { stage, index: Math.min(cols[stage].length - 1, index + 1) };
  if (key !== "ArrowLeft" && key !== "ArrowRight") return null;
  const i = STAGE_KEYS.indexOf(stage) + (key === "ArrowLeft" ? -1 : 1);
  if (i < 0 || i >= STAGE_KEYS.length) return null;
  const next = STAGE_KEYS[i];
  return { stage: next, index: Math.min(index, cols[next].length) };
}

/** Into another column: the card lands among the others by where the pointer is (R-PIPE-4). */
function insertAtPointer(
  ids: number[],
  id: number,
  stage: Stage,
  y: number,
  startMids: Map<number, number>,
): number[] {
  const rest = ids.filter((x) => x !== id);
  const list = document.querySelector<HTMLElement>(`[data-testid="column-${stage}"] [data-cards]`);
  const at = list ? y - list.getBoundingClientRect().top + list.scrollTop : y;
  const above = rest.filter((x) => (startMids.get(x) ?? Infinity) < at).length;
  return [...rest.slice(0, above), id, ...rest.slice(above)];
}

/** Within a column the sortable list has already made room: take the place of the card it is over. */
function takePlaceOf(ids: number[], id: number, overId: number): number[] {
  const from = ids.indexOf(id);
  const to = ids.indexOf(overId);
  return from !== to ? arrayMove(ids, from, to) : ids;
}

function containerOf(cols: Columns, id: UniqueIdentifier): Stage | null {
  if (typeof id === "string" && id.startsWith("col:")) return id.slice(4) as Stage;
  for (const st of STAGE_KEYS) if (cols[st].includes(id as number)) return st;
  return null;
}

export function Board({
  board,
  move,
  onAdd,
  onMore,
  loadingMore,
}: {
  board: PipelineBoard;
  move: (t: MoveTarget) => Promise<MoveOutcome | null>;
  onAdd: (stage: Stage) => void;
  onMore: (stage: Stage) => void;
  loadingMore: Stage | null;
}) {
  const [items, setItems] = useState<Columns | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const origin = useRef<Position | null>(null);
  const startMids = useRef<Map<number, number>>(new Map());
  const keyboard = useRef(false);
  const clearTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const dealsById = useMemo(() => {
    const m = new Map<number, Deal>();
    for (const c of board.columns) for (const d of c.deals) m.set(d.id, d);
    return m;
  }, [board]);

  // Keyboard moves: Space picks up, arrows move between and within columns, Space drops, Esc cancels.
  const [kbId, setKbId] = useState<number | null>(null);
  // The picked-up card for the effect and timer below, which must see the latest value.
  const kbIdRef = useRef<number | null>(null);
  const setKeyboardActive = (id: number | null) => {
    kbIdRef.current = id;
    setKbId(id);
  };
  const kbPos = useRef<Position | null>(null);

  // Once the board itself changes (the optimistic update), stop showing the drag order.
  useEffect(() => {
    if (activeId === null && kbIdRef.current === null) setItems(null);
  }, [board, activeId]);
  useEffect(() => () => clearTimeout(clearTimer.current), []);

  const cols = items ?? columnsOf(board);
  const active = activeId !== null ? dealsById.get(activeId) : undefined;

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  // While a picked-up card moves to another column it is re-rendered and loses focus for a moment;
  // `refocusing` stops that blur from cancelling the move (Firefox checks blur before the refocus).
  const refocusing = useRef(false);
  const focusCard = (id: number) => {
    refocusing.current = true;
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(`[data-deal-id="${id}"] a`)?.focus();
      refocusing.current = false;
    });
  };
  const sayCancelled = (deal: Deal) => {
    const from = origin.current;
    if (!from) return;
    say(
      cancelledMessage(deal.name, from.stage, from.index + 1, columnsOf(board)[from.stage].length),
      5000,
    );
  };
  const kbPickUp = (deal: Deal) => {
    const start = columnsOf(board);
    const stage = containerOf(start, deal.id)!;
    const index = start[stage].indexOf(deal.id);
    origin.current = { stage, index };
    kbPos.current = { stage, index };
    setItems(start);
    setKeyboardActive(deal.id);
    say(pickedUpMessage(deal.name, stage, index + 1, start[stage].length));
  };
  const kbCancel = (deal: Deal) => {
    setKeyboardActive(null);
    setItems(null);
    kbPos.current = null;
    sayCancelled(deal);
  };
  const kbDrop = (deal: Deal, cur: Columns, pos: Position) => {
    setKeyboardActive(null);
    kbPos.current = null;
    say(droppedMessage(deal.name, pos.stage, pos.index + 1, cur[pos.stage].length), 5000);
    if (samePlace(origin.current, pos)) setItems(null);
    else void move({ deal, stage: pos.stage, visibleIndex: pos.index });
    focusCard(deal.id);
  };
  const kbStep = (deal: Deal, cur: Columns, to: Position) => {
    const next = moveCard(cur, deal.id, to.stage, to.index);
    kbPos.current = to;
    setItems(next);
    say(movingMessage(deal.name, to.stage, to.index + 1, next[to.stage].length));
    focusCard(deal.id);
  };
  const keyboardMove: KeyboardMove = {
    activeId: kbId,
    onBlur: (deal) => {
      // Leaving the card while it's picked up cancels, unless it is only being re-rendered in another column.
      setTimeout(() => {
        if (refocusing.current || kbIdRef.current !== deal.id) return;
        if (!document.activeElement?.closest(`[data-deal-id="${deal.id}"]`)) kbCancel(deal);
      }, 0);
    },
    onKey: (deal, e) => {
      if (activeId !== null) return;
      if (kbId !== deal.id) {
        if (e.key === " " && kbId === null) {
          e.preventDefault();
          kbPickUp(deal);
        }
        return;
      }
      const cur = items ?? columnsOf(board);
      const pos = kbPos.current!;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        kbCancel(deal);
        focusCard(deal.id);
        return;
      }
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        kbDrop(deal, cur, pos);
        return;
      }
      const to = arrowTarget(e.key, pos, cur);
      if (!to) return;
      e.preventDefault();
      kbStep(deal, cur, to);
    },
  };

  const say = (text: string, clearAfter?: number) => {
    clearTimeout(clearTimer.current);
    setMessage(text);
    if (clearAfter) clearTimer.current = setTimeout(() => setMessage(""), clearAfter);
  };

  /**
   * "Move to…" (R-PIPE-6). When the card lands below the cards shown, it leaves view: say where
   * it went, and move focus (which was on its menu) to the column's "Show more" button (NFR-6).
   */
  const menuMove = async (t: MoveTarget) => {
    const r = await move(t);
    if (!r || r.shown) return;
    say(
      `Moved ${t.deal.name} to position ${r.index + 1} of ${r.count} in ${stageLabel(t.stage)}, below the cards shown. Use Show more to see it.`,
      8000,
    );
    // After the menu has closed and tried to return focus to the card that's gone.
    setTimeout(() => {
      const col = document.querySelector(`[data-testid="column-${t.stage}"]`);
      const target =
        col?.querySelector<HTMLElement>("[data-show-more]") ??
        [...(col?.querySelectorAll<HTMLElement>("[data-deal-id] a") ?? [])].pop();
      target?.focus();
    }, 50);
  };

  function onDragStart(e: DragStartEvent) {
    const id = e.active.id as number;
    const start = columnsOf(board);
    const stage = containerOf(start, id)!;
    origin.current = { stage, index: start[stage].indexOf(id) };
    keyboard.current = e.activatorEvent instanceof KeyboardEvent;
    lastPointerY = (e.activatorEvent as PointerEvent).clientY ?? null;
    // Card middles before anything moves, measured within their column's card list
    // (open gaps would shift them later, and the page may scroll during the drag).
    startMids.current = new Map();
    document.querySelectorAll<HTMLElement>("[data-deal-id]").forEach((el) => {
      const list = el.parentElement!;
      const r = el.getBoundingClientRect();
      startMids.current.set(
        Number(el.dataset.dealId),
        r.top + r.height / 2 - list.getBoundingClientRect().top + list.scrollTop,
      );
    });
    window.addEventListener("pointermove", trackPointer);
    setItems(start);
    setActiveId(id);
    const deal = dealsById.get(id)!;
    say(pickedUpMessage(deal.name, stage, origin.current.index + 1, start[stage].length));
  }

  function onDragOver(e: DragOverEvent) {
    const { active: a, over } = e;
    if (!over || !items) return;
    const from = containerOf(items, a.id);
    const to = containerOf(items, over.id);
    if (!from || !to) return;
    const deal = dealsById.get(a.id as number)!;
    if (from === to) {
      if (over.id === a.id && origin.current?.stage === to) return; // still where it was picked up
      const idx =
        typeof over.id === "number"
          ? items[to].indexOf(over.id)
          : items[to].indexOf(a.id as number);
      say(movingMessage(deal.name, to, idx + 1, items[to].length));
      return;
    }
    setItems((prev) => {
      if (!prev) return prev;
      const target = prev[to];
      const overIndex = typeof over.id === "number" ? target.indexOf(over.id) : -1;
      const y = pointerY();
      const below = y !== null && over.rect ? y > over.rect.top + over.rect.height / 2 : false;
      const index = overIndex >= 0 ? overIndex + (below ? 1 : 0) : target.length;
      const next = {
        ...prev,
        [from]: prev[from].filter((x) => x !== a.id),
        [to]: [...target.slice(0, index), a.id as number, ...target.slice(index)],
      };
      say(movingMessage(deal.name, to, index + 1, next[to].length));
      return next;
    });
  }

  /** The column's order once the card is dropped in it. */
  function droppedOrder(current: Columns, stage: Stage, id: number, overId: UniqueIdentifier) {
    const ids = current[stage];
    const y = pointerY();
    if (origin.current?.stage !== stage && y !== null)
      return insertAtPointer(ids, id, stage, y, startMids.current);
    if (typeof overId === "number" && overId !== id && containerOf(current, overId) === stage)
      return takePlaceOf(ids, id, overId);
    return ids;
  }

  function onDragEnd(e: DragEndEvent) {
    window.removeEventListener("pointermove", trackPointer);
    const id = e.active.id as number;
    const deal = dealsById.get(id)!;
    const current = items ?? columnsOf(board);
    const stage = containerOf(current, id);
    setActiveId(null);
    if (!stage || !e.over) {
      setItems(null);
      sayCancelled(deal);
      return;
    }
    const ids = droppedOrder(current, stage, id, e.over.id);
    const index = ids.indexOf(id);
    setItems({ ...current, [stage]: ids });
    say(droppedMessage(deal.name, stage, index + 1, ids.length), 5000);
    if (samePlace(origin.current, { stage, index })) {
      setItems(null);
      return;
    }
    void move({ deal, stage, visibleIndex: index });
  }

  function onDragCancel() {
    window.removeEventListener("pointermove", trackPointer);
    const deal = activeId !== null ? dealsById.get(activeId) : undefined;
    setActiveId(null);
    setItems(null);
    if (deal) sayCancelled(deal);
  }

  return (
    <>
      <div
        className={message ? s.live : "visually-hidden"}
        role="status"
        aria-live="polite"
        data-testid="move-message"
      >
        {message && <MoveRight size={16} className={s.liveIcon} aria-hidden="true" />}
        <span>{message}</span>
      </div>
      <KeyboardMoveContext.Provider value={keyboardMove}>
        <DndContext
          sensors={sensors}
          collisionDetection={collision}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDragEnd={onDragEnd}
          onDragCancel={onDragCancel}
          accessibility={{
            // The message bar above is the live region (R-PIPE-6), so dnd-kit's own announcements are off.
            announcements: {
              onDragStart: () => undefined,
              onDragOver: () => undefined,
              onDragEnd: () => undefined,
              onDragCancel: () => undefined,
            },
            screenReaderInstructions: { draggable: INSTRUCTIONS },
          }}
        >
          <div className={s.boardWrap}>
            <div className={s.board}>
              {board.columns.map((c) => (
                <Column
                  key={c.stage}
                  column={c}
                  deals={cols[c.stage].map((id) => dealsById.get(id)!).filter(Boolean)}
                  onAdd={() => onAdd(c.stage)}
                  onMove={menuMove}
                  onMore={() => onMore(c.stage)}
                  loadingMore={loadingMore === c.stage}
                />
              ))}
            </div>
          </div>
          <DragOverlay dropAnimation={{ duration: 150, easing: "ease-out" }}>
            {active ? <OverlayCard deal={active} /> : null}
          </DragOverlay>
        </DndContext>
      </KeyboardMoveContext.Provider>
    </>
  );
}
