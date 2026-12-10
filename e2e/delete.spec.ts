import { test, expect, freshData } from "./fixtures";

freshData();

test("deleting an organization keeps its contacts and deals, with no organization", async ({
  page,
}) => {
  const impact = await (await page.request.get("/api/organizations/1/delete-impact")).json();
  const contacts = await (
    await page.request.get("/api/contacts?organization_id=1&page_size=100")
  ).json();
  expect(impact.contacts).toBeGreaterThan(0);
  await page.goto("/organizations/1");
  await page.getByRole("button", { name: `Delete ${impact.name}` }).click();
  const dialog = page.getByRole("dialog", { name: `Delete ${impact.name}?` });
  const parts = [`${impact.contacts} contact${impact.contacts === 1 ? "" : "s"}`];
  if (impact.deals) parts.push(`${impact.deals} deal${impact.deals === 1 ? "" : "s"}`);
  await expect(dialog).toContainText(
    `Its ${parts.join(" and ")} will be kept, with no organization.`,
  );
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  await expect(page.getByText("Organization deleted")).toBeVisible();
  const c = contacts.items[0];
  await page.goto(`/contacts/${c.id}`);
  await expect(page.getByRole("region", { name: "Details" })).toContainText("No organization");
});

test("deleting a contact keeps its activities, unlinked", async ({ page }) => {
  // The first contact (after the ones above) with at least two activities.
  let id = 3;
  let timeline = await (await page.request.get(`/api/contacts/${id}/activities`)).json();
  while (timeline.total < 2)
    timeline = await (await page.request.get(`/api/contacts/${++id}/activities`)).json();
  const contact = await (await page.request.get(`/api/contacts/${id}`)).json();
  await page.goto(`/contacts/${id}`);
  await page.getByRole("button", { name: `Delete ${contact.name}` }).click();
  const dialog = page.getByRole("dialog", { name: `Delete ${contact.name}?` });
  await expect(dialog).toContainText(`${timeline.total} activit`);
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/contacts$/);
  const a = await (await page.request.get(`/api/activities/${timeline.items[0].id}`)).json();
  expect(a.contact_id).toBeNull();
  expect(a.description).toBe(timeline.items[0].description);
});

test("deleting a deal keeps its activities, unlinked", async ({ page }) => {
  const deals = await (await page.request.get("/api/deals?stage=won&page_size=1")).json();
  const deal = deals.items[0];
  const timeline = await (await page.request.get(`/api/deals/${deal.id}/activities`)).json();
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: `Delete ${deal.name}` }).click();
  const dialog = page.getByRole("dialog", { name: `Delete ${deal.name}?` });
  await expect(dialog).toContainText(
    `Its ${timeline.total} activities will be kept, unlinked from this deal`,
  );
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/deals$/);
  for (const item of timeline.items.slice(0, 3)) {
    const a = await (await page.request.get(`/api/activities/${item.id}`)).json();
    expect(a.deal_id).toBeNull();
  }
});

test("a deleted record's page says it doesn't exist", async ({ page, consoleErrors }) => {
  await page.goto("/deals/99999");
  await expect(page.getByText("This deal doesn't exist, or it was deleted.")).toBeVisible();
  // The browser logs the API's 404 for the missing deal; that is expected here.
  consoleErrors.splice(0, consoleErrors.length, ...consoleErrors.filter((e) => !e.includes("404")));
});
