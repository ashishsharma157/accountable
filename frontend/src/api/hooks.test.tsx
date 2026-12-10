import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { vi } from "vitest";
import { paged, stubApi } from "../test/appHelpers";
import {
  FIRST_CARDS,
  useAllFollowUps,
  useContact,
  useContactCounts,
  useContacts,
  useDashboard,
  useDeal,
  useDeals,
  useDelete,
  useMeta,
  useOrganization,
  useOrganizations,
  usePipeline,
  useSave,
  useSearch,
  useSetDone,
  useTimeline,
} from "./hooks";
import { keys } from "./keys";
import type { Deal, PipelineBoard } from "./types";

afterEach(() => vi.unstubAllGlobals());

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return { qc, wrapper };
}

async function urlsFetchedBy<T>(hook: () => T) {
  const calls = stubApi(() => ({}));
  const { wrapper } = setup();
  const { result } = renderHook(hook, { wrapper });
  await waitFor(() => expect(calls.length).toBeGreaterThan(0));
  await waitFor(() => expect((result.current as { isFetching: boolean }).isFetching).toBe(false));
  return calls.map((c) => c.url);
}

test.each<[string, () => { isFetching: boolean }, string]>([
  ["useMeta", () => useMeta(), "/api/meta"],
  [
    "useOrganizations",
    () => useOrganizations({ q: "acme", page: 2 }),
    "/api/organizations?q=acme&page=2",
  ],
  ["useContacts", () => useContacts({ status: "lead" }), "/api/contacts?status=lead"],
  ["useContactCounts", () => useContactCounts("ann"), "/api/contacts/status-counts?q=ann"],
  ["useDeals", () => useDeals({ sort: "name" }), "/api/deals?sort=name"],
  ["useOrganization", () => useOrganization(4), "/api/organizations/4"],
  ["useContact", () => useContact(5), "/api/contacts/5"],
  ["useDeal", () => useDeal(6), "/api/deals/6"],
  ["contact timeline", () => useTimeline("contact", 7), "/api/contacts/7/activities"],
  ["deal timeline", () => useTimeline("deal", 8), "/api/deals/8/activities"],
  ["useDashboard", () => useDashboard(), "/api/dashboard"],
  ["useAllFollowUps", () => useAllFollowUps(true), "/api/follow-ups"],
  ["useSearch", () => useSearch("  br "), "/api/search?q=br"],
])("%s fetches its endpoint", async (_name, hook, url) => {
  expect(await urlsFetchedBy(hook)).toEqual([url]);
});

test("disabled queries fetch nothing", async () => {
  const calls = stubApi();
  const { wrapper } = setup();
  renderHook(
    () => {
      useContacts({}, false);
      useDeals({}, false);
      useAllFollowUps(false);
      useSearch("b");
    },
    { wrapper },
  );
  await new Promise((r) => setTimeout(r, 20));
  expect(calls).toEqual([]);
});

test("useSave posts a new record and patches an existing one, then refreshes lists", async () => {
  const calls = stubApi(() => ({ id: 1 }));
  const { qc, wrapper } = setup();
  const invalidate = vi.spyOn(qc, "invalidateQueries");
  const { result } = renderHook(() => useSave("contact"), { wrapper });
  await act(() => result.current.mutateAsync({ body: { name: "Ann" } }));
  await act(() => result.current.mutateAsync({ id: 3, body: { name: "Ann" } }));
  expect(calls.map((c) => [c.method, c.url])).toEqual([
    ["POST", "/api/contacts"],
    ["PATCH", "/api/contacts/3"],
  ]);
  expect(invalidate).toHaveBeenCalled();
});

test("only data other than meta and delete impact is refreshed after a write", async () => {
  stubApi(() => ({ id: 1, done: true }));
  const { qc, wrapper } = setup();
  qc.setQueryData(keys.meta, { a: 1 });
  qc.setQueryData(["delete-impact", "deal", 1], { a: 1 });
  qc.setQueryData(keys.deals(), { a: 1 });
  const { result } = renderHook(() => useSetDone(), { wrapper });
  await act(() => result.current.mutateAsync({ id: 9, done: true }));
  expect(qc.getQueryState(keys.meta)?.isInvalidated).toBe(false);
  expect(qc.getQueryState(["delete-impact", "deal", 1])?.isInvalidated).toBe(false);
  expect(qc.getQueryState(keys.deals())?.isInvalidated).toBe(true);
});

test("useSetDone patches the activity's done flag", async () => {
  const calls = stubApi(() => ({}));
  const { wrapper } = setup();
  const { result } = renderHook(() => useSetDone(), { wrapper });
  await act(() => result.current.mutateAsync({ id: 9, done: true }));
  expect(calls).toEqual([{ method: "PATCH", url: "/api/activities/9/done", body: { done: true } }]);
});

test.each([
  ["deal", 11, "/api/deals/11"],
  ["contact", 12, "/api/contacts/12"],
] as const)(
  "a deleted %s is not fetched again and its cached data is dropped",
  async (kind, id, url) => {
    const calls = stubApi(() => ({ id }));
    const { qc, wrapper } = setup();
    qc.setQueryData([`${kind}s`, "one", id], { id });
    qc.setQueryData(["timeline", kind, id], paged([]));
    const { result } = renderHook(() => useDelete(kind), { wrapper });
    await act(() => result.current.mutateAsync(id));
    await act(() => result.current.refresh(id));
    expect(qc.getQueryData([`${kind}s`, "one", id])).toBeUndefined();
    expect(qc.getQueryData(["timeline", kind, id])).toBeUndefined();

    const one = renderHook(() => (kind === "deal" ? useDeal(id) : useContact(id)), { wrapper });
    renderHook(() => useTimeline(kind, id), { wrapper });
    await new Promise((r) => setTimeout(r, 20));
    expect(one.result.current.fetchStatus).toBe("idle");
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([`DELETE ${url}`]);
  },
);

test("deleting an organization or an activity drops its cached record", async () => {
  const calls = stubApi(() => ({}));
  const { qc, wrapper } = setup();
  qc.setQueryData(keys.organization(21), { id: 21 });
  qc.setQueryData(["activities", "one", 22], { id: 22 });
  const org = renderHook(() => useDelete("organization"), { wrapper });
  const act_ = renderHook(() => useDelete("activity"), { wrapper });
  await act(() => org.result.current.mutateAsync(21));
  await act(() => org.result.current.refresh(21));
  await act(() => act_.result.current.mutateAsync(22));
  await act(() => act_.result.current.refresh(22));
  expect(qc.getQueryData(keys.organization(21))).toBeUndefined();
  expect(qc.getQueryData(["activities", "one", 22])).toBeUndefined();
  renderHook(() => useOrganization(21), { wrapper });
  await new Promise((r) => setTimeout(r, 20));
  expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
    "DELETE /api/organizations/21",
    "DELETE /api/activities/22",
  ]);
});

// Pipeline ------------------------------------------------------------------
const deal = (id: number) => ({ id, name: `Deal ${id}` }) as Deal;
const range = (from: number, n: number) => Array.from({ length: n }, (_, i) => deal(from + i));

function board(newDeals: Deal[], count: number): PipelineBoard {
  const zero = { count: 0, value_cents: 0, expected_cents: 0 };
  return {
    columns: [
      { stage: "new", deals: newDeals, count, value_cents: 0, expected_cents: 0 },
      { stage: "won", deals: [], ...zero },
    ],
    board: zero,
    filtered: false,
    late_count: 0,
  };
}

test("the board loads the first cards of each column", async () => {
  const calls = stubApi(() => board(range(1, 3), 3));
  const { wrapper } = setup();
  const { result } = renderHook(() => usePipeline({ q: "x" }), { wrapper });
  await waitFor(() => expect(result.current.data).toBeDefined());
  expect(result.current.data!.columns[0].deals.map((d) => d.id)).toEqual([1, 2, 3]);
  expect(calls.map((c) => c.url)).toEqual(["/api/pipeline?q=x"]);
});

test("a refetch reloads as many cards as the board already showed", async () => {
  const calls = stubApi(({ url }) => {
    if (url.startsWith("/api/pipeline/new")) {
      // One card repeats a card already loaded; it is shown once.
      return { deals: [deal(FIRST_CARDS), ...range(FIRST_CARDS + 1, 20)] };
    }
    return board(range(1, FIRST_CARDS), 500);
  });
  const { qc, wrapper } = setup();
  qc.setQueryData(keys.pipeline({}), board(range(1, FIRST_CARDS + 20), 500));
  const { result } = renderHook(() => usePipeline({}), { wrapper });
  await waitFor(() => expect(result.current.isFetching).toBe(false));
  const ids = result.current.data!.columns[0].deals.map((d) => d.id);
  expect(ids).toEqual(range(1, FIRST_CARDS + 20).map((d) => d.id));
  expect(calls.map((c) => c.url)).toEqual([
    "/api/pipeline",
    `/api/pipeline/new?offset=${FIRST_CARDS}&limit=20`,
  ]);
});

test("loading more cards stops when the column has no more", async () => {
  const calls = stubApi(({ url }) =>
    url.startsWith("/api/pipeline/new") ? { deals: [] } : board(range(1, FIRST_CARDS), 2000),
  );
  const { qc, wrapper } = setup();
  qc.setQueryData(keys.pipeline({}), board(range(1, FIRST_CARDS + 450), 2000));
  const { result } = renderHook(() => usePipeline({}), { wrapper });
  await waitFor(() => expect(result.current.isFetching).toBe(false));
  expect(result.current.data!.columns[0].deals).toHaveLength(FIRST_CARDS);
  expect(calls.map((c) => c.url)).toEqual([
    "/api/pipeline",
    `/api/pipeline/new?offset=${FIRST_CARDS}&limit=200`,
  ]);
});
