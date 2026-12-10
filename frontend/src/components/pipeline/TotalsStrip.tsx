import type { PipelineBoard } from "../../api/types";
import { formatMoney } from "../../lib/money";
import { STAGES } from "../../lib/stages";
import s from "./pipeline.module.css";

/** R-PIPE-2: the board's open totals and a bar of open value split by stage. */
export function TotalsStrip({ board }: { board: PipelineBoard }) {
  const open = STAGES.filter((x) => x.open).map((x) => ({
    ...x,
    col: board.columns.find((c) => c.stage === x.key)!,
  }));
  const total = board.board.value_cents;
  return (
    <section className={s.strip} aria-label="Board totals">
      <div>
        <div className={s.lab}>
          Open deals {board.filtered && <span className={s.filtered}>Filtered</span>}
        </div>
        <div className={s.val} data-testid="board-count">
          {board.board.count.toLocaleString("en-US")}
        </div>
      </div>
      <div>
        <div className={s.lab}>Open value</div>
        <div className={s.val} data-testid="board-value">
          {formatMoney(board.board.value_cents)}
          <small>USD</small>
        </div>
      </div>
      <div>
        <div className={s.lab}>Expected revenue</div>
        <div className={s.val} data-testid="board-expected">
          {formatMoney(board.board.expected_cents)}
          <small>USD</small>
        </div>
      </div>
      <div>
        <div
          className={s.bar}
          role="img"
          aria-label={`Open value by stage: ${open.map((o) => `${o.label} ${total ? Math.round((o.col.value_cents / total) * 100) : 0}%`).join(", ")}`}
        >
          {open.map((o) => (
            <span key={o.key} style={{ flex: o.col.value_cents, background: o.color }} />
          ))}
        </div>
        <div className={s.keys} aria-hidden="true">
          {open.map((o) => (
            <span key={o.key}>
              <span className={s.dot} style={{ background: o.color }} />
              {o.label} {total ? Math.round((o.col.value_cents / total) * 100) : 0}%
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
