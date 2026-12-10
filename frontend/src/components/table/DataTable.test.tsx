import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ColumnDef } from "@tanstack/react-table";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { LocationProbe } from "../../test/appHelpers";
import { DataTable } from "./DataTable";
import type { TableState } from "./tableState";
import { useTableUrlState } from "./useTableUrlState";

type Row = { id: number; name: string };
const cols: ColumnDef<Row, unknown>[] = [
  { id: "name", header: "Name", cell: (c) => c.row.original.name, meta: { sortKey: "name" } },
];

function Harness() {
  const [st, setSt] = useState<TableState>({
    q: "",
    sort: null,
    dir: "asc",
    page: 1,
    pageSize: 25,
    filter: null,
  });
  return (
    <DataTable<Row>
      label="Things"
      rows={[{ id: 1, name: "A" }]}
      total={1}
      columns={cols}
      state={st}
      onChange={(p) => setSt((s) => ({ ...s, ...p }))}
      onOpen={() => {}}
      onEdit={() => {}}
      onDelete={() => {}}
      rowName={(r) => r.name}
      emptyLine="None"
      noun="things"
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

// A table whose state lives in the URL, as on the list pages.
type Person = { id: number; name: string; amount: number };
const people: ColumnDef<Person, unknown>[] = [
  { id: "name", header: "Name", cell: (c) => c.row.original.name, meta: { sortKey: "name" } },
  { id: "amount", header: "Amount", cell: (c) => c.row.original.amount, meta: { numeric: true } },
];

function UrlTable({
  rows,
  total,
  loading,
  actions,
}: {
  rows: Person[];
  total: number;
  loading?: boolean;
  actions: { onOpen: () => void; onEdit: () => void; onDelete: () => void };
}) {
  const [state, update] = useTableUrlState("status");
  return (
    <DataTable<Person>
      label="People"
      rows={rows}
      total={total}
      columns={people}
      state={state}
      onChange={update}
      {...actions}
      rowName={(r) => r.name}
      loading={loading}
      emptyLine="No people yet"
      emptyAction={<button type="button">Add a person</button>}
      noun="people"
    />
  );
}

function renderUrlTable(
  props: { rows?: Person[]; total?: number; loading?: boolean } = {},
  path = "/people",
) {
  const actions = { onOpen: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };
  const rows = props.rows ?? [
    { id: 1, name: "Ann", amount: 5 },
    { id: 2, name: "Bo", amount: 7 },
  ];
  render(
    <MemoryRouter initialEntries={[path]}>
      <UrlTable
        rows={rows}
        total={props.total ?? rows.length}
        loading={props.loading}
        actions={actions}
      />
      <LocationProbe />
    </MemoryRouter>,
  );
  return { actions, user: userEvent.setup() };
}

const location = () => screen.getByTestId("location").textContent;

test("sorting and paging are kept in the URL", async () => {
  const { user } = renderUrlTable({ total: 120 });
  expect(screen.getByText("1–25 of 120")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: /Name/ }));
  expect(location()).toBe("/people?sort=name");
  await user.click(screen.getByRole("button", { name: "Next page" }));
  expect(location()).toBe("/people?sort=name&page=2");
  await user.click(screen.getByRole("button", { name: "Previous page" }));
  expect(location()).toBe("/people?sort=name");
  await user.selectOptions(screen.getByRole("combobox", { name: "Rows per page" }), "50");
  expect(location()).toBe("/people?sort=name&page_size=50");
});

test("the last page can't go further", () => {
  renderUrlTable({ total: 30 }, "/people?page=2");
  expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Previous page" })).toBeEnabled();
});

test("a row opens on click or Enter, and has edit and delete actions", async () => {
  const { actions, user } = renderUrlTable();
  await user.click(screen.getByText("Ann"));
  expect(actions.onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
  screen.getByRole("row", { name: "Bo" }).focus();
  await user.keyboard("{Enter}");
  expect(actions.onOpen).toHaveBeenLastCalledWith(expect.objectContaining({ id: 2 }));

  await user.click(screen.getByRole("button", { name: "Edit Ann" }));
  expect(actions.onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
  expect(actions.onOpen).toHaveBeenCalledTimes(2);

  for (const item of ["Open", "Edit", "Delete"]) {
    await user.click(screen.getByRole("button", { name: "More actions for Bo" }));
    await user.click(await screen.findByRole("menuitem", { name: item }));
  }
  expect(actions.onOpen).toHaveBeenLastCalledWith(expect.objectContaining({ id: 2 }));
  expect(actions.onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ id: 2 }));
  expect(actions.onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
});

test("an empty table says so and offers its action", () => {
  renderUrlTable({ rows: [] });
  expect(screen.getByText("No people yet")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add a person" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Next page" })).not.toBeInTheDocument();
});

test("a search with no results offers to clear it", async () => {
  const { user } = renderUrlTable({ rows: [] }, "/people?q=zed&status=lead");
  expect(screen.getByText("No people match “zed”")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Clear search" }));
  expect(location()).toBe("/people?status=lead");
});

test("an empty table that is loading says so", () => {
  renderUrlTable({ rows: [], loading: true });
  expect(screen.getByText("Loading…")).toBeInTheDocument();
  expect(screen.queryByText("No people yet")).not.toBeInTheDocument();
});
