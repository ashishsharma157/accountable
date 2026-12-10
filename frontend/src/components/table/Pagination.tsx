import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "../ui/Button";
import { PAGE_SIZES, rangeLabel } from "./tableState";
import s from "./table.module.css";

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
  onPageSize,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
  onPageSize: (n: number) => void;
}) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className={s.foot}>
      <label className="row" style={{ gap: 8, fontSize: 13 }}>
        Rows per page
        <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))}>
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <span className={s.range} aria-live="polite">
        {rangeLabel(page, pageSize, total)}
      </span>
      <Button
        size="sm"
        iconOnly
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        <ChevronLeft size={16} aria-hidden="true" />
      </Button>
      <Button
        size="sm"
        iconOnly
        aria-label="Next page"
        disabled={page >= last}
        onClick={() => onPage(page + 1)}
      >
        <ChevronRight size={16} aria-hidden="true" />
      </Button>
    </div>
  );
}
