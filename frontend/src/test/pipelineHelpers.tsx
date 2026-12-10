/** Test helpers for the pipeline: deals and boards to show, a fake API, and the page in its providers. */
import { QueryClient } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { vi } from "vitest";
import { Providers } from "../App";
import type { Deal, PipelineBoard, PipelineColumn } from "../api/types";
import { STAGES, type Stage } from "../lib/stages";
import Pipeline from "../pages/Pipeline";
import { useUI } from "../ui";

export function makeDeal(id: number, overrides: Partial<Deal> = {}): Deal {
  const stage = overrides.stage ?? "new";
  const probability =
    overrides.probability ?? STAGES.find((x) => x.key === stage)!.defaultProbability;
  const value = overrides.value_cents ?? 100_000;
  return {
    id,
    name: `Deal ${id}`,
    organization_id: null,
    organization_name: null,
    main_contact_id: null,
    contact_name: null,
    stage,
    value_cents: value,
    probability,
    close_date: null,
    position: 0,
    furthest_stage: stage,
    expected_revenue_cents: Math.round((value * probability) / 100),
    is_late: false,
    ...overrides,
  };
}

/**
 * A board from the cards in each column. Positions follow the order given; a column's
 * count may be raised (`counts`) to stand for cards "Show more" hasn't loaded.
 */
export function makeBoard(
  cards: Partial<Record<Stage, Deal[]>>,
  opts: { counts?: Partial<Record<Stage, number>>; filtered?: boolean; late_count?: number } = {},
): PipelineBoard {
  const columns: PipelineColumn[] = STAGES.map(({ key }) => {
    const deals = (cards[key] ?? []).map((d, i) => ({ ...d, stage: key, position: i }));
    return {
      stage: key,
      deals,
      count: opts.counts?.[key] ?? deals.length,
      value_cents: deals.reduce((t, d) => t + d.value_cents, 0),
      expected_cents: deals.reduce((t, d) => t + d.expected_revenue_cents, 0),
    };
  });
  const open = columns.filter((c) => STAGES.find((x) => x.key === c.stage)!.open);
  return {
    columns,
    board: {
      count: open.reduce((t, c) => t + c.count, 0),
      value_cents: open.reduce((t, c) => t + c.value_cents, 0),
      expected_cents: open.reduce((t, c) => t + c.expected_cents, 0),
    },
    filtered: opts.filtered ?? false,
    late_count: opts.late_count ?? 0,
  };
}

export interface ApiCall {
  method: string;
  path: string;
  params: Record<string, string>;
  body: unknown;
}

/** An error reply from the fake API: the status, with `detail` as FastAPI sends it. */
export class ApiFailure {
  constructor(
    public status: number,
    public detail: string,
  ) {}
}

/**
 * Replaces fetch with `handler`, which answers with a body (sent with 200), an `ApiFailure`,
 * or a `Response` sent as it is. Every request is recorded in the returned list.
 */
export function fakeApi(handler: (call: ApiCall) => unknown): ApiCall[] {
  const calls: ApiCall[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const u = new URL(url, "http://localhost");
      const call: ApiCall = {
        method: init?.method ?? "GET",
        path: u.pathname.replace(/^\/api/, ""),
        params: Object.fromEntries(u.searchParams),
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      };
      calls.push(call);
      const reply = await handler(call);
      if (reply instanceof Response) return reply;
      if (reply instanceof ApiFailure)
        return new Response(JSON.stringify({ detail: reply.detail }), { status: reply.status });
      return new Response(JSON.stringify(reply), { status: 200 });
    }),
  );
  return calls;
}

function Where() {
  const loc = useLocation();
  return <div data-testid="location">{loc.pathname + loc.search}</div>;
}

function FormProbe() {
  const ui = useUI();
  return <div data-testid="open-form">{ui.form ? JSON.stringify(ui.form) : ""}</div>;
}

/** The pipeline page at `url`, with a deal page to navigate to and probes for the URL and open form. */
export function renderPipeline(url = "/pipeline") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: 0 } },
  });
  const view = render(
    <MemoryRouter initialEntries={[url]}>
      <Providers client={client}>
        <Routes>
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="/deals/:id" element={<h1>Deal page</h1>} />
        </Routes>
        <Where />
        <FormProbe />
      </Providers>
    </MemoryRouter>,
  );
  return { ...view, client };
}

export interface PipelineServer {
  calls: ApiCall[];
  /** Every card in each column, in order (the server's data). */
  cards: Record<Stage, Deal[]>;
  /** Answers a request in place of the fake server when it returns anything but undefined. */
  intercept: (call: ApiCall) => unknown;
}

/**
 * A fake pipeline API over `cards`: the board shows the first `pageSize` cards of each column,
 * `/pipeline/{stage}` pages through the rest, and a move reorders the cards as BR-8 does.
 */
export function pipelineServer(
  cards: Partial<Record<Stage, Deal[]>>,
  { pageSize = 50, filtered = false }: { pageSize?: number; filtered?: boolean } = {},
): PipelineServer {
  const server: PipelineServer = {
    calls: [],
    cards: Object.fromEntries(STAGES.map(({ key }) => [key, [...(cards[key] ?? [])]])) as Record<
      Stage,
      Deal[]
    >,
    intercept: () => undefined,
  };
  const full = () => makeBoard(server.cards, { filtered });
  server.calls = fakeApi((call) => {
    const override = server.intercept(call);
    if (override !== undefined) return override;
    if (call.path === "/pipeline") {
      const b = full();
      return { ...b, columns: b.columns.map((c) => ({ ...c, deals: c.deals.slice(0, pageSize) })) };
    }
    const more = /^\/pipeline\/(\w+)$/.exec(call.path);
    if (more) {
      const col = full().columns.find((c) => c.stage === more[1])!;
      const offset = Number(call.params.offset);
      return { deals: col.deals.slice(offset, offset + Number(call.params.limit)) };
    }
    const move = /^\/deals\/(\d+)\/move$/.exec(call.path);
    if (move) {
      const { stage, index } = call.body as { stage: Stage; index: number };
      const id = Number(move[1]);
      const from = STAGES.find(({ key }) => server.cards[key].some((d) => d.id === id))!.key;
      const old = server.cards[from].find((d) => d.id === id)!;
      server.cards[from] = server.cards[from].filter((d) => d.id !== id);
      const probability = STAGES.find(({ key }) => key === stage)!.defaultProbability;
      const moved =
        from === stage
          ? old
          : {
              ...old,
              stage,
              probability,
              expected_revenue_cents: Math.round((old.value_cents * probability) / 100),
            };
      server.cards[stage].splice(index, 0, moved);
      const b = full();
      const totals = (st: Stage) => {
        const { count, value_cents, expected_cents } = b.columns.find((c) => c.stage === st)!;
        return { count, value_cents, expected_cents };
      };
      return {
        deal: b.columns.flatMap((c) => c.deals).find((d) => d.id === id),
        columns: { [from]: totals(from), [stage]: totals(stage) },
        board: b.board,
      };
    }
    return {};
  });
  return server;
}

function rect(x: number, y: number, width: number, height: number): DOMRect {
  return {
    x,
    y,
    left: x,
    top: y,
    width,
    height,
    right: x + width,
    bottom: y + height,
    toJSON: () => ({}),
  };
}

/**
 * jsdom has no layout, so drags can't find what is under the pointer. This lays the board out:
 * column i spans x = 200i to 200i + 180, its cards start at y = 100, and card j takes
 * y = 100 + 60j to 150 + 60j. Returns a function that puts jsdom back as it was.
 */
export function fakeBoardLayout(): () => void {
  const original = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const col = this.closest<HTMLElement>("[data-testid^='column-']");
    if (!col) return original.call(this);
    const x = STAGES.findIndex(({ key }) => col.dataset.testid === `column-${key}`) * 200;
    if (this === col) return rect(x, 0, 180, 1000);
    if (this.hasAttribute("data-cards")) return rect(x, 100, 180, 900);
    if (this.hasAttribute("data-deal-id")) {
      const j = [...this.parentElement!.querySelectorAll(":scope > [data-deal-id]")].indexOf(this);
      return rect(x, 100 + j * 60, 180, 50);
    }
    return original.call(this);
  };
  return () => {
    Element.prototype.getBoundingClientRect = original;
  };
}
