import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { ConfirmDelete } from "./ConfirmDelete";

test("Cancel is focused first and the wording uses the counts", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ name: "Brightline Logistics", contacts: 4, deals: 3 }), { status: 200 })),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ConfirmDelete kind="organization" id={1} name="Brightline Logistics" onClose={() => {}} />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("Its 4 contacts and 3 deals will be kept, with no organization.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  expect(screen.getByRole("dialog", { name: "Delete Brightline Logistics?" })).toBeInTheDocument();
  vi.unstubAllGlobals();
});
