import { screen, waitFor, within } from "@testing-library/react";
import { makeOrganization, mockApi, paged, renderApp } from "../test/pageHelpers";

const bright = makeOrganization({
  id: 1,
  name: "Brightline Logistics",
  contact_count: 4,
  open_deal_count: 2,
  open_value_cents: 1_250_000,
});
const plain = makeOrganization({ id: 2, name: "Plain Co", website: null, industry: null });

test("lists organizations with their counts, and searches", async () => {
  const calls = mockApi({ "GET /organizations": paged([bright, plain]) });
  const { user } = renderApp("/organizations");
  const table = await screen.findByRole("region", { name: "Organizations" });
  const row = await within(table).findByRole("row", { name: "Brightline Logistics" });
  expect(row).toHaveTextContent("Logistics");
  expect(row).toHaveTextContent("brightline.example");
  expect(row).toHaveTextContent("$12,500");
  expect(screen.getByText("2 organizations")).toBeInTheDocument();

  await user.keyboard("f");
  const search = screen.getByRole("searchbox", { name: "Search organizations" });
  expect(search).toHaveFocus();
  await user.type(search, "bri");
  await waitFor(() =>
    expect(calls.filter((c) => c.path === "/organizations").at(-1)!.params.q).toBe("bri"),
  );

  await user.click(screen.getByRole("button", { name: /^Open deals/ }));
  await waitFor(() =>
    expect(calls.filter((c) => c.path === "/organizations").at(-1)!.params).toMatchObject({
      sort: "open_deal_count",
      dir: "asc",
    }),
  );
});

test("counts one organization in the singular", async () => {
  mockApi({ "GET /organizations": paged([plain]) });
  renderApp("/organizations");
  expect(await screen.findByText("1 organization")).toBeInTheDocument();
});

test("adds, opens, edits and deletes organizations", async () => {
  mockApi({
    "GET /organizations": paged([bright, plain]),
    "GET /organizations/2": plain,
    "GET /organizations/2/delete-impact": { name: "Plain Co", contacts: 0, deals: 0 },
    "GET /contacts": paged([]),
    "GET /deals": paged([]),
  });
  const { user } = renderApp("/organizations");
  await user.click(screen.getByRole("button", { name: "Add organization" }));
  expect(await screen.findByRole("dialog", { name: "New organization" })).toBeInTheDocument();
  await user.keyboard("{Escape}");

  await user.click(await screen.findByRole("button", { name: "Edit Plain Co" }));
  expect(await screen.findByRole("dialog", { name: "Edit organization" })).toBeInTheDocument();
  await user.keyboard("{Escape}");

  await user.click(screen.getByRole("button", { name: "More actions for Plain Co" }));
  await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
  expect(await screen.findByRole("dialog", { name: "Delete Plain Co?" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Cancel" }));

  await user.click(screen.getByRole("row", { name: "Plain Co" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Plain Co" })).toBeInTheDocument();
});
