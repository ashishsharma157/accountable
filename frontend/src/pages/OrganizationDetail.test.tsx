import { screen, waitFor, within } from "@testing-library/react";
import {
  makeContact,
  makeDeal,
  makeOrganization,
  mockApi,
  paged,
  renderApp,
} from "../test/pageHelpers";

const bright = makeOrganization({
  id: 1,
  name: "Brightline Logistics",
  notes: "Prefers email.",
  contact_count: 1,
  deal_count: 1,
  open_deal_count: 1,
  open_value_cents: 1_000_000,
});

test("shows the organization's details, contacts and deals", async () => {
  const calls = mockApi({
    "GET /organizations/1": bright,
    "GET /contacts": paged([makeContact({ id: 4, name: "Ann Lee", status: "qualified" })]),
    "GET /deals": paged([makeDeal({ id: 6, name: "Acme renewal" })]),
  });
  renderApp("/organizations/1");
  expect(
    await screen.findByRole("heading", { level: 1, name: "Brightline Logistics" }),
  ).toBeInTheDocument();
  const details = screen.getByRole("region", { name: "Details" });
  expect(within(details).getByText("Logistics")).toBeInTheDocument();
  const site = within(details).getByRole("link", { name: "brightline.example" });
  expect(site).toHaveAttribute("href", "https://brightline.example");
  expect(site).toHaveAttribute("target", "_blank");
  expect(details).toHaveTextContent("$10,000 USD");
  expect(within(details).getByText("Prefers email.")).toBeInTheDocument();

  const contacts = screen.getByRole("region", { name: "Contacts" });
  const ann = await within(contacts).findByRole("link", { name: "Ann Lee" });
  expect(ann).toHaveAttribute("href", "/contacts/4");
  expect(within(contacts).getByText("Qualified")).toBeInTheDocument();
  expect(within(contacts).getByText("ann@example.com")).toBeInTheDocument();

  const deals = screen.getByRole("region", { name: "Deals" });
  expect(await within(deals).findByRole("link", { name: "Acme renewal" })).toHaveAttribute(
    "href",
    "/deals/6",
  );
  expect(calls.find((c) => c.path === "/deals")!.params.organization_id).toBe("1");
});

test("says what is not set, and has no contacts or deals yet", async () => {
  mockApi({
    "GET /organizations/2": makeOrganization({
      id: 2,
      name: "Plain Co",
      website: null,
      industry: null,
    }),
    "GET /contacts": paged([]),
    "GET /deals": paged([]),
  });
  renderApp("/organizations/2");
  const details = await screen.findByRole("region", { name: "Details" });
  expect(within(details).getAllByText("Not set")).toHaveLength(2);
  expect(await screen.findByText("No contacts yet.")).toBeInTheDocument();
  expect(screen.getByText("No deals yet.")).toBeInTheDocument();
});

test("a missing organization is not found", async () => {
  mockApi({});
  renderApp("/organizations/99");
  expect(
    await screen.findByText("This organization doesn't exist, or it was deleted."),
  ).toBeInTheDocument();
});

test("edits and adds contacts and deals from the buttons and shortcut", async () => {
  mockApi({
    "GET /organizations/1": bright,
    "GET /contacts": paged([]),
    "GET /deals": paged([]),
  });
  const { user } = renderApp("/organizations/1");
  await screen.findByRole("heading", { level: 1, name: "Brightline Logistics" });
  const opens = async (name: string) => {
    expect(await screen.findByRole("dialog", { name })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  };
  await user.click(screen.getByRole("button", { name: "Edit" }));
  await opens("Edit organization");
  await user.click(screen.getByRole("button", { name: "Add contact" }));
  await opens("New contact");
  await user.click(screen.getByRole("button", { name: "Add deal" }));
  await opens("New deal");
  await user.keyboard("e");
  await opens("Edit organization");
});

test("deleting the organization goes back to the organizations list", async () => {
  mockApi({
    "GET /organizations/5": makeOrganization({ id: 5, name: "Gone Co" }),
    "GET /contacts": paged([]),
    "GET /deals": paged([]),
    "GET /organizations/5/delete-impact": { name: "Gone Co", contacts: 0, deals: 0 },
    "DELETE /organizations/5": () => new Response(null, { status: 204 }),
    "GET /organizations": paged([]),
  });
  const { user } = renderApp("/organizations/5");
  await user.click(await screen.findByRole("button", { name: "Delete Gone Co" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete Gone Co?" });
  const confirm = within(dialog).getByRole("button", { name: "Delete" });
  await waitFor(() => expect(confirm).toBeEnabled());
  await user.click(confirm);
  expect(
    await screen.findByRole("heading", { level: 1, name: "Organizations" }),
  ).toBeInTheDocument();
});
