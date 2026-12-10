import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { jsonResponse, renderInApp, stubApi, type Route } from "../../test/appHelpers";
import { useUI, type DeleteRequest } from "../../ui";
import { ConfirmDelete, ConfirmDeleteHost } from "./ConfirmDelete";

afterEach(() => vi.unstubAllGlobals());

test("Cancel is focused first and the wording uses the counts", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(JSON.stringify({ name: "Brightline Logistics", contacts: 4, deals: 3 }), {
          status: 200,
        }),
    ),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ConfirmDelete kind="organization" id={1} name="Brightline Logistics" onClose={() => {}} />
    </QueryClientProvider>,
  );
  expect(
    await screen.findByText("Its 4 contacts and 3 deals will be kept, with no organization."),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  expect(screen.getByRole("dialog", { name: "Delete Brightline Logistics?" })).toBeInTheDocument();
  vi.unstubAllGlobals();
});

function AskToDelete({ request }: { request: DeleteRequest }) {
  const ui = useUI();
  return (
    <button type="button" onClick={() => ui.confirmDelete(request)}>
      Delete it
    </button>
  );
}

async function askToDelete(request: DeleteRequest, route: Route) {
  const calls = stubApi(route);
  renderInApp(
    <>
      <AskToDelete request={request} />
      <ConfirmDeleteHost />
    </>,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Delete it" }));
  return { calls, user };
}

test("a deal is deleted once its links are known", async () => {
  const onDeleted = vi.fn();
  let answer = () => {};
  const impact = new Promise((resolve) => {
    answer = () => resolve({ name: "Big deal", activities: 2 });
  });
  const { calls, user } = await askToDelete(
    { kind: "deal", id: 4, name: "Big deal", onDeleted },
    ({ method }) => (method === "GET" ? impact : {}),
  );
  const dialog = screen.getByRole("dialog", { name: "Delete Big deal?" });
  expect(dialog).toHaveTextContent("Checking linked records…");
  expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
  answer();
  expect(await screen.findByText(/Its 2 activities will be kept/)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Deal deleted")).toBeInTheDocument();
  expect(onDeleted).toHaveBeenCalled();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
    "GET /api/deals/4/delete-impact",
    "DELETE /api/deals/4",
  ]);
});

test("an activity needs no lookup, and Cancel keeps it", async () => {
  const { calls, user } = await askToDelete(
    { kind: "activity", id: 8, name: "Called Ann" },
    () => ({}),
  );
  expect(screen.getByRole("dialog", { name: "Delete this activity?" })).toHaveTextContent(
    "“Called Ann” will be removed from every timeline.",
  );
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(calls).toEqual([]);
});

test("Esc closes the confirmation", async () => {
  const { user } = await askToDelete({ kind: "activity", id: 8, name: "Called Ann" }, () => ({}));
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test.each([
  ["the server's reason", jsonResponse({}, 500), "Something went wrong on the server. Try again."],
  [
    "a general message",
    new Response("<html>", { status: 200 }),
    "That couldn't be deleted. Try again.",
  ],
])("a failed delete shows %s and stays open", async (_what, reply, message) => {
  const { user } = await askToDelete({ kind: "activity", id: 9, name: "Note" }, () => reply);
  await user.click(screen.getByRole("button", { name: "Delete" }));
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});
