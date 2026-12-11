import { test, expect, freshData, expectAccessible, api, darkMode } from "./fixtures";

freshData();

// NFR-6: no serious or critical axe issues on any screen, dialog, menu or panel, in light
// mode and again in dark mode.

for (const mode of ["light", "dark"] as const) {
  test.describe(`${mode} mode`, () => {
    if (mode === "dark") test.beforeEach(({ page }) => darkMode(page));

    for (const [name, path, heading] of [
      ["dashboard", "/", "Dashboard"],
      ["organizations table", "/organizations", "Organizations"],
      ["contacts table", "/contacts", "Contacts"],
      ["deals table", "/deals", "Deals"],
      ["pipeline", "/pipeline", "Pipeline"],
    ] as const) {
      test(`the ${name} passes the axe scan`, async ({ page }) => {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
        await page.waitForLoadState("networkidle");
        await expectAccessible(page);
      });
    }

    for (const kind of ["organizations", "contacts", "deals"] as const) {
      test(`a ${kind.slice(0, -1)} page passes the axe scan`, async ({ page }) => {
        const first = (
          await api<{ items: { id: number; name: string }[] }>(page, `/${kind}?page_size=10`)
        ).items[2];
        await page.goto(`/${kind}/${first.id}`);
        await expect(page.getByRole("heading", { level: 1, name: first.name })).toBeVisible();
        await page.waitForLoadState("networkidle");
        await expectAccessible(page);
      });
    }

    test("a form dialog, a record picker and a row menu pass the axe scan", async ({ page }) => {
      await page.goto("/deals");
      await page.getByRole("button", { name: "Add deal" }).click();
      const dialog = page.getByRole("dialog", { name: "New deal" });
      await expect(dialog).toBeVisible();
      await dialog.getByRole("button", { name: "Save" }).click(); // show the validation messages too
      await expect(dialog.getByText("Enter a name")).toBeVisible();
      await expectAccessible(page);
      await dialog.getByRole("button", { name: "Organization", exact: true }).click();
      await expect(page.getByRole("combobox", { name: /^Find / })).toBeVisible();
      await expectAccessible(page);
      await page.keyboard.press("Escape"); // closes the picker
      await expect(page.getByRole("combobox", { name: /^Find / })).toHaveCount(0);
      await page.keyboard.press("Escape"); // nothing was typed, so the form just closes
      await expect(dialog).toHaveCount(0);

      await page
        .getByRole("button", { name: /^More actions for / })
        .first()
        .click();
      await expect(page.getByRole("menu")).toBeVisible();
      await expectAccessible(page);
    });

    test("the delete dialog passes the axe scan", async ({ page }) => {
      const c = (
        await api<{ items: { id: number; name: string }[] }>(page, "/contacts?page_size=5")
      ).items[1];
      await page.goto(`/contacts/${c.id}`);
      await page.getByRole("button", { name: `Delete ${c.name}` }).click();
      await expect(page.getByRole("alertdialog").or(page.getByRole("dialog"))).toBeVisible();
      await expectAccessible(page);
    });

    test("the global search with results and the shortcuts panel pass the axe scan", async ({
      page,
    }) => {
      await page.goto("/");
      await page.keyboard.press("Control+k");
      await page
        .getByRole("combobox", { name: "Search organizations, contacts and deals" })
        .fill("an");
      await expect(page.getByRole("option").first()).toBeVisible();
      await expectAccessible(page);
      await page.keyboard.press("Escape");
      await page.locator("body").press("?");
      await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
      await expectAccessible(page);
    });

    test("the pipeline's move menu and the not-found page pass the axe scan", async ({ page }) => {
      await page.goto("/pipeline");
      await page
        .getByRole("button", { name: /^Move .* to…$/ })
        .first()
        .click();
      await expect(page.getByRole("menu")).toBeVisible();
      await expectAccessible(page);
      await page.goto("/no-such-page");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectAccessible(page);
    });
  });
}
