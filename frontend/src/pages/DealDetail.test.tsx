import { screen, waitFor, within } from "@testing-library/react";
import { makeActivity, makeDeal, mockApi, paged, renderApp } from "../test/pageHelpers";

const acme = makeDeal({ id: 1, name: "Acme renewal" });

test("shows the deal's stage, figures, details and timeline", async () => {
  mockApi({
    "GET /deals/1": acme,
    "GET /deals/1/activities": paged([makeActivity({ description: "Sent the quote" })]),
  });
  renderApp("/deals/1");
  expect(
    await screen.findByRole("heading", { level: 1, name: "Acme renewal" }),
  ).toBeInTheDocument();
  const stepper = screen.getByRole("list", { name: "Stage" });
  expect(within(stepper).getByRole("button", { name: "Proposal, current stage" })).toHaveAttribute(
    "aria-current",
    "step",
  );
  const figures = screen.getByRole("region", { name: "Stage and figures" });
  expect(figures).toHaveTextContent("$10,000USD");
  expect(figures).toHaveTextContent("50%");
  expect(figures).toHaveTextContent("$5,000USD");
  const details = screen.getByRole("region", { name: "Details" });
  expect(within(details).getByRole("link", { name: "Brightline Logistics" })).toHaveAttribute(
    "href",
    "/organizations/1",
  );
  expect(within(details).getByRole("link", { name: "Ann Lee" })).toHaveAttribute(
    "href",
    "/contacts/1",
  );
  const timeline = await screen.findByRole("list", { name: "Timeline for Acme renewal" });
  expect(within(timeline).getByText("Sent the quote")).toBeInTheDocument();
});

test("says when there is no organization or contact", async () => {
  mockApi({
    "GET /deals/2": makeDeal({
      id: 2,
      name: "Solo deal",
      organization_id: null,
      organization_name: null,
      main_contact_id: null,
      contact_name: null,
    }),
    "GET /deals/2/activities": paged([]),
  });
  renderApp("/deals/2");
  const details = await screen.findByRole("region", { name: "Details" });
  expect(within(details).getByText("No organization")).toBeInTheDocument();
  expect(within(details).getByText("No contact")).toBeInTheDocument();
});

test("a missing deal is not found", async () => {
  mockApi({});
  renderApp("/deals/99");
  expect(
    await screen.findByText("This deal doesn't exist, or it was deleted."),
  ).toBeInTheDocument();
});

test("the stepper moves the deal to another stage", async () => {
  const calls = mockApi({
    "GET /deals/1": acme,
    "GET /deals/1/activities": paged([]),
    "PATCH /deals/1": makeDeal({ id: 1, stage: "negotiation" }),
  });
  const { user } = renderApp("/deals/1");
  await user.click(await screen.findByRole("button", { name: "Move to Negotiation" }));
  expect(await screen.findByText("Moved to Negotiation")).toBeInTheDocument();
  expect(calls.find((c) => c.method === "PATCH")!.body).toEqual({ stage: "negotiation" });
});

test("a failed stage move says why", async () => {
  mockApi({
    "GET /deals/1": acme,
    "GET /deals/1/activities": paged([]),
    "PATCH /deals/1": () =>
      new Response(JSON.stringify({ detail: "That stage change isn't allowed." }), {
        status: 422,
      }),
  });
  const { user } = renderApp("/deals/1");
  await user.click(await screen.findByRole("button", { name: "Move to Won" }));
  expect(await screen.findByText("That stage change isn't allowed.")).toBeInTheDocument();
});

test("edits and logs activity from the buttons and shortcuts", async () => {
  mockApi({ "GET /deals/1": acme, "GET /deals/1/activities": paged([]) });
  const { user } = renderApp("/deals/1");
  await screen.findByRole("heading", { level: 1, name: "Acme renewal" });
  const opens = async (name: string) => {
    expect(await screen.findByRole("dialog", { name })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  };
  await user.click(screen.getByRole("button", { name: "Edit" }));
  await opens("Edit deal");
  await user.click(screen.getByRole("button", { name: "Log activity" }));
  await opens("Log activity");
  await user.keyboard("e");
  await opens("Edit deal");
  await user.keyboard("l");
  await opens("Log activity");
});

test("deleting the deal goes back to the deals list", async () => {
  mockApi({
    "GET /deals/5": makeDeal({ id: 5, name: "Gone deal" }),
    "GET /deals/5/activities": paged([]),
    "GET /deals/5/delete-impact": { name: "Gone deal", activities: 0 },
    "DELETE /deals/5": () => new Response(null, { status: 204 }),
    "GET /deals": paged([]),
  });
  const { user } = renderApp("/deals/5");
  await user.click(await screen.findByRole("button", { name: "Delete Gone deal" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Gone deal?" });
  const confirm = within(dialog).getByRole("button", { name: "Delete" });
  await waitFor(() => expect(confirm).toBeEnabled());
  await user.click(confirm);
  expect(await screen.findByRole("heading", { level: 1, name: "Deals" })).toBeInTheDocument();
});
