/** Shared helpers for page tests: a fake API behind `fetch`, sample records, and an app renderer. */
import { QueryClient } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, vi } from "vitest";
import type { Activity, Contact, Dashboard, Deal, Organization, Paged } from "../api/types";
import { AppRoutes, Providers } from "../App";

export interface ApiCall {
  method: string;
  path: string;
  params: Record<string, string>;
  body: unknown;
}

type Handler = unknown | ((call: ApiCall) => unknown);

/**
 * Serves `routes` (keyed "METHOD /path", without /api or the query string) from a stubbed `fetch`.
 * A handler may be a value, a function of the call, or a Response. Unknown routes answer 404.
 * Returns the list of calls made, in order.
 */
export function mockApi(routes: Record<string, Handler>): ApiCall[] {
  const calls: ApiCall[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, "http://localhost");
      const call: ApiCall = {
        method: init?.method ?? "GET",
        path: url.pathname.replace(/^\/api/, ""),
        params: Object.fromEntries(url.searchParams),
        body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      };
      calls.push(call);
      const key = `${call.method} ${call.path}`;
      if (!(key in routes)) {
        return new Response(JSON.stringify({ detail: "Not found" }), { status: 404 });
      }
      const h = routes[key];
      const out = typeof h === "function" ? await h(call) : h;
      if (out instanceof Response) return out;
      return new Response(JSON.stringify(out ?? null), { status: 200 });
    }),
  );
  return calls;
}

// jsdom lacks this; sonner's toasts call it when pressed (e.g. on an Undo action).
if (!Element.prototype.setPointerCapture) Element.prototype.setPointerCapture = () => {};

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Renders the whole app (shell, routes and dialogs) at `path`. */
export function renderApp(path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  const user = userEvent.setup();
  const utils = render(
    <MemoryRouter initialEntries={[path]}>
      <Providers client={client}>
        <AppRoutes />
      </Providers>
    </MemoryRouter>,
  );
  return { user, client, ...utils };
}

/** Renders one component inside the app's providers and a router. */
export function renderWithProviders(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: 0 } },
  });
  const user = userEvent.setup();
  const utils = render(
    <MemoryRouter>
      <Providers client={client}>{ui}</Providers>
    </MemoryRouter>,
  );
  return { user, client, ...utils };
}

export function paged<T>(items: T[], total = items.length): Paged<T> {
  return { items, total, page: 1, page_size: 25 };
}

export function makeOrganization(o: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: "Brightline Logistics",
    website: "https://brightline.example",
    industry: "Logistics",
    notes: null,
    contact_count: 0,
    deal_count: 0,
    open_deal_count: 0,
    open_value_cents: 0,
    created_at: "2026-01-01T09:00:00",
    updated_at: "2026-01-01T09:00:00",
    ...o,
  };
}

export function makeContact(c: Partial<Contact> = {}): Contact {
  return {
    id: 1,
    name: "Ann Lee",
    email: "ann@example.com",
    phone: "555-0100",
    job_title: "Buyer",
    organization_id: 1,
    organization_name: "Brightline Logistics",
    status: "lead",
    ...c,
  };
}

export function makeDeal(d: Partial<Deal> = {}): Deal {
  return {
    id: 1,
    name: "Acme renewal",
    organization_id: 1,
    organization_name: "Brightline Logistics",
    main_contact_id: 1,
    contact_name: "Ann Lee",
    stage: "proposal",
    value_cents: 1_000_000,
    probability: 50,
    close_date: "2026-12-20",
    position: 0,
    furthest_stage: "proposal",
    expected_revenue_cents: 500_000,
    is_late: false,
    ...d,
  };
}

export function makeActivity(a: Partial<Activity> = {}): Activity {
  return {
    id: 1,
    type: "note",
    description: "Sent the proposal",
    occurred_at: "2026-12-05T09:00:00",
    contact_id: 1,
    contact_name: "Ann Lee",
    deal_id: 1,
    deal_name: "Acme renewal",
    deal_stage: "proposal",
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    follow_up_status: null,
    ...a,
  };
}

const MONTHS = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`);

export function makeDashboard(d: Partial<Dashboard> = {}): Dashboard {
  return {
    today: "2026-12-08",
    kpis: {
      revenue_won_this_month_cents: 2_500_000,
      revenue_won_last_month_cents: 1_000_000,
      deals_won_this_month: 3,
      deals_won_last_month: 2,
      open_pipeline_cents: 12_000_000,
      open_deal_count: 7,
      expected_revenue_cents: 4_000_000,
      negotiation_value_cents: 23_900_000,
      overdue_follow_ups: 1,
    },
    revenue_by_month: MONTHS.map((month, i) => ({ month, value_cents: i * 100_000, count: i })),
    closed_by_month: MONTHS.map((month, i) => ({
      month,
      won_count: i % 3,
      won_value_cents: 0,
      lost_count: i % 2,
      lost_value_cents: 0,
    })),
    funnel: [
      { stage: "new", count: 10, value_cents: 1_000_000 },
      { stage: "qualified", count: 8, value_cents: 800_000 },
      { stage: "proposal", count: 6, value_cents: 500_000 },
      { stage: "negotiation", count: 4, value_cents: 400_000 },
      { stage: "won", count: 1, value_cents: 300_000 },
    ],
    open_by_stage: (["new", "qualified", "proposal", "negotiation"] as const).map((stage) => ({
      stage,
      count: 1,
      value_cents: 100_000,
      expected_cents: 10_000,
    })),
    follow_ups: {
      overdue: { count: 0, items: [] },
      today: { count: 0, items: [] },
      upcoming: { count: 0, items: [] },
    },
    recent_activity: [],
    ...d,
  };
}
