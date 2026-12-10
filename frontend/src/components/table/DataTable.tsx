import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown, Ellipsis, Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { Menu } from "../ui/Menu";
import { Pagination } from "./Pagination";
import { ariaSort, nextSort, type TableState } from "./tableState";
import s from "./table.module.css";

export interface ColumnMeta {
  sortKey?: string;
  numeric?: boolean;
}

interface Props<T> {
  label: string;
  rows: T[];
  total: number;
  columns: ColumnDef<T, unknown>[];
  state: TableState;
  onChange: (patch: Partial<TableState>) => void;
  onOpen: (row: T) => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  rowName: (row: T) => string;
  loading?: boolean;
  emptyLine: string;
  emptyAction?: ReactNode;
  /** "contacts" for "No contacts match …" */
  noun: string;
}

/** TanStack Table in server mode: sorting and paging are done by the API (decision 11). */
export function DataTable<T extends { id: number }>(p: Props<T>) {
  const table = useReactTable({
    data: p.rows,
    columns: p.columns,
    getCoreRowModel: getCoreRowModel(),
    manualSorting: true,
    manualPagination: true,
    getRowId: (r) => String(r.id),
  });
  const searching = p.state.q.trim() !== "";
  return (
    <section className={`panel ${s.wrap}`} aria-label={p.label}>
      <div className={s.scroll}>
        <table className={s.table}>
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => {
                  const meta = (h.column.columnDef.meta ?? {}) as ColumnMeta;
                  const label = flexRender(h.column.columnDef.header, h.getContext());
                  return (
                    <th
                      key={h.id}
                      scope="col"
                      className={meta.numeric ? s.num : undefined}
                      aria-sort={meta.sortKey ? ariaSort(p.state, meta.sortKey) : undefined}
                    >
                      {meta.sortKey ? (
                        <button
                          type="button"
                          className={s.sortBtn}
                          onClick={() => p.onChange(nextSort(p.state, meta.sortKey!))}
                        >
                          {label}
                          <SortIcon dir={ariaSort(p.state, meta.sortKey)} />
                        </button>
                      ) : (
                        label
                      )}
                    </th>
                  );
                })}
                <th scope="col" className={s.actions}>
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                tabIndex={0}
                aria-label={p.rowName(row.original)}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("button,a,[role=menu]")) return;
                  p.onOpen(row.original);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.target === e.currentTarget) p.onOpen(row.original);
                }}
              >
                {row.getVisibleCells().map((cell) => {
                  const meta = (cell.column.columnDef.meta ?? {}) as ColumnMeta;
                  return (
                    <td key={cell.id} className={meta.numeric ? s.num : undefined}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  );
                })}
                <td className={s.actions}>
                  <span className={s.rowActions}>
                    <Button
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={`Edit ${p.rowName(row.original)}`}
                      onClick={() => p.onEdit(row.original)}
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </Button>
                    <Menu
                      label={`Actions for ${p.rowName(row.original)}`}
                      trigger={
                        <Button
                          size="sm"
                          variant="ghost"
                          iconOnly
                          aria-label={`More actions for ${p.rowName(row.original)}`}
                        >
                          <Ellipsis size={16} aria-hidden="true" />
                        </Button>
                      }
                      items={[
                        { label: "Open", onSelect: () => p.onOpen(row.original) },
                        {
                          label: "Edit",
                          icon: <Pencil size={15} aria-hidden="true" />,
                          onSelect: () => p.onEdit(row.original),
                        },
                        "separator",
                        {
                          label: "Delete",
                          icon: <Trash2 size={15} aria-hidden="true" />,
                          danger: true,
                          onSelect: () => p.onDelete(row.original),
                        },
                      ]}
                    />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!p.loading && p.rows.length === 0 && (
          <EmptyState line={searching ? `No ${p.noun} match “${p.state.q}”` : p.emptyLine}>
            {searching ? (
              <Button onClick={() => p.onChange({ q: "" })}>Clear search</Button>
            ) : (
              p.emptyAction
            )}
          </EmptyState>
        )}
        {p.loading && p.rows.length === 0 && <div className={s.loading}>Loading…</div>}
      </div>
      {p.total > 0 && (
        <Pagination
          page={p.state.page}
          pageSize={p.state.pageSize}
          total={p.total}
          onPage={(page) => p.onChange({ page })}
          onPageSize={(pageSize) => p.onChange({ pageSize })}
        />
      )}
    </section>
  );
}

function SortIcon({ dir }: { dir: "ascending" | "descending" | "none" }) {
  if (dir === "ascending") return <ArrowUp size={13} aria-hidden="true" />;
  if (dir === "descending") return <ArrowDown size={13} aria-hidden="true" />;
  return <ChevronsUpDown size={13} aria-hidden="true" style={{ opacity: 0.5 }} />;
}
