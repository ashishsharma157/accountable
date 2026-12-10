import { screen, waitFor, within } from "@testing-library/react";
import {
  makeActivity,
  makeContact,
  makeDeal,
  mockApi,
  paged,
  renderApp,
} from "../test/pageHelpers";

const ann = makeContact({ id: 1, name: "Ann Lee" });

test("shows the contact's details, deals and timeline", async () => {
  const calls = mockApi({
    "GET /contacts/1": ann,
    "GET /deals": paged([makeDeal({ id: 3, name: "Acme renewal", is_late: true })]),
    "GET /contacts/1/activities": paged([makeActivity({ description: "Intro call" })]),
  });
  renderApp("/contacts/1");
  expect(await screen.findByRole("heading", { level: 1, name: "Ann Lee" })).toBeInTheDocument();
  const details = screen.getByRole("region", { name: "Details" });
  expect(within(details).getByText("Lead")).toBeInTheDocument();
  expect(within(details).getByRole("link", { name: "Brightline Logistics" })).toHaveAttribute(
    "href",
    "/organizations/1",
  );
  expect(within(details).getByText("Buyer")).toBeInTheDocument();
  expect(within(details).getByRole("link", { name: "ann@example.com" })).toHaveAttribute(
    "href",
    "mailto:ann@example.com",
  );
  expect(within(details).getByText("555-0100")).toBeInTheDocument();

  const deals = screen.getByRole("region", { name: "Deals" });
  const deal = await within(deals).findByRole("link", { name: "Acme renewal" });
  expect(deal).toHaveAttribute("href", "/deals/3");
  expect(within(deals).getByText("Late")).toBeInTheDocument();
  expect(within(deals).getByText("1")).toBeInTheDocument();
  expect(calls.find((c) => c.path === "/deals")!.params.contact_id).toBe("1");

  const timeline = await screen.findByRole("list", { name: "Timeline for Ann Lee" });
  expect(within(timeline).getByText("Intro call")).toBeInTheDocument();
});

test("says what is not set, and has no deals or activity yet", async () => {
  mockApi({
    "GET /contacts/2": makeContact({
      id: 2,
      name: "Bo Chen",
      organization_id: null,
      organization_name: null,
      job_title: null,
      email: null,
      phone: null,
    }),
    "GET /deals": paged([]),
    "GET /contacts/2/activities": paged([]),
  });
  renderApp("/contacts/2");
  const details = await screen.findByRole("region", { name: "Details" });
  expect(within(details).getByText("No organization")).toBeInTheDocument();
  expect(within(details).getAllByText("Not set")).toHaveLength(3);
  expect(await screen.findByText("No deals with this contact yet.")).toBeInTheDocument();
  expect(
    await screen.findByText("Nothing logged yet. Log a call, email or note."),
  ).toBeInTheDocument();
});

test("a missing contact is not found", async () => {
  mockApi({});
  renderApp("/contacts/99");
  expect(
    await screen.findByText("This contact doesn't exist, or it was deleted."),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute("href", "/");
});

test("edits, logs activity and adds deals from the buttons and shortcuts", async () => {
  mockApi({
    "GET /contacts/1": ann,
    "GET /deals": paged([]),
    "GET /contacts/1/activities": paged([]),
  });
  const { user } = renderApp("/contacts/1");
  await screen.findByRole("heading", { level: 1, name: "Ann Lee" });

  const opens = async (name: string) => {
    expect(await screen.findByRole("dialog", { name })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  };
  await user.click(screen.getByRole("button", { name: "Edit" }));
  await opens("Edit contact");
  await user.click(screen.getByRole("button", { name: "Log activity" }));
  await opens("Log activity");
  await user.click(screen.getByRole("button", { name: "Add deal" }));
  await opens("New deal");
  await user.keyboard("e");
  await opens("Edit contact");
  await user.keyboard("l");
  await opens("Log activity");
});

test("deleting the contact goes back to the contacts list", async () => {
  const calls = mockApi({
    "GET /contacts/5": makeContact({ id: 5, name: "Cy Doe" }),
    "GET /deals": paged([]),
    "GET /contacts/5/activities": paged([]),
    "GET /contacts/5/delete-impact": { name: "Cy Doe", deals: 0, activities: 0 },
    "DELETE /contacts/5": () => new Response(null, { status: 204 }),
    "GET /contacts": paged([]),
    "GET /contacts/status-counts": { all: 0, lead: 0, qualified: 0, customer: 0 },
  });
  const { user } = renderApp("/contacts/5");
  await user.click(await screen.findByRole("button", { name: "Delete Cy Doe" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Cy Doe?" });
  const confirm = within(dialog).getByRole("button", { name: "Delete" });
  await waitFor(() => expect(confirm).toBeEnabled());
  await user.click(confirm);
  expect(await screen.findByRole("heading", { level: 1, name: "Contacts" })).toBeInTheDocument();
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/contacts/5")).toBe(true);
});
