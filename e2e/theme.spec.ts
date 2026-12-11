import { test, expect, freshData, darkMode, api, type Page } from "./fixtures";

freshData();

// Spec §12, test 11: dark mode (R-SHELL-7).

const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";
const DARK_RAISED = "rgb(11, 45, 57)";

const toggle = (page: Page) => page.getByRole("button", { name: "Dark mode" });
const html = (page: Page) => page.locator("html");

function background(page: Page, selector = "body") {
  return page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
}

async function expectDark(page: Page) {
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  expect(await background(page)).toBe(DARK_PAGE);
}

async function expectLight(page: Page) {
  await expect(html(page)).not.toHaveAttribute("data-theme");
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
  expect(await background(page)).toBe(LIGHT_PAGE);
}

async function openDashboard(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("closed-chart")).toBeVisible();
}

test("the toggle switches to dark mode, which stays on after a reload and in other sections", async ({
  page,
}) => {
  await openDashboard(page);
  await expectLight(page);

  await toggle(page).click();
  await expectDark(page);
  expect(await background(page, "[data-testid=closed-chart]")).toBe("rgb(0, 0, 0)");

  await page.reload();
  await expect(page.getByTestId("closed-chart")).toBeVisible();
  await expectDark(page);

  await page.getByRole("link", { name: "Pipeline" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
  await expectDark(page);

  const contact = (await api<{ items: { id: number; name: string }[] }>(page, "/contacts"))
    .items[0];
  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole("heading", { level: 1, name: contact.name })).toBeVisible();
  await expectDark(page);
});

test("a saved dark mode is applied before the app's script runs, so it never flashes light", async ({
  page,
}) => {
  await darkMode(page);
  await page.route("**/src/main.tsx", (route) =>
    route.fulfill({ contentType: "text/javascript", body: "" }),
  );
  await page.goto("/");
  await expect(html(page)).toHaveAttribute("data-theme", "dark");
});

test("T switches back to light, which is remembered after a reload", async ({ page }) => {
  await darkMode(page);
  await openDashboard(page);
  await expectDark(page);

  await page.locator("body").press("t");
  await expectLight(page);
  expect(await page.evaluate(() => localStorage.getItem("accountable.theme"))).toBe("light");

  await page.reload();
  await expect(page.getByTestId("closed-chart")).toBeVisible();
  await expectLight(page);
});

test("T typed into a search box doesn't change the mode", async ({ page }) => {
  await openDashboard(page);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Search organizations, contacts and deals" }).fill("t");
  await page.keyboard.press("t");
  await page.keyboard.press("Escape");
  await expectLight(page);

  await page.goto("/contacts");
  const box = page.getByRole("searchbox", { name: "Search contacts" });
  await box.click();
  await box.press("t");
  await expect(box).toHaveValue("t");
  await expectLight(page);
});

test("in dark mode, dialogs, menus and toasts use the raised surface", async ({ page }) => {
  await darkMode(page);
  await page.goto("/organizations");
  await expect(page.getByRole("heading", { level: 1, name: "Organizations" })).toBeVisible();

  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "New organization" });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(DARK_RAISED);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await page
    .getByRole("button", { name: /^More actions for / })
    .first()
    .click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  expect(await menu.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(DARK_RAISED);

  await page.getByRole("menuitem", { name: /Edit/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  const toast = page.locator("[data-sonner-toast]", { hasText: "Organization saved" });
  await expect(toast).toBeVisible();
  expect(await toast.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(DARK_RAISED);
});
