import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useDeals } from "../api/hooks";
import type { Deal } from "../api/types";
import { Header } from "../components/layout/Header";
import { DataTable } from "../components/table/DataTable";
import { SearchBox } from "../components/table/SearchBox";
import { useTableUrlState } from "../components/table/useTableUrlState";
import { StageBadge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { CloseDate } from "../components/ui/DateCell";
import { Money } from "../components/ui/Money";
import { STAGES } from "../lib/stages";
import { useUI } from "../ui";
import { usePageActions } from "../usePageActions";
import s from "./pages.module.css";

const columns: ColumnDef<Deal, unknown>[] = [
  {
    id: "name",
    header: "Name",
    cell: (c) => <span className={s.name}>{c.row.original.name}</span>,
    meta: { sortKey: "name" },
  },
  {
    id: "organization",
    header: "Organization",
    cell: (c) => c.row.original.organization_name ?? "",
    meta: { sortKey: "organization" },
  },
  {
    id: "contact",
    header: "Main contact",
    cell: (c) => c.row.original.contact_name ?? "",
    meta: { sortKey: "contact" },
  },
  {
    id: "stage",
    header: "Stage",
    cell: (c) => <StageBadge stage={c.row.original.stage} />,
    meta: { sortKey: "stage" },
  },
  {
    id: "value",
    header: "Value (USD)",
    cell: (c) => <Money cents={c.row.original.value_cents} />,
    meta: { sortKey: "value", numeric: true },
  },
  {
    id: "probability",
    header: "Probability",
    cell: (c) => <span className="mono">{c.row.original.probability}%</span>,
    meta: { sortKey: "probability", numeric: true },
  },
  {
    id: "expected",
    header: "Expected revenue (USD)",
    cell: (c) => <Money cents={c.row.original.expected_revenue_cents} />,
    meta: { sortKey: "expected", numeric: true },
  },
  {
    id: "close",
    header: "Close date",
    cell: (c) => <CloseDate date={c.row.original.close_date} late={c.row.original.is_late} />,
    meta: { sortKey: "close_date" },
  },
];

export default function Deals() {
  const [st, update] = useTableUrlState("stage");
  const nav = useNavigate();
  const ui = useUI();
  const search = useRef<HTMLInputElement>(null);
  const stage = st.filter ?? "";
  const q = useDeals({
    q: st.q,
    stage: stage || undefined,
    sort: st.sort,
    dir: st.sort ? st.dir : undefined,
    page: st.page,
    page_size: st.pageSize,
  });
  usePageActions({ focusSearch: () => search.current?.focus() });
  const total = q.data?.total ?? 0;
  return (
    <>
      <Header title="Deals" />
      <div className={s.toolbar}>
        <SearchBox
          ref={search}
          value={st.q}
          onChange={(v) => update({ q: v }, { replace: true })}
          label="Search deals"
          placeholder="Search by deal, organization or contact"
        />
        <label className={s.selectWrap}>
          Stage
          <select value={stage} onChange={(e) => update({ filter: e.target.value || null })}>
            <option value="">All stages</option>
            <option value="open">Open (New to Negotiation)</option>
            <option value="late">Late</option>
            {STAGES.map((x) => (
              <option key={x.key} value={x.key}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <span className={s.count}>
          {q.data ? `${total.toLocaleString("en-US")} ${total === 1 ? "deal" : "deals"}` : ""}
        </span>
        <span className={s.spacer} />
        <Button variant="primary" onClick={() => ui.openForm({ kind: "deal" })}>
          <Plus size={16} aria-hidden="true" /> Add deal
        </Button>
      </div>
      <DataTable<Deal>
        label="Deals"
        noun="deals"
        rows={q.data?.items ?? []}
        total={total}
        loading={q.isLoading}
        columns={columns}
        state={st}
        onChange={(p) => update(p)}
        onOpen={(r) => nav(`/deals/${r.id}`)}
        onEdit={(r) => ui.openForm({ kind: "deal", record: r })}
        onDelete={(r) => ui.confirmDelete({ kind: "deal", id: r.id, name: r.name })}
        rowName={(r) => r.name}
        emptyLine="No deals yet. Add one to start the pipeline."
      />
    </>
  );
}
