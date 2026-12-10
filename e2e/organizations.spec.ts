import { test, expect, freshData, tableSearch, row, expectAccessible } from "./fixtures";

freshData();

test("add, search, sort, edit and delete an organization; each change survives a reload", async ({
  page,
}) => {
  await page.goto("/organizations");
  await expect(page.getByText("25 organizations")).toBeVisible();

  // Add with only the required field.
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "New organization" });
  await dialog.getByLabel("Name").fill("Zephyr Test Works");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Organization saved")).toBeVisible();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByText("26 organizations")).toBeVisible();

  // Search for it.
  await tableSearch(page, "Search organizations", "zephyr");
  await expect(row(page, "Zephyr Test Works")).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(2); // header + 1
  await page.reload();
  await expect(page.getByRole("searchbox", { name: "Search organizations" })).toHaveValue("zephyr");
  await expect(row(page, "Zephyr Test Works")).toBeVisible();

  // Edit it.
  await page.getByRole("button", { name: "Edit Zephyr Test Works" }).click();
  const edit = page.getByRole("dialog", { name: "Edit organization" });
  await edit.getByLabel("Industry").fill("aerospace");
  await edit.getByLabel("Website").fill("zephyr.example.com");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Organization saved")).toBeVisible();
  await page.reload();
  await expect(row(page, "Zephyr Test Works")).toContainText("aerospace");
  await expect(row(page, "Zephyr Test Works")).toContainText("zephyr.example.com");

  // Delete it.
  await page.getByRole("button", { name: "More actions for Zephyr Test Works" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete Zephyr Test Works?" });
  await expect(confirm).toContainText("It has no contacts or deals.");
  await expect(confirm.getByRole("button", { name: "Cancel" })).toBeFocused();
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Organization deleted")).toBeVisible();
  await page.reload();
  await expect(page.getByText("No organizations match “zephyr”")).toBeVisible();
  await page.getByRole("button", { name: "Clear search", exact: true }).click();
  await expect(page.getByText("25 organizations")).toBeVisible();
});

test("sort by a column, both ways, kept in the URL", async ({ page }) => {
  await page.goto("/organizations");
  const th = page.getByRole("columnheader", { name: /Open value/ });
  await th.getByRole("button").click();
  await expect(th).toHaveAttribute("aria-sort", "ascending");
  await th.getByRole("button").click();
  await expect(th).toHaveAttribute("aria-sort", "descending");
  await expect(page).toHaveURL(/sort=open_value&dir=desc/);
  const first = await page.getByRole("row").nth(1).locator("td").nth(5).innerText();
  const second = await page.getByRole("row").nth(2).locator("td").nth(5).innerText();
  const n = (s: string) => Number(s.replace(/[$,]/g, ""));
  expect(n(first)).toBeGreaterThanOrEqual(n(second));
  await page.reload();
  await expect(page.getByRole("columnheader", { name: /Open value/ })).toHaveAttribute(
    "aria-sort",
    "descending",
  );
  await page
    .getByRole("columnheader", { name: /Open value/ })
    .getByRole("button")
    .click();
  await expect(page.getByRole("columnheader", { name: /Open value/ })).toHaveAttribute(
    "aria-sort",
    "none",
  );
  await expect(page).not.toHaveURL(/sort=/);
});

test("the organization page lists its contacts and deals", async ({ page }) => {
  await page.goto("/organizations");
  await row(page, "Brightline Logistics").click();
  await expect(page.getByRole("heading", { level: 1, name: "Brightline Logistics" })).toBeVisible();
  const counts = await (await page.request.get("/api/organizations/1/delete-impact")).json();
  const contacts = page.getByRole("region", { name: "Contacts" });
  await expect(contacts.getByRole("row")).toHaveCount(counts.contacts + 1);
  const deals = page.getByRole("region", { name: "Deals" });
  await expect(deals.getByRole("row")).toHaveCount(counts.deals + 1);
  // "Add contact" prefills the organization.
  await contacts.getByRole("button", { name: "Add contact" }).click();
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Organization", exact: true }),
  ).toContainText("Brightline Logistics");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expectAccessible(page);
});

test("the organizations table has no serious accessibility issues", async ({ page }) => {
  await page.goto("/organizations");
  await expect(row(page, "Brightline Logistics")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Add organization" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expectAccessible(page);
});
