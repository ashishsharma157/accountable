import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useOrganizations } from "../api/hooks";
import type { Organization } from "../api/types";
import { Header } from "../components/layout/Header";
import { DataTable } from "../components/table/DataTable";
import { SearchBox } from "../components/table/SearchBox";
import { useTableUrlState } from "../components/table/useTableUrlState";
import { Button } from "../components/ui/Button";
import { Money } from "../components/ui/Money";
import { useUI } from "../ui";
import { usePageActions } from "../usePageActions";
import s from "./pages.module.css";

const columns: ColumnDef<Organization, unknown>[] = [
  {
    id: "name",
    header: "Name",
    cell: (c) => <span className={s.name}>{c.row.original.name}</span>,
    meta: { sortKey: "name" },
  },
  {
    id: "industry",
    header: "Industry",
    cell: (c) => c.row.original.industry ?? "",
    meta: { sortKey: "industry" },
  },
  {
    id: "website",
    header: "Website",
    cell: (c) => c.row.original.website?.replace(/^https?:\/\//, "") ?? "",
    meta: { sortKey: "website" },
  },
  {
    id: "contacts",
    header: "Contacts",
    cell: (c) => <span className="mono">{c.row.original.contact_count}</span>,
    meta: { sortKey: "contact_count", numeric: true },
  },
  {
    id: "open",
    header: "Open deals",
    cell: (c) => <span className="mono">{c.row.original.open_deal_count}</span>,
    meta: { sortKey: "open_deal_count", numeric: true },
  },
  {
    id: "value",
    header: "Open value (USD)",
    cell: (c) => <Money cents={c.row.original.open_value_cents} />,
    meta: { sortKey: "open_value", numeric: true },
  },
];

export default function Organizations() {
  const [st, update] = useTableUrlState();
  const nav = useNavigate();
  const ui = useUI();
  const search = useRef<HTMLInputElement>(null);
  const q = useOrganizations({
    q: st.q,
    sort: st.sort,
    dir: st.sort ? st.dir : undefined,
    page: st.page,
    page_size: st.pageSize,
  });
  usePageActions({ focusSearch: () => search.current?.focus() });
  const total = q.data?.total ?? 0;
  return (
    <>
      <Header title="Organizations" />
      <div className={s.toolbar}>
        <SearchBox
          ref={search}
          value={st.q}
          onChange={(v) => update({ q: v }, { replace: true })}
          label="Search organizations"
          placeholder="Search by name, industry or website"
        />
        <span className={s.count}>
          {q.data
            ? `${total.toLocaleString("en-US")} ${total === 1 ? "organization" : "organizations"}`
            : ""}
        </span>
        <span className={s.spacer} />
        <Button variant="primary" onClick={() => ui.openForm({ kind: "organization" })}>
          <Plus size={16} aria-hidden="true" /> Add organization
        </Button>
      </div>
      <DataTable<Organization>
        label="Organizations"
        noun="organizations"
        rows={q.data?.items ?? []}
        total={total}
        loading={q.isLoading}
        columns={columns}
        state={st}
        onChange={(p) => update(p)}
        onOpen={(r) => nav(`/organizations/${r.id}`)}
        onEdit={(r) => ui.openForm({ kind: "organization", record: r })}
        onDelete={(r) => ui.confirmDelete({ kind: "organization", id: r.id, name: r.name })}
        rowName={(r) => r.name}
        emptyLine="No organizations yet. Add the first company you work with."
      />
    </>
  );
}
