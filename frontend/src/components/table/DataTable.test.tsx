import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColumnDef } from "@tanstack/react-table";
import { useState } from "react";
import { DataTable } from "./DataTable";
import type { TableState } from "./tableState";

type Row = { id: number; name: string };
const cols: ColumnDef<Row, unknown>[] = [{ id: "name", header: "Name", cell: (c) => c.row.original.name, meta: { sortKey: "name" } }];

function Harness() {
  const [st, setSt] = useState<TableState>({ q: "", sort: null, dir: "asc", page: 1, pageSize: 25, filter: null });
  return (
    <DataTable<Row>
      label="Things" rows={[{ id: 1, name: "A" }]} total={1} columns={cols} state={st}
      onChange={(p) => setSt((s) => ({ ...s, ...p }))} onOpen={() => {}} onEdit={() => {}} onDelete={() => {}}
      rowName={(r) => r.name} emptyLine="None" noun="things"
    />
  );
}

test("the sort heading cycles and sets aria-sort", async () => {
  render(<Harness />);
  const th = screen.getByRole("columnheader", { name: /Name/ });
  expect(th).toHaveAttribute("aria-sort", "none");
  const btn = screen.getByRole("button", { name: /Name/ });
  await userEvent.click(btn);
  expect(th).toHaveAttribute("aria-sort", "ascending");
  await userEvent.click(btn);
  expect(th).toHaveAttribute("aria-sort", "descending");
  await userEvent.click(btn);
  expect(th).toHaveAttribute("aria-sort", "none");
});
