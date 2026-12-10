import { test, expect, freshData, tableSearch, row, pick, expectAccessible } from "./fixtures";

freshData();

test("the status filter shows the right counts and keeps its value after a reload", async ({
  page,
}) => {
  await page.goto("/contacts");
  const group = page.getByRole("group", { name: "Filter by status" });
  await expect(group.getByRole("button", { name: "All 120" })).toBeVisible();
  await expect(group.getByRole("button", { name: "Leads 50" })).toBeVisible();
  await expect(group.getByRole("button", { name: "Qualified 35" })).toBeVisible();
  await expect(group.getByRole("button", { name: "Customers 35" })).toBeVisible();
  await group.getByRole("button", { name: /Customers/ }).click();
  await expect(page).toHaveURL(/status=customer/);
  await expect(page.getByText("1–25 of 35")).toBeVisible();
  for (const badge of await page.getByRole("row").locator("td:nth-child(6)").allInnerTexts())
    expect(badge).toBe("Customer");
  await page.reload();
  await expect(
    page
      .getByRole("group", { name: "Filter by status" })
      .getByRole("button", { name: /Customers/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("1–25 of 35")).toBeVisible();
  // Page 2, then a new filter goes back to page 1.
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByText("26–35 of 35")).toBeVisible();
  await page
    .getByRole("group", { name: "Filter by status" })
    .getByRole("button", { name: /Leads/ })
    .click();
  await expect(page.getByText("1–25 of 50")).toBeVisible();
  await expectAccessible(page);
});

test("add, search, sort, edit and delete a contact; each change survives a reload", async ({
  page,
}) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog", { name: "New contact" });
  await dialog.getByLabel("Name").fill("Quentin Zarkov");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Contact saved")).toBeVisible();
  await page.reload();
  await tableSearch(page, "Search contacts", "zarkov");
  await expect(row(page, "Quentin Zarkov")).toContainText("Lead");

  // Sort by name descending; still the one row.
  await page.getByRole("columnheader", { name: /Name/ }).getByRole("button").click();
  await page.getByRole("columnheader", { name: /Name/ }).getByRole("button").click();
  await expect(page.getByRole("columnheader", { name: /Name/ })).toHaveAttribute(
    "aria-sort",
    "descending",
  );

  await page.getByRole("button", { name: "Edit Quentin Zarkov" }).click();
  const edit = page.getByRole("dialog", { name: "Edit contact" });
  await edit.getByLabel("Email").fill("q@zarkov");
  await edit.getByLabel("Job title").click(); // blur validates
  await expect(edit.getByText("Enter an email like name@example.com")).toBeVisible();
  await edit.getByLabel("Email").fill("q@zarkov.example");
  await edit.getByLabel("Status").selectOption("qualified");
  await pick(page, "Organization", "Brightline");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Contact saved")).toBeVisible();
  await page.reload();
  await expect(row(page, "Quentin Zarkov")).toContainText("Brightline Logistics");
  await expect(row(page, "Quentin Zarkov")).toContainText("Qualified");
  await expect(row(page, "Quentin Zarkov")).toContainText("q@zarkov.example");

  await page.getByRole("button", { name: "More actions for Quentin Zarkov" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page
    .getByRole("dialog", { name: "Delete Quentin Zarkov?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("Contact deleted")).toBeVisible();
  await page.reload();
  await expect(page.getByText("No contacts match “zarkov”")).toBeVisible();
});

test("the contact page links to its organization and lists its deals", async ({ page }) => {
  const deals = await (await page.request.get("/api/deals?stage=won&page_size=1")).json();
  const deal = deals.items[0];
  await page.goto(`/contacts/${deal.main_contact_id}`);
  await expect(page.getByRole("heading", { level: 1, name: deal.contact_name })).toBeVisible();
  const details = page.getByRole("region", { name: "Details" });
  if (deal.organization_id) {
    const contact = await (await page.request.get(`/api/contacts/${deal.main_contact_id}`)).json();
    if (contact.organization_name) {
      await details.getByRole("link", { name: contact.organization_name }).click();
      await expect(
        page.getByRole("heading", { level: 1, name: contact.organization_name }),
      ).toBeVisible();
      await page.goBack();
    }
  }
  await expect(
    page.getByRole("region", { name: "Deals" }).getByRole("link", { name: deal.name }),
  ).toBeVisible();
  await expect(page.getByRole("list", { name: /Timeline for/ })).toBeVisible();
  await expectAccessible(page);
});
