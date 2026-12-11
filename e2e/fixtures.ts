import { test as base, expect, type Page } from "@playwright/test";

type Fixtures = { consoleErrors: string[]; foreignRequests: string[] };

/**
 * Every test fails if the page logs a console error (NFR-9) or asks another
 * host for anything (NFR-3).
 */
export const test = base.extend<Fixtures>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("console", (msg) => {
        // Firefox reports a font download cut short by navigating away (NS_BINDING_ABORTED) as an error.
        if (
          msg.type() === "error" &&
          !/downloadable font: download failed .*status=2152398850/.test(msg.text())
        )
          errors.push(msg.text());
      });
      page.on("pageerror", (err) => errors.push(String(err)));
      await use(errors);
      expect(errors, "console errors").toEqual([]);
    },
    { auto: true },
  ],
  foreignRequests: [
    async ({ page }, use) => {
      const foreign: string[] = [];
      page.on("request", (req) => {
        const url = new URL(req.url());
        if (!["localhost", "127.0.0.1"].includes(url.hostname) && url.protocol.startsWith("http")) {
          foreign.push(req.url());
        }
      });
      await use(foreign);
      expect(foreign, "requests to other hosts").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
export type { Page };

/** Put the sample data back (test-only endpoint). Call once per spec file. */
export async function resetData(page: Page) {
  const r = await page.request.post("/api/_test/reset");
  expect(r.ok()).toBeTruthy();
}

import AxeBuilder from "@axe-core/playwright";

/** An axe scan with no serious or critical issues (NFR-6). */
export async function expectAccessible(page: Page, include?: string) {
  // Let open/close animations finish, so colours are measured at full opacity.
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running"),
  );
  let builder = new AxeBuilder({ page }).withTags([
    "wcag2a",
    "wcag2aa",
    "wcag21a",
    "wcag21aa",
    "wcag22aa",
  ]);
  if (include) builder = builder.include(include);
  const results = await builder.analyze();
  const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    bad.map(
      (v) =>
        `${v.id}: ${v.help} — ${v.nodes
          .slice(0, 3)
          .map((n) => n.target.join(" "))
          .join(", ")}`,
    ),
    "serious or critical accessibility issues",
  ).toEqual([]);
}

/** The element with focus shows a visible outline. */
export async function expectFocusRing(page: Page) {
  const outline = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return "none";
    const cs = getComputedStyle(el);
    return `${cs.outlineStyle} ${cs.outlineWidth}`;
  });
  expect(outline).not.toMatch(/^none/);
  expect(outline).not.toMatch(/ 0px$/);
}

/**
 * Open the app in dark mode, as if the user had chosen it before (call before the first goto).
 * It runs on every load, so it only fills in a missing choice, leaving one made in the test.
 */
export async function darkMode(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem("accountable.theme") === null) {
      localStorage.setItem("accountable.theme", "dark");
    }
  });
}

/** Reset once before the tests in a spec file. */
export function freshData() {
  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage();
    await resetData(page);
    await page.close();
  });
}

export async function api<T = unknown>(page: Page, path: string): Promise<T> {
  const r = await page.request.get(`/api${path}`);
  expect(r.ok(), `GET ${path}`).toBeTruthy();
  return (await r.json()) as T;
}

/** Choose a record in a RecordPicker by its field label. */
export async function pick(page: Page, label: string, search: string, option?: RegExp | string) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: label, exact: true }).click();
  await page.getByRole("combobox", { name: /^Find / }).fill(search);
  await page
    .getByRole("option", { name: option ?? new RegExp(search, "i") })
    .first()
    .click();
}

/** Wait for a table search to settle (200 ms debounce + request). */
export async function tableSearch(page: Page, label: string, text: string) {
  const box = page.getByRole("searchbox", { name: label });
  await box.fill(text);
  await expect(page).toHaveURL(
    new RegExp(`q=${encodeURIComponent(text).replace(/%20/g, "(\\+|%20)")}`),
  );
}

export function row(page: Page, name: string) {
  return page.getByRole("row", { name, exact: true });
}

export function column(page: Page, stage: string) {
  return page.getByTestId(`column-${stage}`);
}

export function cards(page: Page, stage: string) {
  return column(page, stage).getByTestId("deal-card");
}

export async function cardNames(page: Page, stage: string): Promise<string[]> {
  await expect(page.getByTestId("deal-card").first()).toBeVisible(); // the board has loaded
  return cards(page, stage).locator("a").allInnerTexts();
}

/** Drag a card with the mouse in small steps (risk 3), dropping on the upper or lower half of the target. */
export async function dragTo(
  page: Page,
  card: import("@playwright/test").Locator,
  target: import("@playwright/test").Locator,
  where: "upper" | "lower" | "center" = "center",
) {
  await card.scrollIntoViewIfNeeded();
  const a = (await card.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + 14);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 8, a.y + 22, { steps: 4 });
  await target.scrollIntoViewIfNeeded();
  const b = (await target.boundingBox())!;
  const y =
    where === "upper"
      ? b.y + b.height * 0.2
      : where === "lower"
        ? b.y + b.height * 0.8
        : b.y + b.height / 2;
  expectOutsideAutoScrollZone(page, y);
  await page.mouse.move(b.x + b.width / 2, y, { steps: 18 });
  await page.mouse.move(b.x + b.width / 2, y + 2, { steps: 3 });
  await page.mouse.up();
}

/**
 * dnd-kit scrolls the page while the pointer is in the top or bottom fifth of the window, so a
 * drop there lands wherever the scrolling has got to, which depends on the machine's speed.
 */
function expectOutsideAutoScrollZone(page: Page, y: number) {
  const height = page.viewportSize()!.height;
  if (y < height * 0.2 || y > height * 0.8) {
    throw new Error(
      `Drop point y=${Math.round(y)} is in the auto-scroll zone of a ${height}px window; use a taller viewport.`,
    );
  }
}

export function money(text: string): number {
  return Number(text.replace(/[^0-9.]/g, ""));
}
