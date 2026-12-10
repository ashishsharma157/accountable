import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { renderInApp, stubApi } from "../../test/appHelpers";
import { useUI } from "../../ui";
import { CommandPalette } from "./CommandPalette";

afterEach(() => vi.unstubAllGlobals());

const results = {
  organizations: [
    { id: 1, name: "Brightline Logistics", industry: "Logistics" },
    { id: 2, name: "Bright Foods", industry: null },
  ],
  contacts: [
    { id: 3, name: "Ann Bright", email: "ann@bright.io", organization_name: "Bright Foods" },
    { id: 4, name: "Bo Brightman", email: null, organization_name: null },
  ],
  deals: [
    { id: 5, name: "Bright renewal", value_cents: 1_250_000, organization_name: "Bright Foods" },
    { id: 6, name: "Brighter", value_cents: 5000, organization_name: null, stage: "won" },
  ].map((d) => ({ stage: "qualified", ...d })),
};
const empty = { organizations: [], contacts: [], deals: [] };

function OpenSearch() {
  const ui = useUI();
  return (
    <button type="button" onClick={ui.openSearch}>
      Open search
    </button>
  );
}

async function openPalette(reply: unknown = results) {
  const calls = stubApi(() => reply);
  renderInApp(
    <>
      <OpenSearch />
      <CommandPalette />
    </>,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Open search" }));
  const dialog = await screen.findByRole("dialog", { name: "Search" });
  return { calls, dialog, user };
}

const location = () => screen.getByTestId("location").textContent;

/** The result whose text includes `text` (highlighting splits names into pieces). */
async function findResult(dialog: HTMLElement, text: string) {
  await within(dialog).findAllByRole("option");
  const option = within(dialog)
    .getAllByRole("option")
    .find((o) => o.textContent?.includes(text));
  if (!option) throw new Error(`No result with "${text}"`);
  return option;
}

test("one character only asks for more", async () => {
  const { calls, dialog, user } = await openPalette();
  await user.type(within(dialog).getByRole("combobox"), "b");
  expect(dialog).toHaveTextContent("Type at least 2 characters to search.");
  expect(calls).toEqual([]);
});

test("results are grouped by kind with the match highlighted", async () => {
  const { calls, dialog, user } = await openPalette();
  await user.type(within(dialog).getByRole("combobox"), "bright");
  const org = await findResult(dialog, "Brightline Logistics");
  expect(calls.map((c) => c.url)).toContain("/api/search?q=bright");
  expect(within(org).getByText("Bright", { selector: "mark" })).toBeInTheDocument();
  for (const heading of ["Organizations", "Contacts", "Deals"]) {
    expect(within(dialog).getByText(heading)).toBeInTheDocument();
  }
  expect(await findResult(dialog, "Ann Bright")).toHaveTextContent("ann@bright.io · Bright Foods");
  expect(await findResult(dialog, "Bright renewal")).toHaveTextContent("$12,500 · Bright Foods");
  expect(await findResult(dialog, "Brighter")).toHaveTextContent("Won");
});

test.each([
  ["Brightline Logistics", "/organizations/1"],
  ["Bo Brightman", "/contacts/4"],
  ["Bright renewal", "/deals/5"],
  ["See all contacts", "/contacts?q=bright"],
])("choosing %s opens %s and closes search", async (text, path) => {
  const { dialog, user } = await openPalette();
  await user.type(within(dialog).getByRole("combobox"), "bright");
  await user.click(await findResult(dialog, text));
  expect(location()).toBe(path);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Enter opens the first result", async () => {
  const { dialog, user } = await openPalette();
  await user.type(within(dialog).getByRole("combobox"), "bright");
  await findResult(dialog, "Brightline Logistics");
  await user.keyboard("{Enter}");
  expect(location()).toBe("/organizations/1");
});

test("no matches says so", async () => {
  const { dialog, user } = await openPalette(empty);
  await user.type(within(dialog).getByRole("combobox"), "zz");
  expect(await within(dialog).findByRole("status")).toHaveTextContent("No matches for “zz”.");
});

test("Esc closes search and clears what was typed", async () => {
  const { dialog, user } = await openPalette();
  await user.type(within(dialog).getByRole("combobox"), "br");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await user.click(screen.getByRole("button", { name: "Open search" }));
  const again = await screen.findByRole("dialog", { name: "Search" });
  expect(within(again).getByRole("combobox")).toHaveValue("");
});
