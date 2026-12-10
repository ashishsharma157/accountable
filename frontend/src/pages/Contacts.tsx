import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useContactCounts, useContacts } from "../api/hooks";
import type { Contact } from "../api/types";
import { Header } from "../components/layout/Header";
import { DataTable } from "../components/table/DataTable";
import { SearchBox } from "../components/table/SearchBox";
import { useTableUrlState } from "../components/table/useTableUrlState";
import { StatusBadge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Chips } from "../components/ui/Chips";
import { useUI } from "../ui";
import { usePageActions } from "../usePageActions";
import s from "./pages.module.css";

const columns: ColumnDef<Contact, unknown>[] = [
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
    id: "job_title",
    header: "Job title",
    cell: (c) => c.row.original.job_title ?? "",
    meta: { sortKey: "job_title" },
  },
  {
    id: "email",
    header: "Email",
    cell: (c) => c.row.original.email ?? "",
    meta: { sortKey: "email" },
  },
  {
    id: "phone",
    header: "Phone",
    cell: (c) => (
      <span className="mono" style={{ fontSize: 13 }}>
        {c.row.original.phone ?? ""}
      </span>
    ),
    meta: { sortKey: "phone" },
  },
  {
    id: "status",
    header: "Status",
    cell: (c) => <StatusBadge status={c.row.original.status} />,
    meta: { sortKey: "status" },
  },
];

type StatusFilter = "all" | "lead" | "qualified" | "customer";

export default function Contacts() {
  const [st, update] = useTableUrlState("status");
  const nav = useNavigate();
  const ui = useUI();
  const search = useRef<HTMLInputElement>(null);
  const status = (
    ["lead", "qualified", "customer"].includes(st.filter ?? "") ? st.filter : "all"
  ) as StatusFilter;
  const q = useContacts({
    q: st.q,
    status: status === "all" ? undefined : status,
    sort: st.sort,
    dir: st.sort ? st.dir : undefined,
    page: st.page,
    page_size: st.pageSize,
  });
  const counts = useContactCounts(st.q);
  usePageActions({ focusSearch: () => search.current?.focus() });
  const total = q.data?.total ?? 0;
  const c = counts.data;
  return (
    <>
      <Header title="Contacts" />
      <div className={s.toolbar}>
        <SearchBox
          ref={search}
          value={st.q}
          onChange={(v) => update({ q: v }, { replace: true })}
          label="Search contacts"
          placeholder="Search by name, email, phone, job or organization"
        />
        <Chips<StatusFilter>
          label="Filter by status"
          value={status}
          onChange={(v) => update({ filter: v === "all" ? null : v })}
          options={[
            { value: "all", label: "All", count: c?.all },
            { value: "lead", label: "Leads", count: c?.lead },
            { value: "qualified", label: "Qualified", count: c?.qualified },
            { value: "customer", label: "Customers", count: c?.customer },
          ]}
        />
        <span className={s.spacer} />
        <Button variant="primary" onClick={() => ui.openForm({ kind: "contact" })}>
          <Plus size={16} aria-hidden="true" /> Add contact
        </Button>
      </div>
      <DataTable<Contact>
        label="Contacts"
        noun="contacts"
        rows={q.data?.items ?? []}
        total={total}
        loading={q.isLoading}
        columns={columns}
        state={st}
        onChange={(p) => update(p)}
        onOpen={(r) => nav(`/contacts/${r.id}`)}
        onEdit={(r) => ui.openForm({ kind: "contact", record: r })}
        onDelete={(r) => ui.confirmDelete({ kind: "contact", id: r.id, name: r.name })}
        rowName={(r) => r.name}
        emptyLine="No contacts yet. Add a lead or a customer."
      />
    </>
  );
}
