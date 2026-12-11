import { test, expect, freshData, api, expectAccessible } from "./fixtures";

freshData();

type Contact = { id: number; name: string };

async function aContact(page: import("./fixtures").Page): Promise<Contact> {
  const list = await api<{ items: Contact[] }>(page, "/contacts?page_size=50&sort=name");
  // One whose name is not also part of an organization's name, so the contact is the first result.
  return list.items[7];
}

test("/ opens search; results are grouped and highlighted; arrows and Enter open a contact", async ({
  page,
}) => {
  await page.goto("/");
  const contact = await aContact(page);
  await page.locator("body").press("/");
  const box = page.getByRole("combobox", { name: "Search organizations, contacts and deals" });
  await expect(box).toBeFocused();
  await expect(box).toHaveValue("");
  await box.fill(contact.name);
  const list = page.getByRole("listbox");
  await expect(list.getByRole("group", { name: "Contacts" })).toBeVisible();
  const option = list.getByRole("option", { name: new RegExp(contact.name) }).first();
  await expect(option.locator("mark")).toHaveText(contact.name);
  await expect(option).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowDown");
  await expect(list.getByRole("option", { name: /See all contacts matching/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.keyboard.press("ArrowUp");
  await expect(option).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/contacts/${contact.id}$`));
  await expect(page.getByRole("heading", { level: 1, name: contact.name })).toBeVisible();
  await expect(box).toHaveCount(0);
});

test("Ctrl+K opens search, Esc closes it, and one character searches nothing", async ({ page }) => {
  await page.goto("/deals");
  let searched = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/search")) searched++;
  });
  await page.keyboard.press("Control+k");
  const box = page.getByRole("combobox", { name: "Search organizations, contacts and deals" });
  await expect(box).toBeFocused();
  await box.fill("a");
  await expect(page.getByText("Type at least 2 characters to search.")).toBeVisible();
  await page.waitForTimeout(400);
  expect(searched).toBe(0);
  await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0);
  // Ctrl+K works from inside a field too.
  await page.getByRole("searchbox", { name: "Search deals" }).focus();
  await page.keyboard.press("Control+k");
  await expect(
    page.getByRole("combobox", { name: "Search organizations, contacts and deals" }),
  ).toBeFocused();
  await expectAccessible(page);
});

test("See all contacts matching… opens the contacts table with that search", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Search organizations, contacts, deals/ }).click();
  const box = page.getByRole("combobox", { name: "Search organizations, contacts and deals" });
  await box.fill("an");
  const seeAll = page.getByRole("option", { name: "See all contacts matching “an”" });
  await seeAll.click();
  await expect(page).toHaveURL(/\/contacts\?q=an$/);
  await expect(page.getByRole("searchbox", { name: "Search contacts" })).toHaveValue("an");
  await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
});

test("G then P opens the pipeline; G then H goes home; N then D opens the new deal form", async ({
  page,
}) => {
  await page.goto("/contacts");
  await page.locator("body").press("g");
  await page.keyboard.press("p");
  await expect(page).toHaveURL(/\/pipeline$/);
  await page.keyboard.press("g");
  await page.keyboard.press("h");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await page.keyboard.press("n");
  await page.keyboard.press("d");
  await expect(page.getByRole("dialog", { name: "New deal" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "New deal" })).toHaveCount(0);
});

test("F focuses the table's search box, E edits the record, L logs an activity", async ({
  page,
}) => {
  await page.goto("/organizations");
  await page.locator("body").press("f");
  await expect(page.getByRole("searchbox", { name: "Search organizations" })).toBeFocused();

  await page.goto("/pipeline");
  await page.locator("body").press("f");
  await expect(page.getByRole("searchbox", { name: "Filter cards" })).toBeFocused();

  await page.goto("/contacts/4");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.locator("body").press("e");
  await expect(page.getByRole("dialog", { name: "Edit contact" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.keyboard.press("l");
  const log = page.getByRole("dialog", { name: "Log activity" });
  await expect(log).toBeVisible();
  await expect(log.getByRole("button", { name: "Contact", exact: true })).not.toContainText(
    "Choose",
  );
});

test("? lists every shortcut", async ({ page }) => {
  await page.goto("/");
  await page.locator("body").press("?");
  const panel = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(panel).toBeVisible();
  await expect(panel.getByTestId("shortcut")).toHaveCount(18);
  for (const label of [
    "Open global search",
    "New deal",
    "Pipeline",
    "Focus the table's or board's search box",
    "Edit the record on its page",
    "Show keyboard shortcuts",
    "Switch between light and dark mode",
  ]) {
    await expect(panel.getByText(label, { exact: true })).toBeVisible();
  }
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  // The rail button opens it too.
  await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
  await expect(panel).toBeVisible();
});

test("typing g in a field doesn't navigate", async ({ page }) => {
  await page.goto("/contacts");
  const box = page.getByRole("searchbox", { name: "Search contacts" });
  await box.click();
  await page.keyboard.type("gp");
  await expect(box).toHaveValue("gp");
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/contacts/);
  await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
});
