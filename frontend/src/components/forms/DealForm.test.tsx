import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { Providers } from "../../App";
import { DealForm } from "./DealForm";

function renderForm(fetchImpl: (url: string, init?: RequestInit) => unknown) {
  const calls: { url: string; body?: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      return new Response(JSON.stringify(fetchImpl(url, init)), { status: 200 });
    }),
  );
  render(
    <MemoryRouter>
      <Providers>
        <DealForm onClose={() => {}} />
      </Providers>
    </MemoryRouter>,
  );
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

test("changing the stage sets the probability to its default; a hand edit afterwards is kept", async () => {
  const calls = renderForm(() => ({ id: 1, name: "x" }));
  const user = userEvent.setup();
  const prob = await screen.findByLabelText("Probability of close");
  expect(prob).toHaveValue("10");
  await user.selectOptions(screen.getByLabelText(/^Stage/), "negotiation");
  expect(prob).toHaveValue("75");
  await user.clear(prob);
  await user.type(prob, "60");
  await user.type(screen.getByLabelText(/^Name/), "Big one");
  await user.type(screen.getByLabelText(/^Value/), "1000");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(calls.some((c) => c.url === "/api/deals")).toBe(true));
  const post = calls.find((c) => c.url === "/api/deals")!;
  expect(post.body).toMatchObject({
    name: "Big one",
    stage: "negotiation",
    probability: 60,
    value_cents: 100_000,
  });
});

test("choosing a contact on a deal with no organization fills in the organization", async () => {
  renderForm((url) =>
    url.startsWith("/api/contacts")
      ? {
          items: [
            {
              id: 9,
              name: "Ann Lee",
              organization_id: 4,
              organization_name: "Brightline Logistics",
              email: null,
              status: "lead",
            },
          ],
          total: 1,
          page: 1,
          page_size: 8,
        }
      : {},
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Main contact" }));
  await user.click(await screen.findByRole("option", { name: /Ann Lee/ }));
  expect(screen.getByRole("button", { name: "Organization" })).toHaveTextContent(
    "Brightline Logistics",
  );
  expect(screen.getByRole("button", { name: "Main contact" })).toHaveTextContent("Ann Lee");
});
