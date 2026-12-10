import { screen, waitFor, within } from "@testing-library/react";
import { makeDeal, mockApi, paged, renderApp, type ApiCall } from "../test/pageHelpers";

const acme = makeDeal({ id: 1, name: "Acme renewal", is_late: true });
const solo = makeDeal({
  id: 2,
  name: "Solo deal",
  organization_id: null,
  organization_name: null,
  main_contact_id: null,
  contact_name: null,
  close_date: null,
});

const lastList = (calls: ApiCall[]) => calls.filter((c) => c.path === "/deals").at(-1)!.params;

test("lists deals with their figures, filters by stage and searches", async () => {
  const calls = mockApi({ "GET /deals": paged([acme, solo]) });
  const { user } = renderApp("/deals");
  const table = await screen.findByRole("region", { name: "Deals" });
  const row = await within(table).findByRole("row", { name: "Acme renewal" });
  expect(row).toHaveTextContent("Brightline Logistics");
  expect(row).toHaveTextContent("Ann Lee");
  expect(row).toHaveTextContent("Proposal");
  expect(row).toHaveTextContent("$10,000");
  expect(row).toHaveTextContent("50%");
  expect(row).toHaveTextContent("$5,000");
  expect(row).toHaveTextContent("Late");
  expect(screen.getByText("2 deals")).toBeInTheDocument();

  await user.keyboard("f");
  const search = screen.getByRole("searchbox", { name: "Search deals" });
  expect(search).toHaveFocus();
  await user.type(search, "acme");
  await waitFor(() => expect(lastList(calls).q).toBe("acme"));

  const stage = screen.getByRole("combobox", { name: "Stage" });
  await user.selectOptions(stage, "late");
  await waitFor(() => expect(lastList(calls).stage).toBe("late"));
  await user.selectOptions(stage, "");
  await waitFor(() => expect(lastList(calls).stage).toBeUndefined());

  await user.click(screen.getByRole("button", { name: /^Close date/ }));
  await waitFor(() => expect(lastList(calls)).toMatchObject({ sort: "close_date", dir: "asc" }));
});

test("counts one deal in the singular", async () => {
  mockApi({ "GET /deals": paged([solo]) });
  renderApp("/deals");
  expect(await screen.findByText("1 deal")).toBeInTheDocument();
});

test("adds, opens, edits and deletes deals", async () => {
  mockApi({
    "GET /deals": paged([acme, solo]),
    "GET /deals/2": solo,
    "GET /deals/2/activities": paged([]),
    "GET /deals/2/delete-impact": { name: "Solo deal", activities: 0 },
  });
  const { user } = renderApp("/deals");
  await user.click(screen.getByRole("button", { name: "Add deal" }));
  expect(await screen.findByRole("dialog", { name: "New deal" })).toBeInTheDocument();
  await user.keyboard("{Escape}");

  await user.click(await screen.findByRole("button", { name: "Edit Solo deal" }));
  expect(await screen.findByRole("dialog", { name: "Edit deal" })).toBeInTheDocument();
  await user.keyboard("{Escape}");

  await user.click(screen.getByRole("button", { name: "More actions for Solo deal" }));
  await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
  expect(await screen.findByRole("dialog", { name: "Delete Solo deal?" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Cancel" }));

  await user.click(screen.getByRole("row", { name: "Solo deal" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Solo deal" })).toBeInTheDocument();
});
