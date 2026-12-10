import { screen, waitFor, within } from "@testing-library/react";
import { makeContact, mockApi, paged, renderApp, type ApiCall } from "../test/pageHelpers";

const ann = makeContact({ id: 1, name: "Ann Lee" });
const bo = makeContact({
  id: 2,
  name: "Bo Chen",
  organization_id: null,
  organization_name: null,
  job_title: null,
  email: null,
  phone: null,
  status: "customer",
});

function serve() {
  return mockApi({
    "GET /contacts": paged([ann, bo]),
    "GET /contacts/status-counts": { all: 2, lead: 1, qualified: 0, customer: 1 },
    "GET /contacts/1": ann,
    "GET /contacts/1/activities": paged([]),
    "GET /deals": paged([]),
    "GET /contacts/2/delete-impact": { name: "Bo Chen", deals: 0, activities: 0 },
  });
}

const lastList = (calls: ApiCall[]) => calls.filter((c) => c.path === "/contacts").at(-1)!.params;

test("lists contacts with a count per status", async () => {
  serve();
  const { user } = renderApp("/contacts");
  const table = await screen.findByRole("region", { name: "Contacts" });
  const ann = await within(table).findByRole("row", { name: "Ann Lee" });
  expect(ann).toHaveTextContent("Brightline Logistics");
  expect(ann).toHaveTextContent("ann@example.com");
  expect(ann).toHaveTextContent("555-0100");
  expect(within(table).getByRole("row", { name: "Bo Chen" })).toHaveTextContent("Customer");
  const chips = screen.getByRole("group", { name: "Filter by status" });
  expect(await within(chips).findByRole("button", { name: "Leads1" })).toBeInTheDocument();
  expect(within(chips).getByRole("button", { name: "All2" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await user.keyboard("f");
  expect(screen.getByRole("searchbox", { name: "Search contacts" })).toHaveFocus();
});

test("filters by status and searches", async () => {
  const calls = serve();
  const { user } = renderApp("/contacts");
  await screen.findByRole("row", { name: "Ann Lee" });
  await user.click(screen.getByRole("button", { name: /^Customers/ }));
  await waitFor(() => expect(lastList(calls).status).toBe("customer"));
  await user.click(screen.getByRole("button", { name: /^All/ }));
  await waitFor(() => expect(lastList(calls).status).toBeUndefined());

  await user.type(screen.getByRole("searchbox", { name: "Search contacts" }), "ann");
  await waitFor(() => expect(lastList(calls).q).toBe("ann"));

  await user.click(screen.getByRole("button", { name: /^Job title/ }));
  await waitFor(() => expect(lastList(calls)).toMatchObject({ sort: "job_title", dir: "asc" }));
});

test("adds, opens, edits and deletes contacts", async () => {
  serve();
  const { user } = renderApp("/contacts");
  await user.click(screen.getByRole("button", { name: "Add contact" }));
  expect(await screen.findByRole("dialog", { name: "New contact" })).toBeInTheDocument();
  await user.keyboard("{Escape}");

  await user.click(await screen.findByRole("button", { name: "Edit Bo Chen" }));
  expect(await screen.findByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
  await user.keyboard("{Escape}");

  await user.click(screen.getByRole("button", { name: "More actions for Bo Chen" }));
  await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
  expect(await screen.findByRole("dialog", { name: "Delete Bo Chen?" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Cancel" }));

  await user.click(screen.getByRole("row", { name: "Ann Lee" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Ann Lee" })).toBeInTheDocument();
});
