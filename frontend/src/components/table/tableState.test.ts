import { nextSort, rangeLabel, readTableState, writeTableState } from "./tableState";

test("reads q, sort, dir, page, page size and the filter", () => {
  const st = readTableState(
    new URLSearchParams("q=smi&sort=name&dir=desc&page=3&page_size=50&status=lead"),
    "status",
  );
  expect(st).toEqual({
    q: "smi",
    sort: "name",
    dir: "desc",
    page: 3,
    pageSize: 50,
    filter: "lead",
  });
  expect(readTableState(new URLSearchParams("page=-2&page_size=7"))).toMatchObject({
    page: 1,
    pageSize: 25,
    dir: "asc",
    sort: null,
  });
});

test("writes changes and a new search goes back to page 1", () => {
  const sp = new URLSearchParams("q=a&page=4&status=lead");
  expect(writeTableState(sp, { q: "ab" }, "status").toString()).toBe("q=ab&status=lead");
  expect(writeTableState(sp, { filter: "customer" }, "status").get("page")).toBeNull();
  expect(writeTableState(sp, { page: 5 }, "status").get("page")).toBe("5");
  expect(writeTableState(sp, { pageSize: 100 }).get("page")).toBeNull();
  expect(writeTableState(sp, { q: "" }).has("q")).toBe(false);
  const sorted = writeTableState(new URLSearchParams(), { sort: "name", dir: "desc" });
  expect(sorted.toString()).toBe("sort=name&dir=desc");
  expect(writeTableState(sorted, { sort: null, dir: "asc" }).toString()).toBe("");
});

test("the sort heading cycles ascending, descending, default", () => {
  let st = { sort: null as string | null, dir: "asc" as "asc" | "desc" };
  st = nextSort(st, "name");
  expect(st).toEqual({ sort: "name", dir: "asc" });
  st = nextSort(st, "name");
  expect(st).toEqual({ sort: "name", dir: "desc" });
  st = nextSort(st, "name");
  expect(st).toEqual({ sort: null, dir: "asc" });
  expect(nextSort({ sort: "name", dir: "desc" }, "email")).toEqual({ sort: "email", dir: "asc" });
});

test("range label", () => {
  expect(rangeLabel(1, 25, 4812)).toBe("1–25 of 4,812");
  expect(rangeLabel(3, 25, 60)).toBe("51–60 of 60");
  expect(rangeLabel(1, 25, 0)).toBe("0 of 0");
});
