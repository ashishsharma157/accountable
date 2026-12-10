/** Test helpers: a fake backend behind `fetch`, and rendering inside the app's providers. */
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { vi } from "vitest";
import { Providers } from "../App";

export interface ApiCall {
  method: string;
  url: string;
  body?: unknown;
}

/** What the fake backend answers: a JSON body (status 200) or a full Response, or a promise of one. */
export type Reply = unknown;
export type Route = (call: ApiCall) => Reply;

/** Stubs `fetch` with `route` and records every request made. Undo with `vi.unstubAllGlobals()`. */
export function stubApi(route: Route = () => ({})) {
  const calls: ApiCall[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const call: ApiCall = {
        method: init?.method ?? "GET",
        url,
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      };
      calls.push(call);
      const reply = await route(call);
      if (reply instanceof Response) return reply;
      return new Response(JSON.stringify(reply ?? {}), { status: 200 });
    }),
  );
  return calls;
}

export function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), { status });
}

export function paged<T>(items: T[]) {
  return { items, total: items.length, page: 1, page_size: 25 };
}

/** Shows the current path and query, so tests can see where navigation went. */
export function LocationProbe() {
  const loc = useLocation();
  return <output data-testid="location">{loc.pathname + loc.search}</output>;
}

export function renderInApp(ui: ReactNode, { path = "/" }: { path?: string } = {}) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Providers>
        {ui}
        <LocationProbe />
      </Providers>
    </MemoryRouter>,
  );
}
