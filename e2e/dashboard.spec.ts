import {
  test,
  expect,
  resetData,
  expectFocusRing,
  api,
  money,
  cards,
  expectAccessible,
} from "./fixtures";
import type { Page } from "./fixtures";

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage();
  await resetData(page);
  await page.close();
});

const SECTIONS = [
  ["Organizations", "/organizations"],
  ["Contacts", "/contacts"],
  ["Deals", "/deals"],
  ["Pipeline", "/pipeline"],
  ["Dashboard", "/"],
] as const;

test("the app opens on the dashboard with no console errors or outside requests", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.waitForLoadState("networkidle");
});

test("each rail link reaches its page by mouse", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Sections" });
  for (const [name, path] of SECTIONS) {
    await nav.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path === "/" ? "/$" : path}`));
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  }
});

test("each rail link reaches its page by keyboard, with a visible focus ring and tooltip", async ({
  page,
}) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Sections" });
  for (const [name, path] of SECTIONS) {
    const link = nav.getByRole("link", { name, exact: true });
    await page.keyboard.press("Tab");
    // Tab until the link has focus (the rail comes first in the page).
    for (let i = 0; i < 12 && !(await link.evaluate((el) => el === document.activeElement)); i++) {
      await page.keyboard.press("Tab");
    }
    await expect(link).toBeFocused();
    await expectFocusRing(page);
    await expect(page.getByRole("tooltip", { name })).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`${path === "/" ? "/$" : path}`));
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    // Start the next Tab from the top of the page.
    await page.evaluate(() => {
      document.body.tabIndex = -1;
      document.body.focus();
      document.body.removeAttribute("tabindex");
    });
  }
});

// Dashboard figures, charts and panels (Phase 7) ------------------------------

type Dash = {
  today: string;
  kpis: Record<string, number>;
};

async function figure(page: Page, id: string): Promise<number> {
  const el = page.getByTestId(id);
  const exact = await el.getAttribute("title");
  return money(exact ?? (await el.innerText()));
}

function isoToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

test("the dashboard loads with the sample data: charts present, the four figures equal the API's", async ({
  page,
}) => {
  await page.goto("/");
  const d = await api<Dash>(page, "/dashboard");
  await expect(
    page
      .getByRole("figure", { name: "Revenue won, last 12 months" })
      .locator("svg.recharts-surface"),
  ).toBeVisible();
  await expect(
    page
      .getByRole("figure", { name: "Deals closed by month, last 12 months" })
      .locator(".recharts-bar-rectangle")
      .first(),
  ).toBeVisible();
  await expect(page.getByRole("figure", { name: /^Sales funnel/ }).locator("path")).toHaveCount(5);
  expect(await figure(page, "kpi-revenue")).toBe(d.kpis.revenue_won_this_month_cents / 100);
  expect(await figure(page, "kpi-won")).toBe(d.kpis.deals_won_this_month);
  expect(await figure(page, "kpi-pipeline")).toBe(d.kpis.open_pipeline_cents / 100);
  expect(await figure(page, "kpi-expected")).toBe(d.kpis.expected_revenue_cents / 100);
  await expect(page.getByTestId("headline")).toContainText(
    `${d.kpis.overdue_follow_ups} overdue follow-up`,
  );
});

test("open pipeline value equals the sum of open deals in the deals table", async ({ page }) => {
  await page.goto("/");
  const shown = await figure(page, "kpi-pipeline");
  const open = await api<{ items: { value_cents: number }[]; total: number }>(
    page,
    "/deals?stage=open&page_size=100",
  );
  expect(open.items.length).toBe(open.total);
  expect(shown).toBe(open.items.reduce((t, x) => t + x.value_cents, 0) / 100);
  await page.goto("/deals?stage=open");
  await expect(page.getByText(new RegExp(`of ${open.total}\\b`))).toBeVisible();
});

test("winning a deal on the pipeline raises revenue won and deals won this month", async ({
  page,
}) => {
  await page.goto("/");
  const revenue = await figure(page, "kpi-revenue");
  const won = await figure(page, "kpi-won");
  await page
    .getByRole("navigation", { name: "Sections" })
    .getByRole("link", { name: "Pipeline", exact: true })
    .click();
  const card = cards(page, "negotiation").first();
  const name = await card.locator("a").first().innerText();
  const deal = (
    await api<{ items: { value_cents: number; name: string }[] }>(
      page,
      `/deals?q=${encodeURIComponent(name)}`,
    )
  ).items.find((x) => x.name === name)!;
  await card.getByRole("button", { name: `Move ${name} to…` }).click();
  const moved = page.waitForResponse((r) => r.url().includes("/move"));
  await page.getByRole("menuitem", { name: "Won" }).click();
  await moved;
  await page
    .getByRole("navigation", { name: "Sections" })
    .getByRole("link", { name: "Dashboard", exact: true })
    .click();
  await expect.poll(() => figure(page, "kpi-won")).toBe(won + 1);
  expect(await figure(page, "kpi-revenue")).toBe(revenue + deal.value_cents / 100);
  // Recent activity shows the stage change.
  const recent = page.getByTestId("recent-activity").getByRole("listitem").first();
  await expect(recent).toContainText("Negotiation");
  await expect(recent).toContainText("Won");
  await expect(recent).toContainText(name);
});

test("a follow-up due today appears under Today, and marking it done there removes it for good", async ({
  page,
}) => {
  await page.goto("/contacts/3");
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await dialog.getByText("Call", { exact: true }).click();
  await dialog.getByLabel("Description").fill("Dashboard follow-up check");
  await dialog.getByLabel("Follow-up date").fill(isoToday());
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Activity saved")).toBeVisible();

  await page
    .getByRole("navigation", { name: "Sections" })
    .getByRole("link", { name: "Dashboard", exact: true })
    .click();
  const panel = page.getByTestId("follow-ups");
  await panel.getByRole("tab", { name: /^Today/ }).click();
  const item = panel
    .getByRole("tabpanel")
    .getByTestId("follow-up")
    .filter({ hasText: "Dashboard follow-up check" });
  await expect(item).toBeVisible();
  await expect(item).toContainText("Today");
  const done = page.waitForResponse((r) => r.url().includes("/done"));
  await item.getByRole("checkbox", { name: "Mark done: Dashboard follow-up check" }).check();
  await done;
  await expect(item).toHaveCount(0);
  await page.reload();
  await panel.getByRole("tab", { name: /^Today/ }).click();
  await expect(panel.getByRole("tabpanel")).toBeVisible();
  await expect(panel.getByText("Dashboard follow-up check")).toHaveCount(0);
});

test("an activity whose deal was deleted is still in recent activity", async ({ page }) => {
  const deal = await (
    await page.request.post("/api/deals", {
      data: { name: "Short-lived deal", stage: "new", value_cents: 1000 },
    })
  ).json();
  const act = await page.request.post("/api/activities", {
    data: { type: "note", description: "Note on a deal about to go", deal_id: deal.id },
  });
  expect(act.ok()).toBeTruthy();
  expect((await page.request.delete(`/api/deals/${deal.id}`)).status()).toBe(204);
  await page.goto("/");
  const item = page
    .getByTestId("recent-activity")
    .getByRole("listitem")
    .filter({ hasText: "Note on a deal about to go" });
  await expect(item).toBeVisible();
  await expect(item).toContainText("Deleted record");
});

test("the dashboard passes the axe scan, each chart has its name, and a full-page screenshot is saved", async ({
  page,
}, info) => {
  await page.goto("/");
  for (const name of [
    "Revenue won, last 12 months",
    "Deals closed by month, last 12 months",
    "Sales funnel: value that reached each stage",
    "Open pipeline by stage",
  ]) {
    await expect(page.getByRole("figure", { name })).toBeVisible();
    await expect(page.getByRole("table", { name })).toBeAttached();
  }
  await expectAccessible(page);
  await page.screenshot({ path: info.outputPath("dashboard.png"), fullPage: true });
  await info.attach("dashboard", {
    path: info.outputPath("dashboard.png"),
    contentType: "image/png",
  });
});
