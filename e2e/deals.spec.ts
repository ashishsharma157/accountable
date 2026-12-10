import { test, expect, freshData, tableSearch, row, pick, expectAccessible } from "./fixtures";

freshData();

test("add, search, sort, edit and delete a deal; each change survives a reload", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog", { name: "New deal" });
  await dialog.getByLabel("Name").fill("Yarrow solar install");
  await dialog.getByLabel("Stage").selectOption("proposal");
  await expect(dialog.getByLabel("Probability of close")).toHaveValue("50");
  await dialog.getByLabel("Value (USD)").fill("12,500");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();
  await page.reload();
  await tableSearch(page, "Search deals", "yarrow");
  const r = row(page, "Yarrow solar install");
  await expect(r).toContainText("Proposal");
  await expect(r).toContainText("$12,500");
  await expect(r).toContainText("50%");
  await expect(r).toContainText("$6,250");

  await page
    .getByRole("columnheader", { name: /^Value/ })
    .getByRole("button")
    .click();
  await expect(page.getByRole("columnheader", { name: /^Value/ })).toHaveAttribute(
    "aria-sort",
    "ascending",
  );

  await page.getByRole("button", { name: "Edit Yarrow solar install" }).click();
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await edit.getByLabel("Value (USD)").fill("12.345");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit.getByText(/at most two decimals/)).toBeVisible();
  await edit.getByLabel("Value (USD)").fill("20000");
  await pick(page, "Main contact", "Amara");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();
  await page.reload();
  await expect(row(page, "Yarrow solar install")).toContainText("$20,000");
  await expect(row(page, "Yarrow solar install")).toContainText("Amara");

  await page.getByRole("button", { name: "More actions for Yarrow solar install" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page
    .getByRole("dialog", { name: "Delete Yarrow solar install?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("Deal deleted")).toBeVisible();
  await page.reload();
  await expect(page.getByText("No deals match “yarrow”")).toBeVisible();
});

test("choosing a contact on a deal with no organization fills in the organization", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog", { name: "New deal" });
  const contacts = await (await page.request.get("/api/contacts?q=Brightline&page_size=1")).json();
  const c = contacts.items[0];
  await pick(page, "Main contact", c.name, new RegExp(c.name));
  await expect(dialog.getByRole("button", { name: "Organization", exact: true })).toContainText(
    c.organization_name,
  );
});

test("a late deal shows the Late badge", async ({ page }) => {
  await page.goto("/deals?stage=late");
  await expect(page.getByText("1–5 of 5")).toBeVisible();
  const rows = page.getByRole("row").filter({ has: page.getByText("Late", { exact: true }) });
  await expect(rows).toHaveCount(5);
  await expectAccessible(page);
});

test("the deal page links its organization and contact; the stepper changes stage", async ({
  page,
}) => {
  const list = await (await page.request.get("/api/deals?stage=proposal&page_size=50")).json();
  const deal = list.items.find(
    (d: { main_contact_id: number | null; organization_id: number | null }) =>
      d.main_contact_id && d.organization_id,
  );
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("heading", { level: 1, name: deal.name })).toBeVisible();
  const details = page.getByRole("region", { name: "Details" });
  await expect(details.getByRole("link", { name: deal.organization_name })).toHaveAttribute(
    "href",
    `/organizations/${deal.organization_id}`,
  );
  await expect(details.getByRole("link", { name: deal.contact_name })).toHaveAttribute(
    "href",
    `/contacts/${deal.main_contact_id}`,
  );
  await page.getByRole("button", { name: "Move to Negotiation" }).click();
  await expect(page.getByText("Moved to Negotiation")).toBeVisible();
  await expect(page.getByRole("button", { name: "Negotiation, current stage" })).toBeVisible();
  const timeline = page.getByRole("list", { name: `Timeline for ${deal.name}` });
  await expect(timeline.getByRole("listitem").first()).toContainText(
    "Moved from Proposal → to Negotiation",
  );
  await page.reload();
  await expect(page.getByText("75%")).toBeVisible();
  await expectAccessible(page);
});

test("Ctrl+Enter saves, Esc cancels, and unsaved changes ask before closing", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  let dialog = page.getByRole("dialog", { name: "New deal" });
  await expect(dialog.getByLabel("Name")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden(); // nothing typed, closes straight away

  await page.getByRole("button", { name: "Add deal" }).click();
  dialog = page.getByRole("dialog", { name: "New deal" });
  await dialog.getByLabel("Name").fill("Keyboard deal");
  await page.keyboard.press("Escape");
  await expect(dialog.getByRole("alertdialog", { name: "Unsaved changes" })).toBeVisible();
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await dialog.getByLabel("Value (USD)").fill("900");
  await page.keyboard.press("Control+Enter");
  await expect(page.getByText("Deal saved")).toBeVisible();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "Add deal" }).click();
  dialog = page.getByRole("dialog", { name: "New deal" });
  await dialog.getByLabel("Name").fill("Discard me");
  await page.keyboard.press("Escape");
  await dialog.getByRole("button", { name: "Discard" }).click();
  await expect(dialog).toBeHidden();
  const found = await (await page.request.get("/api/deals?q=Discard me")).json();
  expect(found.total).toBe(0);
});

test("winning a deal from the deal form sets its close date to today (BR-3)", async ({ page }) => {
  const meta = await (await page.request.get("/api/meta")).json();
  const created = await (
    await page.request.post("/api/deals", {
      data: {
        name: "Quince fit-out",
        stage: "proposal",
        value_cents: 500_000,
        close_date: "2027-03-01",
      },
    })
  ).json();
  await page.goto(`/deals/${created.id}`);
  await page.getByRole("button", { name: "Edit" }).first().click();
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await edit.getByLabel("Stage").selectOption("won");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();
  const saved = await (await page.request.get(`/api/deals/${created.id}`)).json();
  expect(saved.stage).toBe("won");
  expect(saved.close_date).toBe(meta.today);
});
