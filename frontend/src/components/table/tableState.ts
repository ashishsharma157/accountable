/** Table state kept in the URL query string (R-TABLE-4). Pure, so it can be unit-tested. */

export type Dir = "asc" | "desc";

export interface TableState {
  q: string;
  sort: string | null;
  dir: Dir;
  page: number;
  pageSize: number;
  filter: string | null;
}

export const PAGE_SIZES = [25, 50, 100];

export function readTableState(sp: URLSearchParams, filterKey?: string): TableState {
  const size = Number(sp.get("page_size"));
  const page = Number(sp.get("page"));
  return {
    q: sp.get("q") ?? "",
    sort: sp.get("sort"),
    dir: sp.get("dir") === "desc" ? "desc" : "asc",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: PAGE_SIZES.includes(size) ? size : 25,
    filter: filterKey ? sp.get(filterKey) : null,
  };
}

/** Apply a change; a new search, filter or page size goes back to page 1 (R-TABLE-3). */
export function writeTableState(sp: URLSearchParams, patch: Partial<TableState>, filterKey?: string): URLSearchParams {
  const next = new URLSearchParams(sp);
  const set = (k: string, v: string | null | undefined) => (v ? next.set(k, v) : next.delete(k));
  if ("q" in patch) set("q", patch.q?.trim() ? patch.q : null);
  if ("sort" in patch) {
    set("sort", patch.sort ?? null);
    if (!patch.sort) next.delete("dir");
  }
  if ("dir" in patch && patch.sort !== null) set("dir", patch.dir === "desc" ? "desc" : null);
  if ("pageSize" in patch) set("page_size", patch.pageSize && patch.pageSize !== 25 ? String(patch.pageSize) : null);
  if (filterKey && "filter" in patch) set(filterKey, patch.filter ?? null);
  const resets = "q" in patch || "filter" in patch || "pageSize" in patch;
  if (resets) next.delete("page");
  else if ("page" in patch) set("page", patch.page && patch.page > 1 ? String(patch.page) : null);
  return next;
}

/** R-TABLE-2: click once ascending, again descending, a third time back to the default. */
export function nextSort(current: { sort: string | null; dir: Dir }, key: string): { sort: string | null; dir: Dir } {
  if (current.sort !== key) return { sort: key, dir: "asc" };
  if (current.dir === "asc") return { sort: key, dir: "desc" };
  return { sort: null, dir: "asc" };
}

export function ariaSort(current: { sort: string | null; dir: Dir }, key: string): "ascending" | "descending" | "none" {
  if (current.sort !== key) return "none";
  return current.dir === "asc" ? "ascending" : "descending";
}

/** "1–25 of 4,812" */
export function rangeLabel(page: number, pageSize: number, total: number): string {
  if (total === 0) return "0 of 0";
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return `${from.toLocaleString("en-US")}–${to.toLocaleString("en-US")} of ${total.toLocaleString("en-US")}`;
}
